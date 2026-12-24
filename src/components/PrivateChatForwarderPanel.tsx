import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotLanguage,
  BotRuntimeInfo,
  ForwardTargetMode,
  PrivateForwardContactRule,
  PrivateForwardContactRuleMode,
  PrivateForwardDestination,
  PrivateForwarderSnapshot,
  PrivateForwardMediaFilter,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor } from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import type { GroupDirectoryEntry } from '../core/groupIdentity';
import { createDemoPrivateForwarderSnapshot } from '../core/studioDemoData';
import { formatIndonesianDateTimeWithZone } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CheckCircle2,
  Forward,
  Loader2,
  Pencil,
  Plus,
  RotateCw,
  Send,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

interface PrivateChatForwarderPanelProps {
  language: BotLanguage;
  isMock: boolean;
  sensorNomor: boolean;
  contacts: SyncedContact[];
  botInfo?: BotRuntimeInfo;
}

const MEDIA_FILTER_OPTIONS: Array<{
  key: keyof PrivateForwardMediaFilter;
  labelId: string;
  labelEn: string;
}> = [
  { key: 'text', labelId: 'Teks', labelEn: 'Text' },
  { key: 'image', labelId: 'Gambar', labelEn: 'Image' },
  { key: 'video', labelId: 'Video', labelEn: 'Video' },
  { key: 'document', labelId: 'Dokumen', labelEn: 'Document' },
  { key: 'audio', labelId: 'Audio', labelEn: 'Audio' },
  { key: 'voiceNote', labelId: 'Voice Note', labelEn: 'Voice Note' },
  { key: 'sticker', labelId: 'Stiker', labelEn: 'Sticker' },
  { key: 'location', labelId: 'Lokasi', labelEn: 'Location' },
  { key: 'contact', labelId: 'Kontak', labelEn: 'Contact' },
  { key: 'other', labelId: 'Lainnya', labelEn: 'Other' },
];

type PendingDeleteAction =
  | { kind: 'destination'; id: string; label: string }
  | { kind: 'rule'; id: string; label: string }
  | { kind: 'clearLogs'; label: string };

