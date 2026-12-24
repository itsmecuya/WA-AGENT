import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotLanguage,
  BroadcastJob,
  ConfigProfile,
  MessageTemplateItem,
  ServerPluginSnapshot,
  ServerScheduledTask,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import type { GroupDirectoryEntry } from '../core/groupIdentity';
import type { SystemReliabilityAdapter } from '../core/reliabilityBridge';
import { formatIndonesianDateTime, formatIndonesianDateTimeWithZone } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  BookmarkPlus,
  CalendarClock,
  CheckCircle2,
  FileText,
  Pause,
  Pencil,
  Play,
  Radio,
  Send,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';

interface SchedulerBroadcastViewProps {
  language: BotLanguage;
  isMock: boolean;
  contacts?: SyncedContact[];
  reliabilityAdapter?: SystemReliabilityAdapter;
  onSyncConfigState: () => Promise<void>;
}

type SchedTab = 'scheduler' | 'templates' | 'broadcast';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file lampiran.'));
    reader.readAsDataURL(file);
  });
}

function getZonedDateTimeParts(epochMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
} {
  const d = new Date(epochMs);
  const shortDayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const map = new Map<string, string>();
    for (const p of dtf.formatToParts(d)) {
      if (p.type !== 'literal') map.set(p.type, p.value);
    }
    const hourRaw = Number(map.get('hour'));
    return {
      year: Number(map.get('year')) || d.getUTCFullYear(),
      month: Number(map.get('month')) || d.getUTCMonth() + 1,
      day: Number(map.get('day')) || d.getUTCDate(),
      weekday: shortDayMap[map.get('weekday') || ''] ?? d.getUTCDay(),
      hour: hourRaw === 24 ? 0 : Number.isFinite(hourRaw) ? hourRaw : 0,
      minute: Number(map.get('minute')) || 0,
    };
  } catch {
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      weekday: d.getDay(),
      hour: d.getHours(),
      minute: d.getMinutes(),
    };
  }
}

function zonedWallTimeToMs(
  year: number,
  month1To12: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): number {
  const guess = Date.UTC(year, month1To12 - 1, day, hour, minute, 0, 0);
  const zp = getZonedDateTimeParts(guess, timeZone);
  const zonedAsUtc = Date.UTC(zp.year, zp.month - 1, zp.day, zp.hour, zp.minute, 0, 0);
  return guess - (zonedAsUtc - guess);
}

