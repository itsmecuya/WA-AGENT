import React, { useCallback, useEffect, useState } from 'react';
import type {
  AfkSettings,
  AutoReplyMatchMode,
  AutoReplyScope,
  BusinessHoursSettings,
  KeywordAutoReplyRule,
  SmartResponderSnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  CheckCircle2,
  Clock,
  MessageSquareText,
  Moon,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';

interface SmartResponderPanelProps {
  isMock: boolean;
}

const DAY_CHIPS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Sen' },
  { value: 2, label: 'Sel' },
  { value: 3, label: 'Rab' },
  { value: 4, label: 'Kam' },
  { value: 5, label: 'Jum' },
  { value: 6, label: 'Sab' },
  { value: 0, label: 'Min' },
];

export const SmartResponderPanel: React.FC<SmartResponderPanelProps> = ({ isMock }) => {
  const [snap, setSnap] = useState<SmartResponderSnapshot | null>(null);
  const [subTab, setSubTab] = useState<'keywords' | 'afk' | 'hours'>('keywords');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Rule form
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [ruleName, setRuleName] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [matchMode, setMatchMode] = useState<AutoReplyMatchMode>('contains');
  const [scope, setScope] = useState<AutoReplyScope>('all');
  const [cooldownSec, setCooldownSec] = useState(30);
  const [replyText, setReplyText] = useState('');

  // AFK form
  const [afkForm, setAfkForm] = useState<AfkSettings | null>(null);

  // Business hours form
  const [bhForm, setBhForm] = useState<BusinessHoursSettings | null>(null);

  const load = useCallback(async () => {
    if (isMock) return;
    try {
      const data = await controlApiClient.getSmartResponder();
      setSnap(data);
      setAfkForm(data.afk);
      setBhForm(data.businessHours);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat Smart Responder.');
    }
  }, [isMock]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetRuleForm = () => {
    setEditingId(undefined);
    setRuleName('');
    setKeywordsText('');
    setMatchMode('contains');
    setScope('all');
    setCooldownSec(30);
    setReplyText('');
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMock) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const keywords = keywordsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      await controlApiClient.upsertSmartReplyRule({
        id: editingId,
        name: ruleName,
        keywords,
        matchMode,
        scope,
        cooldownSec,
        replyText,
        enabled: true,
      });
      resetRuleForm();
      await load();
      setNotice('Aturan auto-reply kata kunci tersimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan aturan.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRule = async (rule: KeywordAutoReplyRule) => {
    if (isMock) return;
    setBusy(true);
    setError(null);
    try {
      await controlApiClient.upsertSmartReplyRule({
        id: rule.id,
        name: rule.name,
        keywords: rule.keywords,
        matchMode: rule.matchMode,
        scope: rule.scope,
        cooldownSec: rule.cooldownSec,
        replyText: rule.replyText,
        enabled: !rule.enabled,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status aturan.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (isMock) return;
    setBusy(true);
    setError(null);
    try {
      await controlApiClient.deleteSmartReplyRule(id);
      await load();
      setNotice('Aturan auto-reply dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus aturan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAfk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMock || !afkForm) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await controlApiClient.updateAfkSettings(afkForm);
      setAfkForm(updated);
      setSnap((prev) => (prev ? { ...prev, afk: updated } : prev));
      setNotice(`Mode AFK ${updated.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Mode AFK.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMock || !bhForm) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await controlApiClient.updateBusinessHours(bhForm);
      setBhForm(updated);
      setSnap((prev) => (prev ? { ...prev, businessHours: updated } : prev));
      setNotice('Pengaturan Jam Operasional tersimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Jam Operasional.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)]">
            Auto-Reply Kata Kunci, Mode AFK &amp; Jam Operasional
          </h2>
          <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
            Balas pesan otomatis berdasarkan keyword, status AFK (<code className="font-mono text-[var(--md-primary)]">#afk alasan</code> / <code className="font-mono text-[var(--md-primary)]">#afk off</code>), atau di luar jam buka toko.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('keywords')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${
              subTab === 'keywords'
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
            <span>Keyword ({snap?.rules.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('afk')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${
              subTab === 'afk'
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Moon className="h-3.5 w-3.5 shrink-0" />
            <span>AFK {afkForm?.enabled ? '• ON' : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('hours')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${
              subTab === 'hours'
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>Jam Toko</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-[#FB7185]/40 bg-[#FB7185]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subTab === 'keywords' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSaveRule(e)}
            className="space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 lg:col-span-5 text-xs"
          >
            <h3 className="font-semibold text-[var(--md-on-surface)]">
              {editingId ? 'Edit Aturan Auto-Reply' : 'Tambah Aturan Kata Kunci'}
            </h3>
            <input
              type="text"
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Nama aturan (mis. Info Harga / Ongkir)"
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
            />
            <input
              type="text"
              required
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="Kata kunci pisah koma (mis. harga, pricelist, biaya)"
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
            />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                <span>Pencocokan</span>
                <select
                  value={matchMode}
                  onChange={(e) => setMatchMode(e.target.value as AutoReplyMatchMode)}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]"
                >
                  <option value="contains">Mengandung</option>
                  <option value="exact">Persis sama</option>
                  <option value="startsWith">Diawali</option>
                </select>
              </label>
              <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                <span>Target Chat</span>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as AutoReplyScope)}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]"
                >
                  <option value="all">Semua</option>
                  <option value="private">Pribadi</option>
                  <option value="group">Grup</option>
                </select>
              </label>
              <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                <span>Jeda (dtk)</span>
                <input
                  type="number"
                  min={0}
                  max={86400}
                  value={cooldownSec}
                  onChange={(e) => setCooldownSec(Number(e.target.value))}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
                />
              </label>
            </div>
            <textarea
              rows={3}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Balasan otomatis... Variabel: {pengirim}, {jam}, {hari}"
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 text-[var(--md-on-surface)]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy || isMock}
                className="inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingId ? 'Simpan Perubahan' : 'Tambah Aturan'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetRuleForm}
                  className="min-h-[38px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface-variant)]"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {!snap || snap.rules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/60 p-6 text-center text-xs text-[var(--md-on-surface-variant)]">
                Belum ada aturan auto-reply kata kunci. Tambahkan aturan seperti <strong>harga</strong>, <strong>alamat</strong>, atau <strong>ongkir</strong> di formulir.
              </div>
            ) : (
              snap.rules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-semibold text-[var(--md-on-surface)]">{rule.name}</span>
                      <span className="rounded bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {rule.matchMode} · {rule.scope} · {rule.cooldownSec}s
                      </span>
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">
                        {rule.hitCount}x dibalas
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleRule(rule)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                          rule.enabled
                            ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {rule.enabled ? 'AKTIF' : 'NONAKTIF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(rule.id);
                          setRuleName(rule.name);
                          setKeywordsText(rule.keywords.join(', '));
                          setMatchMode(rule.matchMode);
                          setScope(rule.scope);
                          setCooldownSec(rule.cooldownSec);
                          setReplyText(rule.replyText);
                        }}
                        className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRule(rule.id)}
                        aria-label={`Hapus ${rule.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {rule.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                  <p className="text-[#CFC6D1] whitespace-pre-line">{rule.replyText}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'afk' && afkForm && (
        <form onSubmit={(e) => void handleSaveAfk(e)} className="max-w-2xl space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]">
              <span>Aktifkan Mode AFK</span>
              <input
                type="checkbox"
                checked={afkForm.enabled}
                onChange={(e) => setAfkForm({ ...afkForm, enabled: e.target.checked })}
                className="accent-[var(--md-primary)]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]">
              <span>Matikan otomatis saat Owner chat</span>
              <input
                type="checkbox"
                checked={afkForm.autoDisableOnOwnerMessage}
                onChange={(e) =>
                  setAfkForm({ ...afkForm, autoDisableOnOwnerMessage: e.target.checked })
                }
                className="accent-[var(--md-primary)]"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-[var(--md-on-surface-variant)] sm:col-span-2">
              <span>Alasan AFK</span>
              <input
                type="text"
                value={afkForm.reason}
                onChange={(e) => setAfkForm({ ...afkForm, reason: e.target.value })}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1 text-[var(--md-on-surface-variant)]">
              <span>Jeda balasan / chat (dtk)</span>
              <input
                type="number"
                min={10}
                max={86400}
                value={afkForm.cooldownSec}
                onChange={(e) => setAfkForm({ ...afkForm, cooldownSec: Number(e.target.value) })}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-[var(--md-on-surface-variant)]">
            <span>Template Balasan AFK ({'{pengirim}'}, {'{alasan}'}, {'{durasi}'})</span>
            <textarea
              rows={3}
              value={afkForm.replyTemplate}
              onChange={(e) => setAfkForm({ ...afkForm, replyTemplate: e.target.value })}
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
            />
          </label>
          <button
            type="submit"
            disabled={busy || isMock}
            className="min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
          >
            Simpan Mode AFK
          </button>
        </form>
      )}

      {subTab === 'hours' && bhForm && (
        <form onSubmit={(e) => void handleSaveHours(e)} className="max-w-2xl space-y-4 text-xs">
          <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]">
            <span>Aktifkan Balasan Otomatis di Luar Jam Operasional</span>
            <input
              type="checkbox"
              checked={bhForm.enabled}
              onChange={(e) => setBhForm({ ...bhForm, enabled: e.target.checked })}
              className="accent-[var(--md-primary)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="space-y-1 text-[var(--md-on-surface-variant)]">
              <span>Jam Buka</span>
              <input
                type="time"
                value={bhForm.openTime}
                onChange={(e) => setBhForm({ ...bhForm, openTime: e.target.value })}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1 text-[var(--md-on-surface-variant)]">
              <span>Jam Tutup</span>
              <input
                type="time"
                value={bhForm.closeTime}
                onChange={(e) => setBhForm({ ...bhForm, closeTime: e.target.value })}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1 text-[var(--md-on-surface-variant)]">
              <span>Zona Waktu</span>
              <select
                value={bhForm.timezoneOffsetMinutes}
                onChange={(e) =>
                  setBhForm({ ...bhForm, timezoneOffsetMinutes: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]"
              >
                <option value={420}>WIB (UTC+7)</option>
                <option value={480}>WITA (UTC+8)</option>
                <option value={540}>WIT (UTC+9)</option>
              </select>
            </label>
            <label className="space-y-1 text-[var(--md-on-surface-variant)]">
              <span>Jeda (dtk)</span>
              <input
                type="number"
                min={30}
                max={86400}
                value={bhForm.cooldownSec}
                onChange={(e) => setBhForm({ ...bhForm, cooldownSec: Number(e.target.value) })}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[var(--md-on-surface-variant)]">Hari Operasional Aktif</span>
            <div className="flex flex-wrap gap-2">
              {DAY_CHIPS.map((d) => {
                const active = bhForm.activeDays.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? bhForm.activeDays.filter((x) => x !== d.value)
                        : [...bhForm.activeDays, d.value];
                      setBhForm({ ...bhForm, activeDays: next.length > 0 ? next : [d.value] });
                    }}
                    className={`rounded-lg border px-3 py-1.5 font-semibold transition-colors ${
                      active
                        ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-primary)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1 text-[var(--md-on-surface-variant)]">
            <span>Pesan di Luar Jam Operasional ({'{pengirim}'}, {'{buka}'}, {'{tutup}'})</span>
            <textarea
              rows={3}
              value={bhForm.afterHoursReply}
              onChange={(e) => setBhForm({ ...bhForm, afterHoursReply: e.target.value })}
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
            />
          </label>

          <button
            type="submit"
            disabled={busy || isMock}
            className="min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
          >
            Simpan Jam Operasional
          </button>
        </form>
      )}
    </section>
  );
};