export const PrivateChatForwarderPanel: React.FC<PrivateChatForwarderPanelProps> = ({
  language,
  isMock,
  sensorNomor,
  contacts,
  botInfo,
}) => {
  const [snapshot, setSnapshot] = useState<PrivateForwarderSnapshot | null>(null);
  const [joinedGroups, setJoinedGroups] = useState<GroupDirectoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !isMock);
  const [mutating, setMutating] = useState<boolean>(false);
  const [testingDestId, setTestingDestId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingDeleteAction | null>(null);

  // Add / edit destination form
  const [editingDestId, setEditingDestId] = useState<string | null>(null);
  const [destLabel, setDestLabel] = useState('');
  const [destMode, setDestMode] = useState<ForwardTargetMode>('OWNER');
  const [destTarget, setDestTarget] = useState('');

  // Excluded contact input
  const [excludeInput, setExcludeInput] = useState('');

  // Contact rule form
  const [ruleLabel, setRuleLabel] = useState('');
  const [ruleGroup, setRuleGroup] = useState('');
  const [ruleDigits, setRuleDigits] = useState('');
  const [ruleMode, setRuleMode] = useState<PrivateForwardContactRuleMode>('INCLUDE');

  const loadData = useCallback(async () => {
    if (isMock) {
      setSnapshot((prev) => prev ?? createDemoPrivateForwarderSnapshot());
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [snap, groups] = await Promise.all([
        controlApiClient.getPrivateForwarder(),
        controlApiClient.listJoinedGroups().catch(() => []),
      ]);
      setSnapshot(snap);
      setJoinedGroups(Array.isArray(groups) ? groups : []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat konfigurasi Private Chat Forwarder.'
      );
    } finally {
      setLoading(false);
    }
  }, [isMock]);

  useEffect(() => {
    void loadData();
  }, [loadData, botInfo?.botId]);

  const handleToggleEnabled = async () => {
    if (!snapshot) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    if (isMock) {
      const enabled = !snapshot.enabled;
      setSnapshot({ ...snapshot, enabled, updatedAtMs: Date.now() });
      setNoticeMsg(
        enabled
          ? 'Penerusan Chat Pribadi diaktifkan (simulasi Preview).'
          : 'Penerusan Chat Pribadi dinonaktifkan (simulasi Preview).'
      );
      return;
    }
    setMutating(true);
    try {
      const next = await controlApiClient.updatePrivateForwarder({
        enabled: !snapshot.enabled,
      });
      setSnapshot(next);
      setNoticeMsg(
        next.enabled
          ? 'Penerusan Chat Pribadi diaktifkan untuk bot ini.'
          : 'Penerusan Chat Pribadi dinonaktifkan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status penerusan.');
    } finally {
      setMutating(false);
    }
  };

  const handleToggleBooleanSetting = async (
    key: 'includeAllContacts' | 'includeCaption' | 'includeMetadata'
  ) => {
    if (!snapshot) return;
    const current = snapshot[key] !== false;
    setErrorMsg(null);
    setNoticeMsg(null);
    if (isMock) {
      setSnapshot({ ...snapshot, [key]: !current, updatedAtMs: Date.now() });
      return;
    }
    setMutating(true);
    try {
      const next = await controlApiClient.updatePrivateForwarder({ [key]: !current });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan penerusan.');
    } finally {
      setMutating(false);
    }
  };

  const handleToggleMediaFilter = async (key: keyof PrivateForwardMediaFilter) => {
    if (!snapshot) return;
    const current = snapshot.mediaFilter[key] !== false;
    setErrorMsg(null);
    setNoticeMsg(null);
    if (isMock) {
      setSnapshot({
        ...snapshot,
        mediaFilter: { ...snapshot.mediaFilter, [key]: !current },
        updatedAtMs: Date.now(),
      });
      return;
    }
    setMutating(true);
    try {
      const next = await controlApiClient.updatePrivateForwarder({
        mediaFilter: {
          [key]: !current,
        },
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui filter media.');
    } finally {
      setMutating(false);
    }
  };

  const handleSaveContactRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot) return;
    const digits = ruleDigits.replace(/\D/g, '');
    if (digits.length < 6) {
      setErrorMsg('Masukkan minimal 6 digit nomor kontak.');
      return;
    }
    setErrorMsg(null);
    setNoticeMsg(null);
    if (isMock) {
      const now = Date.now();
      const newRule: PrivateForwardContactRule = {
        id: `demo-rule-${now}`,
        label: ruleLabel.trim() || `+${digits}`,
        groupLabel: ruleGroup.trim() || undefined,
        digits,
        mode: ruleMode,
        enabled: true,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setSnapshot({
        ...snapshot,
        contactRules: [newRule, ...(snapshot.contactRules ?? [])],
        updatedAtMs: now,
      });
      setRuleLabel('');
      setRuleGroup('');
      setRuleDigits('');
      setNoticeMsg(`Aturan kontak "${newRule.label}" ditambahkan (simulasi Preview).`);
      return;
    }
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPrivateForwardContactRule({
        label: ruleLabel.trim() || undefined,
        groupLabel: ruleGroup.trim() || undefined,
        digits,
        mode: ruleMode,
        enabled: true,
      });
      setSnapshot(next);
      setRuleLabel('');
      setRuleGroup('');
      setRuleDigits('');
      setNoticeMsg('Aturan kontak berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan aturan kontak.');
    } finally {
      setMutating(false);
    }
  };

  const handleToggleContactRule = async (rule: PrivateForwardContactRule) => {
    if (!snapshot) return;
    if (isMock) {
      setSnapshot({
        ...snapshot,
        contactRules: (snapshot.contactRules ?? []).map((r) =>
          r.id === rule.id ? { ...r, enabled: !r.enabled } : r
        ),
        updatedAtMs: Date.now(),
      });
      return;
    }
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPrivateForwardContactRule({
        id: rule.id,
        label: rule.label,
        groupLabel: rule.groupLabel,
        digits: rule.digits,
        mode: rule.mode,
        enabled: !rule.enabled,
        destinationIds: rule.destinationIds,
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status aturan.');
    } finally {
      setMutating(false);
    }
  };

  const startEditDestination = (dest: PrivateForwardDestination) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setEditingDestId(dest.id);
    setDestLabel(dest.label);
    setDestMode(dest.mode);
    setDestTarget(dest.mode === 'OWNER' ? '' : dest.targetJid);
  };

  const cancelEditDestination = () => {
    setEditingDestId(null);
    setDestLabel('');
    setDestMode('OWNER');
    setDestTarget('');
  };

  const handleSaveDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (destMode !== 'OWNER' && !destTarget.trim()) {
      setErrorMsg(
        destMode === 'GROUP'
          ? 'Masukkan ID grup (@g.us) atau pilih dari daftar grup.'
          : 'Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).'
      );
      return;
    }
    const existingDest = editingDestId
      ? snapshot?.destinations.find((d) => d.id === editingDestId)
      : undefined;
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPrivateForwardDestination({
        id: editingDestId ?? undefined,
        label: destLabel.trim() || undefined,
        mode: destMode,
        targetJid: destMode === 'OWNER' ? '' : destTarget.trim(),
        enabled: existingDest ? existingDest.enabled : true,
      });
      setSnapshot(next);
      setNoticeMsg(
        editingDestId
          ? 'Tujuan penerusan chat pribadi diperbarui.'
          : 'Tujuan penerusan chat pribadi ditambahkan.'
      );
      cancelEditDestination();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingDestId
            ? 'Gagal memperbarui tujuan penerusan.'
            : 'Gagal menambahkan tujuan penerusan.'
      );
    } finally {
      setMutating(false);
    }
  };

  const handleToggleDestination = async (dest: PrivateForwardDestination) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPrivateForwardDestination({
        id: dest.id,
        label: dest.label,
        mode: dest.mode,
        targetJid: dest.targetJid,
        enabled: !dest.enabled,
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status tujuan.');
    } finally {
      setMutating(false);
    }
  };

  const handleTestDestination = async (dest: PrivateForwardDestination) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setTestingDestId(dest.id);
    try {
      const res = await controlApiClient.testPrivateForwardDestination(dest.id);
      setNoticeMsg(`Uji koneksi ke "${dest.label}" berhasil (${res.targetJid}).`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Uji koneksi gagal.');
    } finally {
      setTestingDestId(null);
    }
  };

  const handleAddExcludedDigit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot) return;
    const digits = excludeInput.replace(/\D/g, '');
    if (digits.length < 6) {
      setErrorMsg('Masukkan minimal 6 digit nomor untuk dikecualikan.');
      return;
    }
    if (snapshot.excludedDigits.includes(digits)) {
      setExcludeInput('');
      return;
    }
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.updatePrivateForwarder({
        excludedDigits: [...snapshot.excludedDigits, digits],
      });
      setSnapshot(next);
      setExcludeInput('');
      setNoticeMsg(`Nomor ${formatPhoneWithSensor(digits, sensorNomor)} ditambahkan ke daftar pengecualian.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah pengecualian.');
    } finally {
      setMutating(false);
    }
  };

  const handleRemoveExcludedDigit = async (digits: string) => {
    if (!snapshot) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.updatePrivateForwarder({
        excludedDigits: snapshot.excludedDigits.filter((d) => d !== digits),
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pengecualian.');
    } finally {
      setMutating(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingConfirm) return;
    const act = pendingConfirm;
    setPendingConfirm(null);
    setErrorMsg(null);
    setNoticeMsg(null);
    if (isMock && snapshot) {
      if (act.kind === 'destination') {
        setSnapshot({
          ...snapshot,
          destinations: snapshot.destinations.filter((d) => d.id !== act.id),
        });
        setNoticeMsg('Tujuan penerusan dihapus (simulasi Preview).');
      } else if (act.kind === 'rule') {
        setSnapshot({
          ...snapshot,
          contactRules: (snapshot.contactRules ?? []).filter((r) => r.id !== act.id),
        });
        setNoticeMsg('Aturan kontak dihapus (simulasi Preview).');
      } else {
        setSnapshot({ ...snapshot, logs: [] });
        setNoticeMsg('Riwayat penerusan dibersihkan (simulasi Preview).');
      }
      return;
    }
    setMutating(true);
    try {
      if (act.kind === 'destination') {
        const next = await controlApiClient.deletePrivateForwardDestination(act.id);
        setSnapshot(next);
        setNoticeMsg('Tujuan penerusan dihapus.');
      } else if (act.kind === 'rule') {
        const next = await controlApiClient.deletePrivateForwardContactRule(act.id);
        setSnapshot(next);
        setNoticeMsg('Aturan kontak dihapus.');
      } else {
        const next = await controlApiClient.clearPrivateForwardLogs();
        setSnapshot(next);
        setNoticeMsg('Riwayat penerusan chat pribadi dibersihkan.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Operasi gagal.');
    } finally {
      setMutating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Master Toggle */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Forward className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                Private Chat Forwarder
              </h3>
              <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                Bot: {snapshot?.botLabel || botInfo?.botLabel || 'Bot Utama'}
              </span>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Meneruskan seluruh pesan pribadi 1-on-1 masuk beserta media aslinya (tanpa grup/status/broadcast) ke satu atau lebih tujuan tervalidasi, terisolasi per bot.'
                : 'Forwards all incoming 1-on-1 personal messages and original media (excluding groups, stories, broadcasts) to validated destinations, isolated per bot.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading || mutating}
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50"
            >
              <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{language === 'id' ? 'Muat Ulang' : 'Reload'}</span>
            </button>
            <button
              type="button"
              disabled={loading || mutating || !snapshot}
              onClick={() => void handleToggleEnabled()}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                snapshot?.enabled
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-surface-dim)] hover:bg-[var(--md-primary-container)]/90'
                  : 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110'
              }`}
            >
              {snapshot?.enabled ? 'Penerusan AKTIF' : 'Aktifkan Penerusan'}
            </button>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            {errorMsg ? (
              <XCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="break-words">{errorMsg || noticeMsg}</span>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--md-primary)]" />
            <span>Memuat pengaturan Penerusan Chat Pribadi...</span>
          </div>
        )}

        {isMock && (
          <div className="rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3.5 py-2 text-xs text-[var(--md-on-surface)]">
            {language === 'id'
              ? 'Mode Preview Simulasi — menampilkan aturan & riwayat contoh yang terpisah dari data WhatsApp asli.'
              : 'Preview Simulation Mode — displaying isolated sample rules & logs separate from live WhatsApp data.'}
          </div>
        )}

        {snapshot && snapshot.enabled && snapshot.destinations.filter((d) => d.enabled).length === 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Penerusan aktif tetapi belum ada tujuan aktif. Tambahkan minimal satu tujuan di bawah
              (misalnya Pemilik Bot, Nomor WA, atau Grup) lalu uji koneksinya.
            </span>
          </div>
        )}
      </section>

      {/* Main Grid: Destinations + Filter + Exclusions + Format Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Add Destination & Media Filters */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                {editingDestId
                  ? 'Edit Tujuan Penerusan'
                  : 'Tambah Tujuan Penerusan (Multi-Tujuan)'}
              </h4>
              {editingDestId && (
                <button
                  type="button"
                  onClick={cancelEditDestination}
                  className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3 w-3" />
                  <span>Batal</span>
                </button>
              )}
            </div>
            <form onSubmit={(e) => void handleSaveDestination(e)} className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Label Tujuan (Opsional)</label>
                <input
                  type="text"
                  value={destLabel}
                  onChange={(e) => setDestLabel(e.target.value)}
                  placeholder="Misal: Nomor Owner 2 / Grup Log"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Mode Tujuan</label>
                <select
                  value={destMode}
                  onChange={(e) => {
                    const m = e.target.value as ForwardTargetMode;
                    setDestMode(m);
                    if (m === 'OWNER') setDestTarget('');
                  }}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="OWNER">OWNER (Chat Pribadi Pemilik Bot)</option>
                  <option value="NUMBER">NUMBER (Nomor WhatsApp Tertentu)</option>
                  <option value="GROUP">GROUP (Grup WhatsApp)</option>
                </select>
              </div>
              {destMode !== 'OWNER' && (
                <div className="space-y-2">
                  <label className="block text-xs text-[var(--md-on-surface-variant)]">
                    {destMode === 'GROUP' ? 'ID Grup (@g.us)' : 'Nomor WhatsApp Tujuan'}
                  </label>
                  <input
                    type="text"
                    required
                    value={destTarget}
                    onChange={(e) => setDestTarget(e.target.value)}
                    placeholder={
                      destMode === 'GROUP' ? '120363xxxx@g.us atau group:xxxx' : '6281234567890'
                    }
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                  {destMode === 'NUMBER' && contacts.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const c = contacts.find((x) => x.phoneNumber === e.target.value);
                        if (c) {
                          setDestTarget(c.phoneNumber);
                          if (!destLabel) setDestLabel(c.name);
                        }
                      }}
                      className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]"
                    >
                      <option value="">-- Pilih dari kontak tersinkron --</option>
                      {contacts.slice(0, 60).map((c) => (
                        <option key={c.phoneNumber} value={c.phoneNumber}>
                          {c.name} ({formatPhoneWithSensor(c.phoneNumber, sensorNomor)})
                        </option>
                      ))}
                    </select>
                  )}
                  {destMode === 'GROUP' && joinedGroups.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const g = joinedGroups.find((x) => x.groupId === e.target.value);
                        if (g) {
                          setDestTarget(g.transportJid || g.groupId);
                          if (!destLabel) setDestLabel(g.subject);
                        }
                      }}
                      className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]"
                    >
                      <option value="">-- Pilih dari grup WhatsApp terhubung --</option>
                      {joinedGroups.map((g) => (
                        <option key={g.groupId} value={g.groupId}>
                          {g.subject} ({g.size} anggota)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={mutating}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                {editingDestId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{editingDestId ? 'Simpan Perubahan Tujuan' : 'Tambah Tujuan Penerusan'}</span>
              </button>
            </form>
          </section>

          {/* Media Filter */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Filter Tipe Pesan &amp; Media
            </h4>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Media diteruskan dalam format aslinya beserta keterangan pengirim.
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {MEDIA_FILTER_OPTIONS.map((opt) => {
                const checked = snapshot?.mediaFilter[opt.key] !== false;
                return (
                  <label
                    key={opt.key}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer ${
                      checked
                        ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-on-surface)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    <span>{language === 'id' ? opt.labelId : opt.labelEn}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={mutating || !snapshot}
                      onChange={() => void handleToggleMediaFilter(opt.key)}
                      className="accent-[var(--md-primary)]"
                    />
                  </label>
                );
              })}
            </div>
            <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[var(--md-on-surface)]">
                  {language === 'id' ? 'Teruskan semua kontak (default)' : 'Include all contacts (default)'}
                </span>
                <input
                  type="checkbox"
                  checked={snapshot?.includeAllContacts !== false}
                  disabled={mutating || !snapshot}
                  onChange={() => void handleToggleBooleanSetting('includeAllContacts')}
                  className="accent-[var(--md-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[var(--md-on-surface)]">
                  {language === 'id' ? 'Sertakan caption media asli' : 'Include original media caption'}
                </span>
                <input
                  type="checkbox"
                  checked={snapshot?.includeCaption !== false}
                  disabled={mutating || !snapshot}
                  onChange={() => void handleToggleBooleanSetting('includeCaption')}
                  className="accent-[var(--md-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[var(--md-on-surface)]">
                  {language === 'id' ? 'Sertakan metadata pengirim & waktu' : 'Include sender & timestamp metadata'}
                </span>
                <input
                  type="checkbox"
                  checked={snapshot?.includeMetadata !== false}
                  disabled={mutating || !snapshot}
                  onChange={() => void handleToggleBooleanSetting('includeMetadata')}
                  className="accent-[var(--md-primary)]"
                />
              </label>
            </div>
          </section>

          {/* Contact Rules */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              {language === 'id' ? 'Aturan Kontak' : 'Contact Rules'} ({snapshot?.contactRules?.length ?? 0})
            </h4>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Saat "Teruskan semua kontak" dimatikan, hanya kontak dengan aturan INCLUDE aktif yang diteruskan. Aturan EXCLUDE selalu memblokir.'
                : 'When "Include all contacts" is off, only active INCLUDE contacts are forwarded. EXCLUDE rules always block.'}
            </p>
            <form onSubmit={(e) => void handleSaveContactRule(e)} className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={ruleLabel}
                  onChange={(e) => setRuleLabel(e.target.value)}
                  placeholder={language === 'id' ? 'Nama kontak' : 'Contact label'}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5"
                />
                <input
                  type="text"
                  value={ruleGroup}
                  onChange={(e) => setRuleGroup(e.target.value)}
                  placeholder={language === 'id' ? 'Grup/kategori' : 'Group label'}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={ruleDigits}
                  onChange={(e) => setRuleDigits(e.target.value)}
                  placeholder="6281234567890"
                  className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-mono"
                />
                <select
                  value={ruleMode}
                  onChange={(e) => setRuleMode(e.target.value as PrivateForwardContactRuleMode)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px]"
                >
                  <option value="INCLUDE">INCLUDE</option>
                  <option value="EXCLUDE">EXCLUDE</option>
                </select>
                <button
                  type="submit"
                  disabled={mutating}
                  className="rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)]"
                >
                  {language === 'id' ? 'Tambah' : 'Add'}
                </button>
              </div>
            </form>
            {(snapshot?.contactRules ?? []).length > 0 && (
              <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {snapshot!.contactRules!.map((rule) => (
                  <div key={rule.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--md-on-surface)]">
                        {rule.label}
                        {rule.groupLabel ? ` · ${rule.groupLabel}` : ''}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {rule.mode} · {formatPhoneWithSensor(rule.digits, sensorNomor)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleToggleContactRule(rule)}
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          rule.enabled
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {rule.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'rule',
                            id: rule.id,
                            label: `aturan kontak "${rule.label}"`,
                          })
                        }
                        className="p-1 text-[#9F1239] dark:text-[#FB7185]"
                        aria-label={`Hapus aturan ${rule.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Excluded Contacts */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Pengecualian Kontak ({snapshot?.excludedDigits.length ?? 0})
            </h4>
            <form onSubmit={(e) => void handleAddExcludedDigit(e)} className="flex gap-2">
              <input
                type="text"
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
                placeholder="6281234567890"
                className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                disabled={mutating}
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
              >
                Kecualikan
              </button>
            </form>
            {(snapshot?.excludedDigits ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {snapshot!.excludedDigits.map((digits) => (
                  <span
                    key={digits}
                    className="inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface-variant)]"
                  >
                    <span>{formatPhoneWithSensor(digits, sensorNomor)}</span>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void handleRemoveExcludedDigit(digits)}
                      className="text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80"
                      aria-label={`Hapus pengecualian ${digits}`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Destinations List, Format Preview & Delivery Logs */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Daftar Tujuan Penerusan ({snapshot?.destinations.length ?? 0})
            </h4>
            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {(snapshot?.destinations ?? []).length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada tujuan penerusan terdaftar.
                </p>
              ) : (
                snapshot!.destinations.map((dest) => (
                  <div
                    key={dest.id}
                    className={`flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      editingDestId === dest.id ? 'bg-[var(--md-primary-container)]/10' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold text-[var(--md-on-surface)]">
                          {dest.label}
                        </span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          {dest.mode}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] break-all">
                        {dest.mode === 'OWNER'
                          ? 'Otomatis mengarah ke chat pribadi pemilik bot'
                          : dest.targetJid}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={mutating || testingDestId === dest.id}
                        onClick={() => void handleTestDestination(dest)}
                        className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
                      >
                        {testingDestId === dest.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3 text-[var(--md-primary)]" />
                        )}
                        <span>Uji Koneksi</span>
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleToggleDestination(dest)}
                        className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold ${
                          dest.enabled
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {dest.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => startEditDestination(dest)}
                        aria-label={`Edit tujuan ${dest.label}`}
                        title="Edit Tujuan"
                        className="p-1.5 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'destination',
                            id: dest.id,
                            label: dest.label,
                          })
                        }
                        aria-label={`Hapus tujuan ${dest.label}`}
                        className="p-1.5 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Exact Format Preview */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-2.5">
            <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Pratinjau Format Pesan Penerusan
            </h4>
            <pre className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 font-mono text-[11px] leading-relaxed text-[var(--md-on-surface)]">
{`━━━━━━━━━━━━━━━━━━━━
📨 *WA AGENT MESSAGE FORWARD*
━━━━━━━━━━━━━━━━━━━━

👤 *SENDER INFORMATION*
📱 Sender Number: \`+6281234567890\`

🎯 *RECIPIENT INFORMATION*
📱 Recipient Number: \`+628999000111\`

━━━━━━━━━━━━━━━━━━━━
💬 *MESSAGE CONTENT*
Contoh isi pesan masuk

━━━━━━━━━━━━━━━━━━━━
📎 *MEDIA INFORMATION*
Tidak ada lampiran media

🕒 *FORWARD INFORMATION*
🕒 Timestamp: ${formatIndonesianDateTimeWithZone(Date.now(), { timeZone: 'Asia/Jakarta' })}

━━━━━━━━━━━━━━━━━━━━
⚡ *WA AGENT*`}
            </pre>
          </section>

          {/* Forwarding Logs */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Riwayat Penerusan Chat Pribadi ({snapshot?.logs.length ?? 0})
              </h4>
              {(snapshot?.logs.length ?? 0) > 0 && (
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() =>
                    setPendingConfirm({
                      kind: 'clearLogs',
                      label: 'seluruh riwayat penerusan chat pribadi',
                    })
                  }
                  className="text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline"
                >
                  Bersihkan Log
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {(snapshot?.logs ?? []).length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada riwayat penerusan chat pribadi pada bot ini.
                </p>
              ) : (
                snapshot!.logs.slice(0, 40).map((log) => (
                  <div key={log.id} className="p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            log.status === 'DELIVERED'
                              ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                              : log.status === 'FALLBACK_TEXT'
                                ? 'bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                                : log.status === 'SKIPPED_LOOP'
                                  ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]'
                                  : 'bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]'
                          }`}
                        >
                          {log.status}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--md-primary)]">
                          {log.messageKind}
                        </span>
                        <span className="font-semibold text-[var(--md-on-surface)]">{log.senderLabel}</span>
                        <span className="text-[var(--md-on-surface-variant)]">&rarr; {log.destinationLabel}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {formatIndonesianDateTimeWithZone(log.timestampMs, {
                          timeZone: 'Asia/Jakarta',
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                      {log.ruleName ? `Rule: ${log.ruleName} · ` : ''}
                      {log.detail}
                    </p>
                    {log.errorMessage && (
                      <p className="text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                        Error: {log.errorMessage}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'clearLogs'
            ? 'Bersihkan Riwayat Penerusan?'
            : pendingConfirm?.kind === 'rule'
              ? 'Hapus Aturan Kontak?'
              : 'Hapus Tujuan Penerusan?'
        }
        description={
          pendingConfirm
            ? `Konfirmasi penghapusan ${pendingConfirm.label}. Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Ya, Lanjutkan"
        cancelLabel="Batal"
        busy={mutating}
        onConfirm={() => void executeConfirmedDelete()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
};
