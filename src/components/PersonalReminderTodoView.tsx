import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BotLanguage,
  PersonalReminderChannel,
  PersonalReminderItem,
  PersonalReminderRepeat,
  PersonalReminderTodoSnapshot,
  PersonalTodoItem,
  PersonalTodoPriority,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import type { SystemReliabilityAdapter } from '../core/reliabilityBridge';
import { formatIndonesianDateTimeWithZone } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  AlarmClock,
  Bell,
  CheckCircle2,
  CheckSquare,
  Clock,
  ListTodo,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Smartphone,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

interface PersonalReminderTodoViewProps {
  language: BotLanguage;
  isMock: boolean;
  botId?: string;
  contacts?: SyncedContact[];
  reliabilityAdapter?: SystemReliabilityAdapter;
}

type PendingConfirmAction =
  | { kind: 'deleteReminder'; id: string; label: string }
  | { kind: 'deleteTodo'; id: string; label: string }
  | { kind: 'clearCompletedTodos' }
  | { kind: 'clearLogs' };

function todayYmdInJakarta(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = new Map(parts.map((p) => [p.type, p.value]));
    return `${map.get('year')}-${map.get('month')}-${map.get('day')}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const PersonalReminderTodoView: React.FC<PersonalReminderTodoViewProps> = ({
  language,
  isMock,
  botId = 'default',
  contacts = [],
  reliabilityAdapter,
}) => {
  const [snapshot, setSnapshot] = useState<PersonalReminderTodoSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !isMock);
  const [mutating, setMutating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  // Settings form
  const [ownerJidInput, setOwnerJidInput] = useState('');
  const [defaultChannel, setDefaultChannel] = useState<PersonalReminderChannel>('BOTH');
  const [timeZoneInput, setTimeZoneInput] = useState('Asia/Jakarta');

  // Reminder form
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [remTitle, setRemTitle] = useState('');
  const [remMessage, setRemMessage] = useState('');
  const [remDateYmd, setRemDateYmd] = useState(() => todayYmdInJakarta());
  const [remTimeHhMm, setRemTimeHhMm] = useState('09:00');
  const [remRepeat, setRemRepeat] = useState<PersonalReminderRepeat>('ONCE');
  const [remChannel, setRemChannel] = useState<PersonalReminderChannel>('BOTH');
  const [remTargetJid, setRemTargetJid] = useState('');
  const [remSnoozeDefault, setRemSnoozeDefault] = useState(10);
  const [reminderFilter, setReminderFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');

  // To-do form
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [todoTitle, setTodoTitle] = useState('');
  const [todoNotes, setTodoNotes] = useState('');
  const [todoPriority, setTodoPriority] = useState<PersonalTodoPriority>('NORMAL');
  const [todoDueDate, setTodoDueDate] = useState('');
  const [todoDueTime, setTodoDueTime] = useState('');
  const [todoFilter, setTodoFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');

  const syncNativeAlarms = useCallback(
    (snap: PersonalReminderTodoSnapshot) => {
      if (!reliabilityAdapter) return;
      const relStatus = reliabilityAdapter.getStatus();
      if (!relStatus.isNativeAndroid) return;
      const nowMs = Date.now();
      for (const rem of snap.reminders) {
        const alarmId = `personal_rem_${rem.id}`;
        if (
          rem.status !== 'COMPLETED' &&
          (rem.channel === 'ANDROID_LOCAL' || rem.channel === 'BOTH') &&
          rem.nextTriggerAtMs > nowMs - 60_000
        ) {
          reliabilityAdapter.scheduleStudentAlarm({
            alarmId,
            title: `CUYARA Reminder: ${rem.title}`,
            body: rem.message || rem.title,
            triggerAtMs: Math.max(nowMs + 1500, rem.nextTriggerAtMs),
            category: 'SCHEDULE',
            accountId: botId || 'default',
          });
        } else {
          reliabilityAdapter.cancelStudentAlarm(alarmId);
        }
      }
    },
    [botId, reliabilityAdapter]
  );

  const applySnapshot = useCallback(
    (next: PersonalReminderTodoSnapshot) => {
      setSnapshot(next);
      setOwnerJidInput(next.ownerNotificationJid || '');
      setDefaultChannel(next.defaultChannel || 'BOTH');
      setTimeZoneInput(next.timeZone || 'Asia/Jakarta');
      syncNativeAlarms(next);
    },
    [syncNativeAlarms]
  );

  const loadData = useCallback(async () => {
    if (isMock) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await controlApiClient.getPersonalReminders();
      applySnapshot(snap);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat data Personal Reminder & To-Do.'
      );
    } finally {
      setLoading(false);
    }
  }, [applySnapshot, isMock]);

  useEffect(() => {
    void loadData();
  }, [loadData, botId]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.updatePersonalReminderSettings({
        ownerNotificationJid: ownerJidInput.trim(),
        defaultChannel,
        timeZone: timeZoneInput,
      });
      applySnapshot(next);
      setNoticeMsg('Pengaturan notifikasi Personal Reminder berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setMutating(false);
    }
  };

  const resetReminderForm = () => {
    setEditingReminderId(null);
    setRemTitle('');
    setRemMessage('');
    setRemDateYmd(todayYmdInJakarta());
    setRemTimeHhMm('09:00');
    setRemRepeat('ONCE');
    setRemChannel(snapshot?.defaultChannel ?? 'BOTH');
    setRemTargetJid('');
    setRemSnoozeDefault(10);
  };

  const startEditReminder = (rem: PersonalReminderItem) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setEditingReminderId(rem.id);
    setRemTitle(rem.title);
    setRemMessage(rem.message);
    setRemDateYmd(rem.scheduleDateYmd);
    setRemTimeHhMm(rem.scheduleTimeHhMm);
    setRemRepeat(rem.repeat);
    setRemChannel(rem.channel);
    setRemTargetJid(rem.targetJid);
    setRemSnoozeDefault(rem.snoozeMinutesDefault || 10);
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!remTitle.trim()) {
      setErrorMsg('Judul pengingat wajib diisi.');
      return;
    }
    setMutating(true);
    try {
      const res = await controlApiClient.upsertPersonalReminder({
        id: editingReminderId ?? undefined,
        title: remTitle.trim(),
        message: remMessage.trim(),
        scheduleDateYmd: remDateYmd,
        scheduleTimeHhMm: remTimeHhMm,
        repeat: remRepeat,
        timeZone: timeZoneInput || 'Asia/Jakarta',
        channel: remChannel,
        targetJid: remTargetJid.trim(),
        snoozeMinutesDefault: remSnoozeDefault,
      });
      applySnapshot(res.snapshot);
      setNoticeMsg(
        editingReminderId
          ? `Pengingat "${res.item.title}" diperbarui.`
          : `Pengingat "${res.item.title}" dijadwalkan.`
      );
      resetReminderForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengingat.');
    } finally {
      setMutating(false);
    }
  };

  const handleSnoozeReminder = async (rem: PersonalReminderItem, minutes: number) => {
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.snoozePersonalReminder(rem.id, minutes);
      applySnapshot(res.snapshot);
      setNoticeMsg(`Pengingat "${rem.title}" ditunda ${minutes} menit.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menunda pengingat.');
    } finally {
      setMutating(false);
    }
  };

  const handleCompleteReminder = async (rem: PersonalReminderItem) => {
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.completePersonalReminder(rem.id);
      applySnapshot(res.snapshot);
      setNoticeMsg(`Pengingat "${rem.title}" ditandai selesai.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyelesaikan pengingat.');
    } finally {
      setMutating(false);
    }
  };

  const handleReactivateReminder = async (rem: PersonalReminderItem) => {
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.reactivatePersonalReminder(rem.id);
      applySnapshot(res.snapshot);
      setNoticeMsg(`Pengingat "${rem.title}" diaktifkan kembali.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengaktifkan pengingat.');
    } finally {
      setMutating(false);
    }
  };

  const resetTodoForm = () => {
    setEditingTodoId(null);
    setTodoTitle('');
    setTodoNotes('');
    setTodoPriority('NORMAL');
    setTodoDueDate('');
    setTodoDueTime('');
  };

  const startEditTodo = (todo: PersonalTodoItem) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setEditingTodoId(todo.id);
    setTodoTitle(todo.title);
    setTodoNotes(todo.notes);
    setTodoPriority(todo.priority);
    setTodoDueDate(todo.dueDateYmd);
    setTodoDueTime(todo.dueTimeHhMm);
  };

  const handleSaveTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!todoTitle.trim()) {
      setErrorMsg('Judul tugas to-do wajib diisi.');
      return;
    }
    setMutating(true);
    try {
      const res = await controlApiClient.upsertPersonalTodo({
        id: editingTodoId ?? undefined,
        title: todoTitle.trim(),
        notes: todoNotes.trim(),
        priority: todoPriority,
        dueDateYmd: todoDueDate,
        dueTimeHhMm: todoDueTime,
      });
      applySnapshot(res.snapshot);
      setNoticeMsg(
        editingTodoId ? `To-Do "${res.item.title}" diperbarui.` : `To-Do "${res.item.title}" ditambahkan.`
      );
      resetTodoForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan to-do.');
    } finally {
      setMutating(false);
    }
  };

  const handleToggleTodo = async (todo: PersonalTodoItem) => {
    setMutating(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.togglePersonalTodo(todo.id);
      applySnapshot(res.snapshot);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status to-do.');
    } finally {
      setMutating(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    const act = pendingConfirm;
    setPendingConfirm(null);
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (act.kind === 'deleteReminder') {
        const res = await controlApiClient.deletePersonalReminder(act.id);
        reliabilityAdapter?.cancelStudentAlarm(`personal_rem_${act.id}`);
        applySnapshot(res.snapshot);
        setNoticeMsg(`Pengingat "${act.label}" dihapus.`);
      } else if (act.kind === 'deleteTodo') {
        const res = await controlApiClient.deletePersonalTodo(act.id);
        applySnapshot(res.snapshot);
        setNoticeMsg(`To-Do "${act.label}" dihapus.`);
      } else if (act.kind === 'clearCompletedTodos') {
        const res = await controlApiClient.clearCompletedPersonalTodos();
        applySnapshot(res.snapshot);
        setNoticeMsg(`${res.cleared} to-do selesai dibersihkan.`);
      } else if (act.kind === 'clearLogs') {
        const next = await controlApiClient.clearPersonalReminderLogs();
        applySnapshot(next);
        setNoticeMsg('Log pengiriman pengingat dibersihkan.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses tindakan.');
    } finally {
      setMutating(false);
    }
  };

  const filteredReminders = useMemo(() => {
    const list = snapshot?.reminders ?? [];
    if (reminderFilter === 'ACTIVE') return list.filter((r) => r.status !== 'COMPLETED');
    if (reminderFilter === 'COMPLETED') return list.filter((r) => r.status === 'COMPLETED');
    return list;
  }, [snapshot?.reminders, reminderFilter]);

  const filteredTodos = useMemo(() => {
    const list = snapshot?.todos ?? [];
    if (todoFilter === 'OPEN') return list.filter((t) => !t.completed);
    if (todoFilter === 'DONE') return list.filter((t) => t.completed);
    return list;
  }, [snapshot?.todos, todoFilter]);

  const activeRemindersCount = (snapshot?.reminders ?? []).filter(
    (r) => r.status !== 'COMPLETED'
  ).length;
  const openTodosCount = (snapshot?.todos ?? []).filter((t) => !t.completed).length;
  const doneTodosCount = (snapshot?.todos ?? []).filter((t) => t.completed).length;

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          Reminder &amp; To-Do Pribadi
        </h2>
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          {language === 'id'
            ? 'Jalankan runtime Node.js lokal agar pengingat #ingat dan daftar #todo tersimpan persisten dan dapat mengirim notifikasi WhatsApp/Android.'
            : 'Start the local Node.js runtime to persist personal reminders (#ingat) and to-dos (#todo) with WhatsApp/Android notifications.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Stats */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <AlarmClock className="h-4 w-4 text-[var(--md-primary)]" />
              <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                {language === 'id' ? 'Personal Reminder & To-Do' : 'Personal Reminder & To-Do'}
              </h2>
              <span className="rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                100% Lokal · Tanpa Gemini Key
              </span>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Kelola pengingat pribadi (#ingat) dengan snooze & pengulangan serta daftar tugas (#todo) yang tersimpan persisten dan anti notifikasi ganda.'
                : 'Manage personal reminders (#ingat) with snooze & recurrence plus persistent personal tasks (#todo) with duplicate prevention.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading || mutating}
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50"
            >
              <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{language === 'id' ? 'Muat Ulang' : 'Reload'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">Pengingat Aktif</p>
            <p className="mt-1 font-display text-xl font-bold text-[var(--md-on-surface)]">
              {activeRemindersCount}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">To-Do Terbuka</p>
            <p className="mt-1 font-display text-xl font-bold text-[var(--md-primary)]">{openTodosCount}</p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">To-Do Selesai</p>
            <p className="mt-1 font-display text-xl font-bold text-[var(--md-primary)]">{doneTodosCount}</p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">Zona Waktu Default</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--md-on-surface)]">
              {snapshot?.timeZone || 'Asia/Jakarta'}
            </p>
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
            <span>Memuat Reminder &amp; To-Do...</span>
          </div>
        )}

        {/* Quick WhatsApp Commands + Notification Settings */}
        <form
          onSubmit={(e) => void handleSaveSettings(e)}
          className="grid gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 md:grid-cols-12"
        >
          <div className="md:col-span-5">
            <label className="block text-[11px] text-[var(--md-on-surface-variant)]">
              Nomor Owner Notifikasi WhatsApp (Opsional)
            </label>
            <input
              type="text"
              value={ownerJidInput}
              onChange={(e) => setOwnerJidInput(e.target.value)}
              placeholder="Kosong = gunakan nomor pemilik bot terhubung (atau isi 628xxx)"
              className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
            />
            {contacts.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setOwnerJidInput(e.target.value);
                }}
                className="mt-1.5 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
              >
                <option value="">-- Pilih cepat dari kontak tersinkron --</option>
                {contacts.slice(0, 50).map((c) => (
                  <option key={c.phoneNumber} value={c.phoneNumber}>
                    {c.name} ({c.phoneNumber})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Kanal Notifikasi Default</label>
            <select
              value={defaultChannel}
              onChange={(e) => setDefaultChannel(e.target.value as PersonalReminderChannel)}
              className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
            >
              <option value="BOTH">WhatsApp Owner + Notifikasi Android</option>
              <option value="WHATSAPP_OWNER">WhatsApp Owner Saja</option>
              <option value="ANDROID_LOCAL">Notifikasi Android Lokal Saja</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Zona Waktu</label>
            <select
              value={timeZoneInput}
              onChange={(e) => setTimeZoneInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
            >
              <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
              <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
              <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={mutating}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              <span>Simpan</span>
            </button>
          </div>
          <div className="md:col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/[0.06] dark:border-white/[0.056] pt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
            <span>Perintah WhatsApp:</span>
            <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
              #ingat 15:00 bayar listrik
            </code>
            <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
              #ingat daily 07:00 minum air
            </code>
            <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
              #ingat snooze 1 15
            </code>
            <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
              #todo tambah beli kebutuhan rumah
            </code>
          </div>
        </form>
      </section>

      {/* Main Grid: Reminders (left 7 cols) + To-Do (right 5 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Reminders Column */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--md-primary)]" />
                <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                  {editingReminderId ? 'Edit Pengingat' : 'Tambah Pengingat Pribadi'}
                </h3>
              </div>
              {editingReminderId && (
                <button
                  type="button"
                  onClick={resetReminderForm}
                  className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3 w-3" />
                  <span>Batal Edit</span>
                </button>
              )}
            </div>

            <form onSubmit={(e) => void handleSaveReminder(e)} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Judul Pengingat</label>
                <input
                  type="text"
                  required
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="Contoh: Bayar listrik bulanan"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Isi Pesan Tambahan (Opsional)</label>
                <input
                  type="text"
                  value={remMessage}
                  onChange={(e) => setRemMessage(e.target.value)}
                  placeholder="Detail atau nominal pengingat..."
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Tanggal</label>
                <input
                  type="date"
                  value={remDateYmd}
                  onChange={(e) => setRemDateYmd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Jam (WIB)</label>
                <input
                  type="time"
                  value={remTimeHhMm}
                  onChange={(e) => setRemTimeHhMm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Pengulangan</label>
                <select
                  value={remRepeat}
                  onChange={(e) => setRemRepeat(e.target.value as PersonalReminderRepeat)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="ONCE">Sekali (ONCE)</option>
                  <option value="DAILY">Harian (DAILY)</option>
                  <option value="WEEKLY">Mingguan (WEEKLY)</option>
                  <option value="MONTHLY">Bulanan (MONTHLY)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Kanal Pengingat</label>
                <select
                  value={remChannel}
                  onChange={(e) => setRemChannel(e.target.value as PersonalReminderChannel)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="BOTH">WhatsApp + Android Alarm</option>
                  <option value="WHATSAPP_OWNER">WhatsApp Owner Saja</option>
                  <option value="ANDROID_LOCAL">Android Notifikasi Saja</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Snooze Default (Menit)</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={remSnoozeDefault}
                  onChange={(e) => setRemSnoozeDefault(Math.max(1, Number(e.target.value) || 10))}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Override Nomor WA (Opsional)</label>
                <input
                  type="text"
                  value={remTargetJid}
                  onChange={(e) => setRemTargetJid(e.target.value)}
                  placeholder="Kosong = nomor owner"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={mutating}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  {editingReminderId ? (
                    <Pencil className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {editingReminderId ? 'Simpan Perubahan Pengingat' : 'Jadwalkan Pengingat'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Reminder List */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Daftar Pengingat ({filteredReminders.length})
              </h3>
              <div className="flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]">
                {(['ALL', 'ACTIVE', 'COMPLETED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setReminderFilter(f)}
                    className={`rounded px-2 py-0.5 font-mono font-semibold ${
                      reminderFilter === f
                        ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                        : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    {f === 'ALL' ? 'Semua' : f === 'ACTIVE' ? 'Aktif' : 'Selesai'}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {filteredReminders.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada pengingat pada filter ini. Tambahkan di atas atau ketik{' '}
                  <code className="font-mono text-[var(--md-primary)]">#ingat 15:00 bayar listrik</code> di WhatsApp.
                </p>
              ) : (
                filteredReminders.map((rem) => {
                  const isCompleted = rem.status === 'COMPLETED';
                  return (
                    <div
                      key={rem.id}
                      className={`p-3.5 space-y-2 ${
                        editingReminderId === rem.id ? 'bg-[var(--md-primary-container)]/10' : ''
                      }`}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                                rem.status === 'ACTIVE'
                                  ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                                  : rem.status === 'SNOOZED'
                                  ? 'bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]'
                              }`}
                            >
                              {rem.status}
                            </span>
                            <span className="rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                              {rem.repeat}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                              <Smartphone className="h-2.5 w-2.5" />
                              {rem.channel}
                            </span>
                            <h4
                              className={`text-xs font-bold ${
                                isCompleted ? 'line-through text-[var(--md-on-surface-variant)]' : 'text-[var(--md-on-surface)]'
                              }`}
                            >
                              {rem.title}
                            </h4>
                          </div>
                          {rem.message && rem.message !== rem.title && (
                            <p className="text-[11px] text-[var(--md-on-surface-variant)] break-words">{rem.message}</p>
                          )}
                          <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                            <span className="inline-flex items-center gap-1 text-[var(--md-on-surface)]">
                              <Clock className="h-3 w-3 text-[var(--md-primary)]" />
                              {rem.scheduleDateYmd} {rem.scheduleTimeHhMm} ({rem.timeZone})
                            </span>
                            <span>· Terpicu {rem.triggerCount}x</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          {!isCompleted && (
                            <>
                              {[5, 10, 30].map((mins) => (
                                <button
                                  key={mins}
                                  type="button"
                                  disabled={mutating}
                                  onClick={() => void handleSnoozeReminder(rem, mins)}
                                  title={`Snooze +${mins} menit`}
                                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-50"
                                >
                                  +{mins}m
                                </button>
                              ))}
                              <button
                                type="button"
                                disabled={mutating}
                                onClick={() => void handleCompleteReminder(rem)}
                                className="rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 disabled:opacity-50"
                              >
                                Selesai
                              </button>
                            </>
                          )}
                          {isCompleted && (
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => void handleReactivateReminder(rem)}
                              className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Aktifkan</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => startEditReminder(rem)}
                            aria-label={`Edit pengingat ${rem.title}`}
                            className="p-1.5 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() =>
                              setPendingConfirm({
                                kind: 'deleteReminder',
                                id: rem.id,
                                label: rem.title,
                              })
                            }
                            aria-label={`Hapus pengingat ${rem.title}`}
                            className="p-1.5 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Personal To-Do Column */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-[var(--md-primary)]" />
                <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                  {editingTodoId ? 'Edit To-Do Pribadi' : 'Tambah To-Do Pribadi'}
                </h3>
              </div>
              {editingTodoId && (
                <button
                  type="button"
                  onClick={resetTodoForm}
                  className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3 w-3" />
                  <span>Batal</span>
                </button>
              )}
            </div>

            <form onSubmit={(e) => void handleSaveTodo(e)} className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Judul Tugas</label>
                <input
                  type="text"
                  required
                  value={todoTitle}
                  onChange={(e) => setTodoTitle(e.target.value)}
                  placeholder="Contoh: Beli kebutuhan rumah"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  value={todoNotes}
                  onChange={(e) => setTodoNotes(e.target.value)}
                  placeholder="Detail singkat atau daftar barang..."
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Prioritas</label>
                  <select
                    value={todoPriority}
                    onChange={(e) => setTodoPriority(e.target.value as PersonalTodoPriority)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 text-xs text-[var(--md-on-surface)]"
                  >
                    <option value="LOW">LOW</option>
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Tenggat (Opsional)</label>
                  <input
                    type="date"
                    value={todoDueDate}
                    onChange={(e) => setTodoDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 font-mono text-[11px] text-[var(--md-on-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Jam (Opsional)</label>
                  <input
                    type="time"
                    value={todoDueTime}
                    onChange={(e) => setTodoDueTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 font-mono text-[11px] text-[var(--md-on-surface)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={mutating}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                {editingTodoId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{editingTodoId ? 'Simpan Perubahan To-Do' : 'Tambah To-Do'}</span>
              </button>
            </form>
          </section>

          {/* To-Do List */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Daftar To-Do ({filteredTodos.length})
              </h3>
              <div className="flex items-center gap-2">
                {doneTodosCount > 0 && (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => setPendingConfirm({ kind: 'clearCompletedTodos' })}
                    className="text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline"
                  >
                    Hapus Selesai ({doneTodosCount})
                  </button>
                )}
                <div className="flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]">
                  {(['ALL', 'OPEN', 'DONE'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTodoFilter(f)}
                      className={`rounded px-2 py-0.5 font-mono font-semibold ${
                        todoFilter === f
                          ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                          : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {f === 'ALL' ? 'Semua' : f === 'OPEN' ? 'Belum' : 'Selesai'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {filteredTodos.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada tugas to-do. Tambahkan di atas atau kirim{' '}
                  <code className="font-mono text-[var(--md-primary)]">#todo tambah beli kebutuhan rumah</code>.
                </p>
              ) : (
                filteredTodos.map((todo) => (
                  <div
                    key={todo.id}
                    className={`flex items-start gap-2.5 p-3.5 ${
                      editingTodoId === todo.id ? 'bg-[var(--md-primary-container)]/10' : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void handleToggleTodo(todo)}
                      aria-label={`Tandai ${todo.title}`}
                      className="mt-0.5 text-[var(--md-primary)] hover:text-[var(--md-primary)]"
                    >
                      {todo.completed ? (
                        <CheckSquare className="h-4 w-4 text-[var(--md-primary)]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            todo.priority === 'HIGH'
                              ? 'bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]'
                              : todo.priority === 'NORMAL'
                              ? 'bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          {todo.priority}
                        </span>
                        <span
                          className={`text-xs font-semibold break-words ${
                            todo.completed ? 'line-through text-[var(--md-on-surface-variant)]' : 'text-[var(--md-on-surface)]'
                          }`}
                        >
                          {todo.title}
                        </span>
                      </div>
                      {todo.notes && (
                        <p className="text-[11px] text-[var(--md-on-surface-variant)] break-words">{todo.notes}</p>
                      )}
                      {(todo.dueDateYmd || todo.dueTimeHhMm) && (
                        <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          Target: {todo.dueDateYmd || '-'} {todo.dueTimeHhMm || ''}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => startEditTodo(todo)}
                        aria-label={`Edit to-do ${todo.title}`}
                        className="p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'deleteTodo',
                            id: todo.id,
                            label: todo.title,
                          })
                        }
                        aria-label={`Hapus to-do ${todo.title}`}
                        className="p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Delivery Logs */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
            Log Pengiriman Pengingat ({snapshot?.logs.length ?? 0})
          </h3>
          {(snapshot?.logs.length ?? 0) > 0 && (
            <button
              type="button"
              disabled={mutating}
              onClick={() => setPendingConfirm({ kind: 'clearLogs' })}
              className="text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline"
            >
              Bersihkan Log
            </button>
          )}
        </div>
        <div className="max-h-60 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
          {(snapshot?.logs ?? []).length === 0 ? (
            <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada riwayat pemicu pengingat.</p>
          ) : (
            snapshot!.logs.slice(0, 40).map((log) => (
              <div key={log.id} className="p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        log.status === 'DELIVERED'
                          ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : log.status === 'LOCAL_TRIGGERED'
                          ? 'bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                          : 'bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--md-primary)]">{log.channel}</span>
                    <span className="font-semibold text-[var(--md-on-surface)]">{log.title}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    {formatIndonesianDateTimeWithZone(log.triggeredAtMs, {
                      timeZone: snapshot?.timeZone || 'Asia/Jakarta',
                    })}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">{log.detail}</p>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'clearLogs'
            ? 'Bersihkan Log Pengingat?'
            : pendingConfirm?.kind === 'clearCompletedTodos'
            ? 'Hapus Semua To-Do Selesai?'
            : pendingConfirm?.kind === 'deleteTodo'
            ? 'Hapus To-Do?'
            : 'Hapus Pengingat?'
        }
        description={
          pendingConfirm?.kind === 'clearLogs'
            ? 'Seluruh riwayat pengiriman pengingat akan dihapus permanen.'
            : pendingConfirm?.kind === 'clearCompletedTodos'
            ? 'Seluruh tugas to-do yang sudah selesai akan dihapus permanen.'
            : pendingConfirm && 'label' in pendingConfirm
            ? `Konfirmasi penghapusan "${pendingConfirm.label}". Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        busy={mutating}
        onConfirm={() => void executeConfirmedAction()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
};
