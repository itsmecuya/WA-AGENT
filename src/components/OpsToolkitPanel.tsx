import React, { useEffect, useState } from 'react';
import {
  Wallet,
  Download,
  Trash2,
  Plus,
  BellRing,
  BatteryCharging,
  Thermometer,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import type {
  BotLanguage,
  CashEntryType,
  InteractiveReminderKind,
  InteractiveReminderRepeat,
  OpsToolkitSnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient as controlApi } from '../core/controlApiClient';
import { formatLocalIsoDateSlug } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';

interface OpsToolkitPanelProps {
  lang: BotLanguage;
}

function formatRp(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export const OpsToolkitPanel: React.FC<OpsToolkitPanelProps> = ({ lang }) => {
  const [subTab, setSubTab] = useState<'cash' | 'reminders' | 'health'>('cash');
  const [snap, setSnap] = useState<OpsToolkitSnapshot | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Cash form
  const [cashType, setCashType] = useState<CashEntryType>('IN');
  const [cashAmount, setCashAmount] = useState('');
  const [cashCategory, setCashCategory] = useState('Order');
  const [cashNote, setCashNote] = useState('');

  // Reminder form
  const [remTitle, setRemTitle] = useState('');
  const [remKind, setRemKind] = useState<InteractiveReminderKind>('ATTENDANCE');
  const [remTarget, setRemTarget] = useState('');
  const [remDate, setRemDate] = useState(() => formatLocalIsoDateSlug());
  const [remTime, setRemTime] = useState('08:00');
  const [remRepeat, setRemRepeat] = useState<InteractiveReminderRepeat>('ONCE');
  const [remMsg, setRemMsg] = useState('');

  // Health form
  const [healthEnabled, setHealthEnabled] = useState(false);
  const [minBatt, setMinBatt] = useState(20);
  const [maxTemp, setMaxTemp] = useState(42);
  const [cooldownMin, setCooldownMin] = useState(30);
  const [spikeAlert, setSpikeAlert] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<
    { kind: 'cash'; id: string; label: string } | { kind: 'reminder'; id: string; label: string } | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const data = await controlApi.getOpsToolkit();
      setSnap(data);
      setHealthEnabled(data.deviceHealthSettings.enabled);
      setMinBatt(data.deviceHealthSettings.minBatteryPercent);
      setMaxTemp(data.deviceHealthSettings.maxTemperatureC);
      setCooldownMin(data.deviceHealthSettings.cooldownMinutes);
      setSpikeAlert(data.deviceHealthSettings.notifyOnDisconnectSpike);
    } catch {
      // Ignore transient load errors
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAddCash = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(cashAmount.replace(/[^\d]/g, ''));
    if (!num || num <= 0) return;
    try {
      await controlApi.addCashEntry({
        type: cashType,
        amount: num,
        category: cashCategory,
        note: cashNote,
      });
      setCashAmount('');
      setCashNote('');
      setNotice({ ok: true, text: 'Transaksi kas berhasil dicatat.' });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Gagal mencatat kas.' });
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await controlApi.downloadCashCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cuyara-kas-${formatLocalIsoDateSlug()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice({ ok: true, text: 'CSV kas berhasil diunduh.' });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Gagal export CSV.' });
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remTarget.trim() || !remMsg.trim()) return;
    try {
      await controlApi.upsertReminder({
        title: remTitle,
        kind: remKind,
        targetJid: remTarget,
        scheduleDate: remDate,
        scheduleTime: remTime,
        repeat: remRepeat,
        messageText: remMsg,
        confirmKeywords:
          remKind === 'BILL' ? ['lunas', 'sudah bayar'] : remKind === 'ATTENDANCE' ? ['hadir'] : [],
      });
      setRemTitle('');
      setRemMsg('');
      setNotice({ ok: true, text: 'Reminder interaktif tersimpan.' });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Gagal menyimpan reminder.' });
    }
  };

  const handleSaveHealth = async () => {
    try {
      await controlApi.updateDeviceHealthSettings({
        enabled: healthEnabled,
        minBatteryPercent: minBatt,
        maxTemperatureC: maxTemp,
        cooldownMinutes: cooldownMin,
        notifyOnDisconnectSpike: spikeAlert,
      });
      setNotice({ ok: true, text: 'Pengaturan notifikasi kesehatan HP tersimpan.' });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    }
  };

  const handleTestHealth = async () => {
    try {
      const res = await controlApi.reportDeviceHealth({
        batteryPercent: Math.max(5, minBatt - 5),
        isCharging: false,
        temperatureC: maxTemp + 1,
        source: 'MANUAL_TEST',
      });
      setNotice({
        ok: true,
        text: res.sentToOwner
          ? 'Peringatan uji coba terkirim ke WhatsApp Owner.'
          : 'Evaluasi berhasil. Hubungkan WhatsApp untuk menerima pesan uji coba.',
      });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Gagal uji coba.' });
    }
  };

  return (
    <div className="bg-[var(--md-surface-container)] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[var(--md-on-surface)]">
            {lang === 'id' ? 'Kas, Reminder Interaktif & Kesehatan HP' : 'Cashbook, Reminders & Device Health'}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            {lang === 'id'
              ? 'Catat order (#catat/#rekap), absen/tagihan balas Hadir/Lunas (#absen), & pantau baterai/suhu HP.'
              : 'Track orders (#catat/#rekap), interactive attendance/bills (#absen), and monitor phone battery/temp.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[var(--md-surface-dim)] p-1 rounded-xl border border-zinc-800">
          {[
            { id: 'cash' as const, label: 'Kas & Order', icon: Wallet },
            { id: 'reminders' as const, label: 'Reminder & Absen', icon: BellRing },
            { id: 'health' as const, label: 'Baterai & Suhu', icon: BatteryCharging },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${
            notice.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {subTab === 'cash' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3">
              <div className="text-[11px] text-zinc-400">Saldo Hari Ini</div>
              <div className="text-base font-bold text-[var(--md-on-surface)] mt-0.5">
                {formatRp(snap?.cashSummaryToday.balance ?? 0)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                +{formatRp(snap?.cashSummaryToday.totalIn ?? 0)} / -{formatRp(snap?.cashSummaryToday.totalOut ?? 0)}
              </div>
            </div>
            <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3">
              <div className="text-[11px] text-zinc-400">Saldo Bulan Ini</div>
              <div className="text-base font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {formatRp(snap?.cashSummaryMonth.balance ?? 0)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {snap?.cashSummaryMonth.count ?? 0} transaksi
              </div>
            </div>
            <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-zinc-400">Total Semua</div>
                <div className="text-base font-bold text-[var(--md-primary)] mt-0.5">
                  {formatRp(snap?.cashSummaryAll.balance ?? 0)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-[var(--md-surface-container-high)] border border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface)] hover:border-[var(--md-primary)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void handleAddCash(e)} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <select
              value={cashType}
              onChange={(e) => setCashType(e.target.value as CashEntryType)}
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            >
              <option value="IN">Pemasukan (+)</option>
              <option value="OUT">Pengeluaran (-)</option>
            </select>
            <input
              type="text"
              inputMode="numeric"
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
              placeholder="Nominal (cth: 50000)"
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <input
              type="text"
              value={cashCategory}
              onChange={(e) => setCashCategory(e.target.value)}
              placeholder="Kategori"
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <input
              type="text"
              value={cashNote}
              onChange={(e) => setCashNote(e.target.value)}
              placeholder="Catatan order..."
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat
            </button>
          </form>

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {(snap?.cashEntries ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">
                Belum ada catatan kas. Kirim <code className="text-[var(--md-primary)]">#catat masuk 50000 order</code> di WhatsApp atau tambah di atas.
              </p>
            ) : (
              (snap?.cashEntries ?? []).slice(0, 30).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 bg-[var(--md-surface-dim)] border border-black/[0.08] dark:border-white/[0.08] rounded-xl px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-bold ${
                          entry.type === 'IN' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {entry.type === 'IN' ? '+' : '-'}
                        {formatRp(entry.amount)}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-zinc-800 text-[var(--md-on-surface-variant)]">
                        {entry.category}
                      </span>
                      <span className="text-[11px] text-zinc-500">{entry.source}</span>
                    </div>
                    {entry.note && <p className="text-[11px] text-zinc-400 truncate mt-0.5">{entry.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        kind: 'cash',
                        id: entry.id,
                        label: `${entry.type === 'IN' ? '+' : '-'}${formatRp(entry.amount)} (${entry.category})`,
                      })
                    }
                    className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'reminders' && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleAddReminder(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Judul (cth: Absen Piket / Tagihan WiFi)"
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <select
              value={remKind}
              onChange={(e) => setRemKind(e.target.value as InteractiveReminderKind)}
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            >
              <option value="ATTENDANCE">Absen Grup (balas Hadir)</option>
              <option value="BILL">Tagihan (balas Lunas)</option>
              <option value="BIRTHDAY">Ulang Tahun / Pengingat</option>
            </select>
            <input
              type="text"
              value={remTarget}
              onChange={(e) => setRemTarget(e.target.value)}
              placeholder="Nomor WA / JID Grup (@g.us)"
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <input
              type="date"
              value={remDate}
              onChange={(e) => setRemDate(e.target.value)}
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <input
              type="time"
              value={remTime}
              onChange={(e) => setRemTime(e.target.value)}
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <select
              value={remRepeat}
              onChange={(e) => setRemRepeat(e.target.value as InteractiveReminderRepeat)}
              className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            >
              <option value="ONCE">Sekali</option>
              <option value="DAILY">Harian</option>
              <option value="MONTHLY">Bulanan</option>
              <option value="YEARLY">Tahunan</option>
            </select>
            <input
              type="text"
              value={remMsg}
              onChange={(e) => setRemMsg(e.target.value)}
              placeholder="Isi pesan pengingat..."
              className="sm:col-span-2 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Simpan Reminder
            </button>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {(snap?.reminders ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">
                Belum ada reminder. Bisa juga ketik <code className="text-[var(--md-primary)]">#absen Rapat Malam</code> langsung di grup WA.
              </p>
            ) : (
              (snap?.reminders ?? []).map((rem) => (
                <div
                  key={rem.id}
                  className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[var(--md-on-surface)]">{rem.title}</span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]">
                        {rem.kind} · {rem.repeat}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {rem.scheduleDate} {rem.scheduleTime}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">{rem.targetJid}</p>
                    <p className="text-[11px] text-emerald-400 mt-0.5">
                      Terkonfirmasi: {rem.confirmations.length} orang
                      {rem.confirmations.length > 0
                        ? ` (${rem.confirmations.slice(0, 3).map((c) => c.senderName).join(', ')})`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await controlApi.clearReminderConfirmations(rem.id);
                        await load();
                      }}
                      className="p-1.5 rounded-lg bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
                      title="Reset konfirmasi"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: 'reminder',
                          id: rem.id,
                          label: rem.title,
                        })
                      }
                      className="p-1.5 rounded-lg bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'health' && (
        <div className="space-y-4">
          {snap?.lastDeviceHealth && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center gap-2">
                <BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-[11px] text-zinc-400">Baterai Terakhir</div>
                  <div className="font-bold text-[var(--md-on-surface)]">
                    {snap.lastDeviceHealth.batteryPercent}% {snap.lastDeviceHealth.isCharging ? '⚡' : ''}
                  </div>
                </div>
              </div>
              <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-[11px] text-zinc-400">Suhu HP</div>
                  <div className="font-bold text-[var(--md-on-surface)]">{snap.lastDeviceHealth.temperatureC}°C</div>
                </div>
              </div>
              <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3">
                <div className="text-[11px] text-zinc-400">Status Termal</div>
                <div className="font-bold text-[var(--md-on-surface)]">
                  {snap.lastDeviceHealth.thermalState ?? 'NORMAL'}
                  {snap.lastDeviceHealth.thermalStatus &&
                  snap.lastDeviceHealth.thermalStatus !== 'UNKNOWN'
                    ? ` · OS:${snap.lastDeviceHealth.thermalStatus}`
                    : ''}
                </div>
              </div>
              <div className="bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3">
                <div className="text-[11px] text-zinc-400">Putus Koneksi (Jendela Aktif)</div>
                <div className="font-bold text-[var(--md-on-surface)]">{snap.recentDisconnectCount}x</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-zinc-400">Batas Baterai Rendah (%)</span>
              <input
                type="number"
                min={5}
                max={80}
                value={minBatt}
                onChange={(e) => setMinBatt(Number(e.target.value) || 20)}
                className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-zinc-400">Batas Suhu Panas (°C)</span>
              <input
                type="number"
                min={30}
                max={65}
                value={maxTemp}
                onChange={(e) => setMaxTemp(Number(e.target.value) || 42)}
                className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-zinc-400">Cooldown Notifikasi (menit)</span>
              <input
                type="number"
                min={5}
                max={360}
                value={cooldownMin}
                onChange={(e) => setCooldownMin(Number(e.target.value) || 30)}
                className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--md-on-surface-variant)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={healthEnabled}
                onChange={(e) => setHealthEnabled(e.target.checked)}
                className="accent-[var(--md-primary)] w-4 h-4"
              />
              Aktifkan peringatan baterai & suhu ke WA Owner
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={spikeAlert}
                onChange={(e) => setSpikeAlert(e.target.checked)}
                className="accent-[var(--md-primary)] w-4 h-4"
              />
              Peringatan lonjakan disconnect (≥3x / 15 mnt)
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleSaveHealth()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer"
            >
              Simpan Pengaturan
            </button>
            <button
              type="button"
              onClick={() => void handleTestHealth()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-surface-container-high)] border border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface)] hover:border-[var(--md-primary)] cursor-pointer"
            >
              Uji Kirim Alert ke WA
            </button>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmDelete)}
        title={confirmDelete?.kind === 'cash' ? 'Hapus Catatan Kas?' : 'Hapus Reminder Interaktif?'}
        description={
          confirmDelete
            ? `Data "${confirmDelete.label}" akan dihapus permanen dari penyimpanan bot.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          void (async () => {
            setDeleting(true);
            try {
              if (confirmDelete.kind === 'cash') {
                await controlApi.deleteCashEntry(confirmDelete.id);
              } else {
                await controlApi.deleteReminder(confirmDelete.id);
              }
              await load();
              setConfirmDelete(null);
            } catch (err) {
              setNotice({
                ok: false,
                text: err instanceof Error ? err.message : 'Gagal menghapus data.',
              });
            } finally {
              setDeleting(false);
            }
          })();
        }}
      />
    </div>
  );
};