function toDatetimeLocalInZone(epochMs: number, timeZone: string): string {
  const p = getZonedDateTimeParts(epochMs, timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

function computeNextScheduledAtMs(
  mode: 'DAILY' | 'WEEKLY',
  timeOfDay: string,
  daysOfWeek: number[],
  timeZone: string
): number {
  const [hhRaw, mmRaw] = timeOfDay.split(':');
  const hh = Number.isFinite(Number(hhRaw)) ? Number(hhRaw) : 8;
  const mm = Number.isFinite(Number(mmRaw)) ? Number(mmRaw) : 0;
  const nowMs = Date.now();
  const base = getZonedDateTimeParts(nowMs, timeZone);
  const allowedDays = daysOfWeek.length > 0 ? daysOfWeek : [base.weekday];

  for (let offset = 0; offset <= 8; offset += 1) {
    const probe = new Date(Date.UTC(base.year, base.month - 1, base.day + offset, 12, 0, 0));
    const candidateMs = zonedWallTimeToMs(
      probe.getUTCFullYear(),
      probe.getUTCMonth() + 1,
      probe.getUTCDate(),
      hh,
      mm,
      timeZone
    );
    if (candidateMs <= nowMs) continue;
    if (mode === 'DAILY') return candidateMs;
    const dow = getZonedDateTimeParts(candidateMs, timeZone).weekday;
    if (allowedDays.includes(dow)) return candidateMs;
  }
  return nowMs + (mode === 'WEEKLY' ? 7 : 1) * 24 * 60 * 60 * 1000;
}

export const SchedulerBroadcastView: React.FC<SchedulerBroadcastViewProps> = ({
  language,
  isMock,
  contacts = [],
  reliabilityAdapter,
  onSyncConfigState,
}) => {
  const [tab, setTab] = useState<SchedTab>('scheduler');
  const [pluginsSnap, setPluginsSnap] = useState<ServerPluginSnapshot | null>(null);
  const [joinedGroups, setJoinedGroups] = useState<GroupDirectoryEntry[]>([]);
  const [templates, setTemplates] = useState<MessageTemplateItem[]>([]);
  const [profiles, setProfiles] = useState<ConfigProfile[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastJob[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'task'; id: string; label: string }
    | { kind: 'template'; id: string; label: string }
    | { kind: 'profile'; id: string; label: string }
    | null
  >(null);

  // Scheduler Form
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [targetType, setTargetType] = useState<'STORY' | 'CHAT' | 'GROUP'>('CHAT');
  const [targetJid, setTargetJid] = useState('');
  const [scheduleMode, setScheduleMode] = useState<'ONCE' | 'DAILY' | 'WEEKLY' | 'INTERVAL'>('ONCE');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [dateTimeInput, setDateTimeInput] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('08:00');
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [mediaType, setMediaType] = useState<'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT'>('TEXT');
  const [messageText, setMessageText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentMime, setAttachmentMime] = useState('');
  const [attachmentBase64, setAttachmentBase64] = useState('');
  const [quietHoursStart, setQuietHoursStart] = useState('');
  const [quietHoursEnd, setQuietHoursEnd] = useState('');

  // Templates & Profiles Forms
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('UMUM');
  const [tplContent, setTplContent] = useState('');
  const [profName, setProfName] = useState('');
  const [profDesc, setProfDesc] = useState('');

  // Broadcast Form
  const [bcTitle, setBcTitle] = useState('Broadcast CUYARA');
  const [bcTargets, setBcTargets] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcMinDelaySec, setBcMinDelaySec] = useState(5);
  const [bcMaxDelaySec, setBcMaxDelaySec] = useState(15);

  const syncNativeScheduleAlarms = useCallback(
    (snap: ServerPluginSnapshot | null) => {
      if (!reliabilityAdapter?.isNativeAndroid || !snap) return;
      const now = Date.now();
      const descriptors = snap.scheduledTasks
        .filter(
          (t) =>
            t.enabled &&
            !t.paused &&
            typeof t.scheduledAtMs === 'number' &&
            t.scheduledAtMs > now &&
            t.status !== 'SENT' &&
            t.status !== 'EXPIRED'
        )
        .slice(0, 20)
        .map((t) => ({
          alarmId: `sched_${t.id}`,
          title: `Jadwal WA: ${t.title}`,
          body: `Pengiriman ke ${t.targetJid}`,
          triggerAtMs: t.scheduledAtMs!,
          category: 'SCHEDULE' as const,
          accountId: 'scheduler',
        }));
      reliabilityAdapter.syncStudentAlarms(descriptors, 'scheduler');
    },
    [reliabilityAdapter]
  );

  const loadAll = useCallback(async () => {
    if (isMock) return;
    try {
      const [plug, tpls, profs, bcs, groups] = await Promise.all([
        controlApiClient.getLegacyPluginsSnapshot(),
        controlApiClient.listTemplates(),
        controlApiClient.listProfiles(),
        controlApiClient.listBroadcasts(),
        controlApiClient.listJoinedGroups().catch(() => []),
      ]);
      setPluginsSnap(plug);
      syncNativeScheduleAlarms(plug);
      setTemplates(tpls);
      setProfiles(profs);
      setBroadcasts(bcs);
      setJoinedGroups(Array.isArray(groups) ? groups : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data scheduler.');
    }
  }, [isMock, syncNativeScheduleAlarms]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAttachmentPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('Ukuran lampiran jadwal maksimal 12 MB.');
      return;
    }
    const b64 = await readFileAsBase64(file);
    setAttachmentBase64(b64);
    setAttachmentName(file.name);
    setAttachmentMime(file.type || 'application/octet-stream');
    if (file.type.startsWith('image/')) setMediaType('IMAGE');
    else if (file.type.startsWith('video/')) setMediaType('VIDEO');
    else if (file.type.startsWith('audio/')) setMediaType('AUDIO');
    else setMediaType('DOCUMENT');
  };

  const resetSchedulerForm = () => {
    setEditingTaskId(null);
    setTitle('');
    setTargetType('CHAT');
    setTargetJid('');
    setScheduleMode('ONCE');
    setTimezone('Asia/Jakarta');
    setDateTimeInput('');
    setMessageText('');
    setAttachmentBase64('');
    setAttachmentName('');
    setAttachmentMime('');
    setMediaType('TEXT');
    setQuietHoursStart('');
    setQuietHoursEnd('');
  };

  const handleEditTask = (task: ServerScheduledTask) => {
    const tz = task.timezone || 'Asia/Jakarta';
    setEditingTaskId(task.id);
    setTitle(task.title);
    if (task.targetJid === 'status@broadcast') {
      setTargetType('STORY');
      setTargetJid('');
    } else if (task.targetJid.endsWith('@g.us')) {
      setTargetType('GROUP');
      setTargetJid(task.targetJid);
    } else {
      setTargetType('CHAT');
      setTargetJid(task.targetJid);
    }
    setTimezone(tz);
    const rec = task.recurrence;
    if (rec === 'DAILY') setScheduleMode('DAILY');
    else if (rec === 'WEEKLY') setScheduleMode('WEEKLY');
    else if (rec === 'INTERVAL') setScheduleMode('INTERVAL');
    else setScheduleMode('ONCE');

    if (task.scheduledAtMs) {
      setDateTimeInput(toDatetimeLocalInZone(task.scheduledAtMs, tz));
      const parts = getZonedDateTimeParts(task.scheduledAtMs, tz);
      const pad = (n: number) => String(n).padStart(2, '0');
      setTimeOfDay(`${pad(parts.hour)}:${pad(parts.minute)}`);
    }
    setIntervalMinutes(task.intervalMinutes || 60);
    if (Array.isArray(task.daysOfWeek) && task.daysOfWeek.length > 0) {
      setDaysOfWeek(task.daysOfWeek);
    }
    setMessageText(task.messagePayload || '');
    setMediaType(task.mediaKind || 'TEXT');
    setAttachmentName(task.mediaFileName || '');
    setAttachmentMime(task.mediaMimeType || '');
    setAttachmentBase64('');
    setQuietHoursStart(task.quietHoursEnabled ? task.quietStart : '');
    setQuietHoursEnd(task.quietHoursEnabled ? task.quietEnd : '');
    setErrorMsg(null);
    setNoticeMsg(`Mengedit jadwal "${task.title}". Ubah isian lalu klik Simpan.`);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const effectiveTz = timezone || 'Asia/Jakarta';
      let scheduledAtMs: number | null = null;
      if (scheduleMode === 'ONCE') {
        if (dateTimeInput.trim()) {
          const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dateTimeInput.trim());
          if (m) {
            scheduledAtMs = zonedWallTimeToMs(
              Number(m[1]),
              Number(m[2]),
              Number(m[3]),
              Number(m[4]),
              Number(m[5]),
              effectiveTz
            );
          } else {
            const parsed = new Date(dateTimeInput);
            if (Number.isNaN(parsed.getTime())) {
              throw new Error('Waktu eksekusi satu kali tidak valid.');
            }
            scheduledAtMs = parsed.getTime();
          }
        }
      } else if (scheduleMode === 'DAILY' || scheduleMode === 'WEEKLY') {
        scheduledAtMs = computeNextScheduledAtMs(scheduleMode, timeOfDay, daysOfWeek, effectiveTz);
      }

      const next = await controlApiClient.upsertScheduledTask({
        id: editingTaskId ?? undefined,
        title: title.trim() || 'Jadwal Pesan',
        enabled: true,
        paused: false,
        targetJid: targetType === 'STORY' ? 'status@broadcast' : targetJid.trim(),
        messagePayload: messageText,
        intervalMinutes: scheduleMode === 'INTERVAL' ? Math.max(1, intervalMinutes) : 60,
        quietHoursEnabled: Boolean(quietHoursStart.trim() && quietHoursEnd.trim()),
        quietStart: quietHoursStart.trim() || '22:00',
        quietEnd: quietHoursEnd.trim() || '06:00',
        scheduleKind: scheduleMode === 'ONCE' ? 'ONE_TIME' : 'RECURRING',
        scheduledAtMs,
        timezone: effectiveTz,
        recurrence: scheduleMode === 'ONCE' ? 'NONE' : scheduleMode,
        daysOfWeek: scheduleMode === 'WEEKLY' ? daysOfWeek : undefined,
        mediaKind: mediaType === 'TEXT' ? null : mediaType,
        mediaFileName: attachmentName || null,
        mediaMimeType: attachmentMime || null,
        mediaBase64: attachmentBase64 || undefined,
      });
      setPluginsSnap(next);
      syncNativeScheduleAlarms(next);
      const wasEdit = Boolean(editingTaskId);
      resetSchedulerForm();
      setNoticeMsg(wasEdit ? 'Jadwal pesan diperbarui.' : 'Jadwal pesan tersimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      setTemplates(
        await controlApiClient.upsertTemplate({
          name: tplName,
          category: tplCategory,
          content: tplContent,
        })
      );
      setTplName('');
      setTplContent('');
      setNoticeMsg('Template pesan tersimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan template.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      setProfiles(await controlApiClient.saveProfile(profName, profDesc));
      setProfName('');
      setProfDesc('');
      setNoticeMsg('Profil konfigurasi saat ini tersimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const targets = bcTargets
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const minMs = Math.max(800, Math.round(bcMinDelaySec * 1000));
      const maxMs = Math.max(minMs, Math.round(bcMaxDelaySec * 1000));
      const job = await controlApiClient.runBroadcast({
        title: bcTitle,
        targets,
        messageText: bcMessage,
        delayMs: Math.round((minMs + maxMs) / 2),
        minDelayMs: minMs,
        maxDelayMs: maxMs,
      });
      setBroadcasts((prev) => [job, ...prev]);
      setNoticeMsg(`Broadcast selesai: ${job.note}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Broadcast gagal.');
    } finally {
      setBusy(false);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          Scheduler, Templates & Broadcast
        </h2>
        <p className="mt-2 text-sm text-[var(--md-on-surface-variant)]">
          Penjadwalan pesan (`#kirimchat`, `#jadwal`), template, dan broadcast memerlukan runtime backend aktif.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
              {language === 'id'
                ? 'Scheduler, Template, Profil & Broadcast'
                : 'Scheduler, Templates, Profiles & Broadcast'}
            </h2>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              Mendukung perintah WhatsApp `#kirimchat` & `#jadwal`, lampiran media, pause/resume, dan variabel {'{tanggal}'}, {'{jam}'}.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1">
            <button
              type="button"
              onClick={() => setTab('scheduler')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'scheduler' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Scheduler ({pluginsSnap?.scheduledTasks.length ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'templates' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Templates & Profiles</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('broadcast')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'broadcast' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Broadcast</span>
            </button>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {tab === 'scheduler' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                {editingTaskId ? 'Edit Jadwal Pesan' : 'Buat Tugas Terjadwal'}
              </h3>
              {editingTaskId && (
                <button
                  type="button"
                  onClick={resetSchedulerForm}
                  className="text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  Batal Edit
                </button>
              )}
            </div>
            <form onSubmit={(e) => void handleSaveTask(e)} className="mt-4 space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul jadwal (misal: Pengingat Pagi)"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as 'STORY' | 'CHAT' | 'GROUP')}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="CHAT">Personal Chat</option>
                  <option value="GROUP">Group Chat (@g.us)</option>
                  <option value="STORY">WhatsApp Story</option>
                </select>
                <select
                  value={scheduleMode}
                  onChange={(e) =>
                    setScheduleMode(e.target.value as 'ONCE' | 'DAILY' | 'WEEKLY' | 'INTERVAL')
                  }
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="ONCE">Sekali (Tanggal & Jam)</option>
                  <option value="DAILY">Harian (Daily)</option>
                  <option value="WEEKLY">Mingguan (Weekly)</option>
                  <option value="INTERVAL">Interval Menit</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Zona Waktu</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="Asia/Jakarta">WIB — Asia/Jakarta (Default)</option>
                  <option value="Asia/Makassar">WITA — Asia/Makassar</option>
                  <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
                </select>
              </div>

              {targetType !== 'STORY' && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    required
                    value={targetJid}
                    onChange={(e) => setTargetJid(e.target.value)}
                    placeholder={targetType === 'GROUP' ? '120363xxxx@g.us' : '6281234567890'}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                  {targetType === 'CHAT' && contacts.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setTargetJid(e.target.value);
                      }}
                      className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
                    >
                      <option value="">-- Pilih dari kontak tersinkron --</option>
                      {contacts.slice(0, 60).map((c) => (
                        <option key={c.phoneNumber} value={c.phoneNumber}>
                          {c.name} ({c.phoneNumber})
                        </option>
                      ))}
                    </select>
                  )}
                  {targetType === 'GROUP' && joinedGroups.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setTargetJid(e.target.value);
                      }}
                      className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
                    >
                      <option value="">-- Pilih dari grup WhatsApp terhubung --</option>
                      {joinedGroups.map((g) => (
                        <option key={g.groupId} value={g.transportJid || g.groupId}>
                          {g.subject} ({g.size} anggota)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {scheduleMode === 'ONCE' && (
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Tanggal & Jam Eksekusi</label>
                  <input
                    type="datetime-local"
                    required
                    value={dateTimeInput}
                    onChange={(e) => setDateTimeInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                </div>
              )}

              {(scheduleMode === 'DAILY' || scheduleMode === 'WEEKLY') && (
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Jam Eksekusi (HH:mm)</label>
                  <input
                    type="time"
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                </div>
              )}

              {scheduleMode === 'WEEKLY' && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((lbl, idx) => {
                    const active = daysOfWeek.includes(idx);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setDaysOfWeek((prev) =>
                            active ? prev.filter((d) => d !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-1 ${
                          active
                            ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-on-surface)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              )}

              {scheduleMode === 'INTERVAL' && (
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Interval (menit)</label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={quietHoursStart}
                  onChange={(e) => setQuietHoursStart(e.target.value)}
                  placeholder="Quiet start (misal 23:00)"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={quietHoursEnd}
                  onChange={(e) => setQuietHoursEnd(e.target.value)}
                  placeholder="Quiet end (misal 05:00)"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                />
              </div>

              <textarea
                rows={4}
                required={!attachmentBase64}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Isi pesan / caption (dukung {tanggal}, {jam}, {hari})"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)]"
              />

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60">
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  <span>{attachmentName || 'Lampirkan Foto / Video / Audio / PDF (Opsional)'}</span>
                </span>
                <input
                  type="file"
                  onChange={(e) => void handleAttachmentPick(e)}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Simpan Tugas Terjadwal
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Antrean Tugas Terjadwal ({pluginsSnap?.scheduledTasks.length ?? 0})
              </h3>
              <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                Cmd: #kirimchat 628xxx|YYYY-MM-DD HH:mm|pesan
              </span>
            </div>

            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {(pluginsSnap?.scheduledTasks ?? []).length === 0 ? (
                <p className="p-5 text-xs text-[var(--md-on-surface-variant)]">Belum ada tugas terjadwal.</p>
              ) : (
                pluginsSnap?.scheduledTasks.map((task: ServerScheduledTask) => (
                  <div key={task.id} className="p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                          {task.title}
                        </span>
                        <span className="ml-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          {task.recurrence && task.recurrence !== 'NONE'
                            ? task.recurrence
                            : task.scheduleKind || 'RECURRING'}{' '}
                          · {task.mediaKind || 'TEXT'}
                        </span>
                        {task.paused && (
                          <span className="ml-2 rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                            PAUSED
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void controlApiClient
                              .sendScheduledTaskNow(task.id)
                              .then(setPluginsSnap)
                              .catch((e) => setErrorMsg(e instanceof Error ? e.message : 'Gagal kirim'))
                          }
                          className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] text-[var(--md-primary)]"
                        >
                          <Send className="h-3 w-3" />
                          <span>Kirim Sekarang</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void controlApiClient
                              .pauseScheduledTask(task.id, !task.paused)
                              .then(setPluginsSnap)
                          }
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)]"
                          aria-label={task.paused ? 'Resume' : 'Pause'}
                        >
                          {task.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditTask(task)}
                          aria-label={`Edit jadwal ${task.title}`}
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'task',
                              id: task.id,
                              label: task.title || task.targetJid,
                            })
                          }
                          aria-label={`Hapus jadwal ${task.title}`}
                          className="rounded border border-[#FB7185]/40 bg-[#FB7185]/10 p-1 text-[#9F1239] dark:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--md-on-surface-variant)] line-clamp-2">{task.messagePayload}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                      <span>Target: {task.targetJid}</span>
                      {task.scheduledAtMs ? (
                        <span>
                          Jadwal:{' '}
                          {formatIndonesianDateTimeWithZone(task.scheduledAtMs, {
                            timeZone: task.timezone || 'Asia/Jakarta',
                          })}
                        </span>
                      ) : (
                        <span>Interval: {task.intervalMinutes} menit</span>
                      )}
                      {task.lastResultNote && <span className="text-[var(--md-primary)]">{task.lastResultNote}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
              <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Riwayat Pengiriman Jadwal ({pluginsSnap?.scheduleHistory?.length ?? 0})
              </h4>
              <div className="mt-2 max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {(pluginsSnap?.scheduleHistory ?? []).length === 0 ? (
                  <p className="p-3.5 text-xs text-[var(--md-on-surface-variant)]">
                    Belum ada riwayat pengiriman pesan terjadwal.
                  </p>
                ) : (
                  pluginsSnap!.scheduleHistory!.slice(0, 30).map((h) => (
                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-xs">
                      <div className="min-w-0">
                        <span
                          className={`mr-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            h.status === 'SENT'
                              ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                              : h.status === 'EXPIRED'
                                ? 'bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                                : 'bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]'
                          }`}
                        >
                          {h.status}
                        </span>
                        <span className="font-semibold text-[var(--md-on-surface)]">{h.taskTitle}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          &rarr; {h.targetJid}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {formatIndonesianDateTimeWithZone(h.executedAtMs, { timeZone: 'Asia/Jakarta' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Templates */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Template Pesan ({templates.length})
            </h3>
            <form onSubmit={(e) => void handleSaveTemplate(e)} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Nama template"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  placeholder="Kategori"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>
              <textarea
                rows={3}
                required
                value={tplContent}
                onChange={(e) => setTplContent(e.target.value)}
                placeholder="Isi template (bisa gunakan {nama}, {tanggal}, {jam})"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
              >
                Simpan Template
              </button>
            </form>
            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {templates.map((t) => (
                <div key={t.id} className="p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--md-on-surface)]">
                      {t.name} <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">[{t.category}]</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMessageText(t.content);
                          setBcMessage(t.content);
                          setNoticeMsg(`Template "${t.name}" disalin ke form Scheduler & Broadcast.`);
                        }}
                        className="text-[11px] text-[var(--md-primary)]"
                      >
                        Pakai
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'template',
                            id: t.id,
                            label: t.name,
                          })
                        }
                        aria-label={`Hapus template ${t.name}`}
                        className="text-[#9F1239] dark:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[var(--md-on-surface-variant)]">{t.content}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Config Profiles */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <BookmarkPlus className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Profil Konfigurasi ({profiles.length})
              </h3>
            </div>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-2.5">
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                placeholder="Nama profil (misal: Mode Kerja / Mode Tidur)"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
              <input
                type="text"
                value={profDesc}
                onChange={(e) => setProfDesc(e.target.value)}
                placeholder="Deskripsi profil"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                className="w-full rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)]"
              >
                Simpan Konfigurasi Aktif sebagai Profil
              </button>
            </form>
            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {profiles.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada profil konfigurasi tersimpan.</p>
              ) : (
                profiles.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--md-on-surface)]">{p.name}</p>
                      <p className="text-[var(--md-on-surface-variant)]">{p.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await controlApiClient.applyProfile(p.id);
                          await onSyncConfigState();
                          setNoticeMsg(`Profil "${p.name}" diterapkan.`);
                        }}
                        className="rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-primary)]"
                      >
                        Terapkan
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'profile',
                            id: p.id,
                            label: p.name,
                          })
                        }
                        aria-label={`Hapus profil ${p.name}`}
                        className="text-[#9F1239] dark:text-[#FB7185]"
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
      )}

      {tab === 'broadcast' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Broadcast Terkendali (Rate-Limited)
            </h3>
            <form onSubmit={(e) => void handleRunBroadcast(e)} className="mt-4 space-y-3">
              <input
                type="text"
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="Judul Broadcast"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
              <textarea
                rows={4}
                required
                value={bcTargets}
                onChange={(e) => setBcTargets(e.target.value)}
                placeholder="Daftar nomor/JID dipisah baris baru atau koma (maks 50 target)&#10;6281234567890&#10;120363xxxx@g.us"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 font-mono text-xs text-[var(--md-on-surface)]"
              />
              <textarea
                rows={4}
                required
                value={bcMessage}
                onChange={(e) => setBcMessage(e.target.value)}
                placeholder="Isi pesan broadcast..."
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs text-[var(--md-on-surface)]"
              />
              <div className="space-y-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--md-on-surface)]">Jeda Acak Aman (Anti-Ban)</span>
                  <span className="font-mono text-[11px] text-[var(--md-primary)]">
                    {bcMinDelaySec}–{Math.max(bcMinDelaySec, bcMaxDelaySec)} detik / pesan
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                    <span>Min (detik)</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={bcMinDelaySec}
                      onChange={(e) => {
                        const v = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                        setBcMinDelaySec(v);
                        if (bcMaxDelaySec < v) setBcMaxDelaySec(v);
                      }}
                      className="w-full rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                    <span>Max (detik)</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={bcMaxDelaySec}
                      onChange={(e) => {
                        const v = Math.max(bcMinDelaySec, Math.min(60, Number(e.target.value) || bcMinDelaySec));
                        setBcMaxDelaySec(v);
                      }}
                      className="w-full rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    { label: 'Cepat (2–5s)', min: 2, max: 5 },
                    { label: 'Aman (5–15s)', min: 5, max: 15 },
                    { label: 'Ekstra Aman (10–25s)', min: 10, max: 25 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setBcMinDelaySec(p.min);
                        setBcMaxDelaySec(p.max);
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        bcMinDelaySec === p.min && bcMaxDelaySec === p.max
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Jalankan Broadcast Aman
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Riwayat Broadcast ({broadcasts.length})
            </h3>
            <div className="mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {broadcasts.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada riwayat broadcast.</p>
              ) : (
                broadcasts.map((job) => (
                  <div key={job.id} className="p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--md-on-surface)]">{job.title}</span>
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">{job.status}</span>
                    </div>
                    <p className="text-[var(--md-on-surface-variant)]">{job.note}</p>
                    <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                      {formatIndonesianDateTime(job.createdAtMs)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'task'
            ? 'Hapus Jadwal Pesan?'
            : pendingDelete?.kind === 'template'
            ? 'Hapus Template Pesan?'
            : 'Hapus Profil Konfigurasi?'
        }
        description={
          pendingDelete
            ? `"${pendingDelete.label}" akan dihapus permanen dari daftar.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          void (async () => {
            setBusy(true);
            setErrorMsg(null);
            try {
              if (pendingDelete.kind === 'task') {
                setPluginsSnap(await controlApiClient.deleteScheduledTask(pendingDelete.id));
              } else if (pendingDelete.kind === 'template') {
                setTemplates(await controlApiClient.deleteTemplate(pendingDelete.id));
              } else {
                setProfiles(await controlApiClient.deleteProfile(pendingDelete.id));
              }
              setPendingDelete(null);
            } catch (err) {
              setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus item.');
            } finally {
              setBusy(false);
            }
          })();
        }}
      />
    </div>
  );
};
