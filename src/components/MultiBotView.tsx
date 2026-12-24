import React, { useEffect, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotInstanceSummary,
  BotLanguage,
  MultiAccountAutomationSnapshot,
  MultiBotSnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatPhoneWithSensor } from '../core/botBridge';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  hasPersistedBotSession,
  isStartBotButtonDisabled,
  resolveAuthSessionDisplay,
} from '../core/authSessionViewModel';
import { BotConnectionStateBadge } from './StatusPrimitives';
import {
  Activity,
  Bot,
  CheckCircle2,
  Edit3,
  Globe,
  History,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';

interface MultiBotViewProps {
  language: BotLanguage;
  isMock: boolean;
  userRole?: 'ADMIN' | 'USER';
  activeBotId: string;
  botsSnapshot: MultiBotSnapshot | null;
  sensorNomor: boolean;
  onRefreshMultiBots: () => Promise<void>;
  onSelectActiveBot: (botId: string) => Promise<void>;
  onNavigatePairing: () => void;
}

export const MultiBotView: React.FC<MultiBotViewProps> = ({
  language,
  isMock,
  userRole = 'ADMIN',
  activeBotId,
  botsSnapshot,
  sensorNomor,
  onRefreshMultiBots,
  onSelectActiveBot,
  onNavigatePairing,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Add new bot form
  const [newLabel, setNewLabel] = useState('');
  const [inheritGlobal, setInheritGlobal] = useState(true);

  // Rename state
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [editingLabelValue, setEditingLabelValue] = useState('');

  // Confirm delete bot modal
  const [confirmRemoveBot, setConfirmRemoveBot] = useState<BotInstanceSummary | null>(null);
  const [confirmResetSessionBot, setConfirmResetSessionBot] = useState<BotInstanceSummary | null>(null);

  // Global config editor
  const [globalDraft, setGlobalDraft] = useState<AutoReadStoryConfig | null>(
    botsSnapshot?.globalConfig ?? null
  );
  const [applyGlobalToExisting, setApplyGlobalToExisting] = useState(false);

  // Unified WhatsApp Intelligence overview
  const [intelOverview, setIntelOverview] = useState<MultiAccountAutomationSnapshot | null>(null);
  const [expandedHistoryBotId, setExpandedHistoryBotId] = useState<string | null>(null);

  const loadIntelOverview = async () => {
    if (isMock) return;
    try {
      const ov = await controlApiClient.getMultiAccountAutomationOverview();
      setIntelOverview(ov);
    } catch {
      // Non-fatal fallback to botsSnapshot metrics
    }
  };

  const botsStateSignature = (botsSnapshot?.bots ?? [])
    .map((b) => `${b.id}:${b.info.connectionState}:${b.enabled ? '1' : '0'}`)
    .join('|');

  useEffect(() => {
    void loadIntelOverview();
  }, [botsStateSignature, isMock]);

  useEffect(() => {
    if (botsSnapshot?.globalConfig) {
      setGlobalDraft(botsSnapshot.globalConfig);
    }
  }, [botsSnapshot?.globalConfig]);

  const handleAddBot = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    setBusyId('__add__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const created = await controlApiClient.createBotInstance({
        label,
        inheritGlobalConfig: inheritGlobal,
      });
      setNewLabel('');
      await onRefreshMultiBots();
      await onSelectActiveBot(created.bot.id);
      setNoticeMsg(
        language === 'id'
          ? `Bot "${created.bot.label}" (${created.bot.id}) dibuat dengan sesi & workspace terisolasi.`
          : `Bot "${created.bot.label}" (${created.bot.id}) created with isolated workspace & auth directory.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan nomor bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (bot: BotInstanceSummary) => {
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateBotInstance(bot.id, { enabled: !bot.enabled });
      await onRefreshMultiBots();
      setNoticeMsg(
        `${bot.label} ${!bot.enabled ? (language === 'id' ? 'diaktifkan (ON)' : 'enabled') : language === 'id' ? 'dinonaktifkan (OFF)' : 'disabled'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status ON/OFF bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAccessMode = async (bot: BotInstanceSummary) => {
    const nextMode = (bot.config.accessMode ?? 'SELF') === 'SELF' ? 'PUBLIC' : 'SELF';
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateBotInstanceConfig(bot.id, { accessMode: nextMode });
      await onRefreshMultiBots();
      setNoticeMsg(`Mode akses "${bot.label}" diubah ke ${nextMode}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah mode akses bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (botId: string) => {
    const clean = editingLabelValue.trim();
    if (!clean) return;
    setBusyId(botId);
    setErrorMsg(null);
    try {
      await controlApiClient.updateBotInstance(botId, { label: clean });
      setEditingLabelId(null);
      await onRefreshMultiBots();
      setNoticeMsg('Nama bot diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah nama bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBotLifecycle = async (
    bot: BotInstanceSummary,
    action: 'start' | 'stop' | 'reconnect' | 'override_reconnect'
  ) => {
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (action === 'start') {
        await controlApiClient.startBotInstance(bot.id);
      } else if (action === 'stop') {
        await controlApiClient.stopBotInstance(bot.id);
      } else if (action === 'override_reconnect') {
        await controlApiClient.overrideRuntimeCrashLoop(
          `Manual per-account isolation override for ${bot.id}`,
          bot.id
        );
        await controlApiClient.reconnectBotInstance(bot.id);
        setNoticeMsg(`Isolasi akun "${bot.label}" di-reset & reconnect dipicu tanpa mengganggu akun lain.`);
      } else {
        await controlApiClient.reconnectBotInstance(bot.id);
      }
      await Promise.all([onRefreshMultiBots(), loadIntelOverview()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Gagal menjalankan ${action} pada ${bot.label}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSessionConfirmed = async () => {
    if (!confirmResetSessionBot) return;
    const bot = confirmResetSessionBot;
    setBusyId(bot.id);
    setErrorMsg(null);
    try {
      await controlApiClient.deleteBotSessionInstance(bot.id);
      setConfirmResetSessionBot(null);
      await onRefreshMultiBots();
      setNoticeMsg(`Sesi/logout bot "${bot.label}" berhasil dihapus tanpa mengganggu bot lain.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus sesi bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveBotConfirmed = async () => {
    if (!confirmRemoveBot) return;
    const bot = confirmRemoveBot;
    setBusyId(bot.id);
    setErrorMsg(null);
    try {
      const snap = await controlApiClient.removeBotInstance(bot.id);
      setConfirmRemoveBot(null);
      await onRefreshMultiBots();
      if (snap.activeBotId) {
        await onSelectActiveBot(snap.activeBotId);
      }
      setNoticeMsg(`Bot "${bot.label}" (${bot.id}) dan sesinya dihapus permanen.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveGlobalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalDraft) return;
    setBusyId('__global__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateGlobalBotConfig(globalDraft, applyGlobalToExisting);
      await onRefreshMultiBots();
      setNoticeMsg(
        applyGlobalToExisting
          ? 'Konfigurasi Global tersimpan & diterapkan ke semua bot yang ada.'
          : 'Konfigurasi Global tersimpan untuk bot baru berikutnya.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi global.');
    } finally {
      setBusyId(null);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          Multi-Bot WhatsApp Manager (Backend Node.js Diperlukan)
        </h2>
        <p className="mt-2 text-sm text-[var(--md-on-surface-variant)]">
          Pengelolaan banyak nomor bot dengan sesi Baileys 7.0.2 terisolasi, pairing terpisah, dan konfigurasi per bot berjalan pada backend Node.js. Nonaktifkan `?mock=1` dan jalankan server untuk mengelola multi-bot.
        </p>
      </section>
    );
  }

  const bots = botsSnapshot?.bots ?? [];
  const connectedCount = bots.filter((b) => b.info.connectionState === 'CONNECTED').length;
  const recoveringCount = bots.filter(
    (b) =>
      b.info.connectionState === 'CONNECTING' ||
      b.info.connectionState === 'RECONNECTING' ||
      b.info.connectionState === 'NETWORK_OFFLINE'
  ).length;
  const errorCount = bots.filter(
    (b) => b.info.connectionState === 'ERROR' || b.info.connectionState === 'LOGGED_OUT'
  ).length;
  const stoppedCount = bots.filter((b) => b.info.connectionState === 'DISCONNECTED').length;
  const overviewMap = new Map(
    (intelOverview?.accounts ?? []).map((acc) => [acc.botId, acc])
  );
  const avgHealthScore =
    intelOverview && intelOverview.accounts.length > 0
      ? Math.round(
          intelOverview.accounts.reduce((sum, a) => sum + (a.healthScore ?? 100), 0) /
            intelOverview.accounts.length
        )
      : bots.length > 0
      ? Math.round((connectedCount / bots.length) * 100)
      : 100;
  const crashLoopLockedCount = (intelOverview?.accounts ?? []).filter(
    (a) => a.crashLoopLocked
  ).length;
  const totalMsgIn = bots.reduce((sum, b) => sum + (b.info.stats.messagesIn ?? 0), 0);
  const totalMsgOut = bots.reduce((sum, b) => sum + (b.info.stats.messagesOut ?? 0), 0);
  const overviewAccounts = intelOverview?.accounts ?? [];
  const totalQueuedJobs = overviewAccounts.reduce((sum, a) => sum + (a.queueStats?.queued ?? 0), 0);
  const totalActiveJobs = overviewAccounts.reduce((sum, a) => sum + (a.queueStats?.active ?? 0), 0);
  const totalBackloggedAccounts = overviewAccounts.filter((a) => a.queueStats?.backlogged).length;

  return (
    <div className="space-y-6">
      {/* Header & Add Bot */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[var(--md-primary)]" />
              <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
                {language === 'id'
                  ? 'WhatsApp Intelligence Center & Multi-Bot'
                  : 'WhatsApp Intelligence Center & Multi-Bot'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Setiap nomor memiliki folder auth, socket Baileys, skor kesehatan, riwayat koneksi, dan isolasi recovery mandiri.'
                : 'Each number runs in an isolated workspace with separate Baileys socket, health score, connection history, and recovery isolation.'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-[var(--md-on-surface)] tabular-nums">
              Bot Aktif: <strong className="text-[var(--md-primary)]">{connectedCount}</strong> / {bots.length}
            </span>
            <button
              type="button"
              onClick={() => {
                void onRefreshMultiBots();
                void loadIntelOverview();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Unified Multi-Account Health Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Connected Accounts</p>
            <p className="mt-0.5 text-base font-bold text-[var(--md-primary)] tabular-nums">
              {connectedCount} / {bots.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
              Recovery: {recoveringCount} · Error/Out: {errorCount} · Stop: {stoppedCount}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Avg Health Score</p>
            <p
              className={`mt-0.5 text-base font-bold tabular-nums ${
                avgHealthScore >= 80
                  ? 'text-[var(--md-primary)]'
                  : avgHealthScore >= 50
                  ? 'text-[#92400E] dark:text-[#FBBF24]'
                  : 'text-[#9F1239] dark:text-[#FB7185]'
              }`}
            >
              {avgHealthScore} / 100
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Crash-Loop Locked</p>
            <p
              className={`mt-0.5 text-base font-bold tabular-nums ${
                crashLoopLockedCount > 0 ? 'text-[#9F1239] dark:text-[#FB7185]' : 'text-[var(--md-primary)]'
              }`}
            >
              {crashLoopLockedCount}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Traffic &amp; Queues</p>
            <p className="mt-0.5 text-base font-bold text-[var(--md-on-surface)] tabular-nums">
              {totalMsgIn} / {totalMsgOut}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
              Queue: {totalQueuedJobs} antre · {totalActiveJobs} aktif
              {totalBackloggedAccounts > 0 ? (
                <span className="ml-1 text-[#92400E] dark:text-[#FBBF24]">({totalBackloggedAccounts} backlog)</span>
              ) : null}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleAddBot(e)} className="grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
              {language === 'id' ? 'Nama / Label Nomor Bot Baru' : 'New Bot Label'}
            </label>
            <input
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Contoh: Bot CS Toko / Bot Admin 2"
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
              <input
                type="checkbox"
                checked={inheritGlobal}
                onChange={(e) => setInheritGlobal(e.target.checked)}
                className="accent-[var(--md-primary)]"
              />
              <span>Warisi Global Default Config</span>
            </label>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={busyId === '__add__'}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Nomor Bot</span>
            </button>
          </div>
        </form>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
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

      {/* Bots Grid */}
      <section className="grid gap-4 lg:grid-cols-2">
        {bots.map((bot) => {
          const isSelected = bot.id === activeBotId;
          const isBusy = busyId === bot.id;
          const phoneLabel = bot.info.connectedPhone
            ? formatPhoneWithSensor(bot.info.connectedPhone, sensorNomor)
            : language === 'id'
            ? 'Belum terpairing'
            : 'Unpaired';
          const isRunning =
            bot.info.connectionState === 'CONNECTED' ||
            bot.info.connectionState === 'CONNECTING' ||
            bot.info.connectionState === 'QR_REQUIRED' ||
            bot.info.connectionState === 'PAIRING_CODE_REQUIRED' ||
            bot.info.connectionState === 'RECONNECTING' ||
            bot.info.connectionState === 'NETWORK_OFFLINE';
          const intelAcc = overviewMap.get(bot.id);
          const healthScore = intelAcc?.healthScore ?? (bot.info.connectionState === 'CONNECTED' ? 100 : 75);
          const recentConns = bot.info.connectionHistory ?? intelAcc?.recentConnections ?? [];
          const historyExpanded = expandedHistoryBotId === bot.id;

          return (
            <div
              key={bot.id}
              className={`rounded-xl border p-5 space-y-4 transition-colors ${
                isSelected
                  ? 'border-[var(--md-primary)]/70 bg-[var(--md-surface-container)] shadow-[0_0_24px_rgba(147,51,234,0.09)]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                  {editingLabelId === bot.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingLabelValue}
                        onChange={(e) => setEditingLabelValue(e.target.value)}
                        className="rounded border border-[var(--md-primary)] bg-[var(--md-surface-dim)] px-2 py-1 text-xs text-[var(--md-on-surface)]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSubmit(bot.id)}
                        className="rounded bg-[var(--md-primary-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLabelId(null)}
                        className="text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[var(--md-on-surface)] truncate">
                        {bot.label}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLabelId(bot.id);
                          setEditingLabelValue(bot.label);
                        }}
                        aria-label={`Rename ${bot.label}`}
                        className="text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {bot.isDefault && (
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          DEFAULT
                        </span>
                      )}
                      {isSelected && (
                        <span className="rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--md-primary)]">
                          ACTIVE CONSOLE
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                          healthScore >= 80
                            ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]'
                            : healthScore >= 50
                            ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                            : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                        }`}
                      >
                        <Activity className="h-3 w-3" />
                        <span>{healthScore}/100</span>
                      </span>
                      {intelAcc?.diagnosisStatus && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                            intelAcc.diagnosisStatus === 'HEALTHY'
                              ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]'
                              : intelAcc.diagnosisStatus === 'RECOVERING' ||
                                  intelAcc.diagnosisStatus === 'HIGH_LOAD'
                                ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                                : intelAcc.diagnosisStatus === 'DEGRADED'
                                  ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                                  : 'border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]'
                          }`}
                        >
                          {intelAcc.diagnosisStatus}
                        </span>
                      )}
                      {intelAcc?.crashLoopLocked && (
                        <span className="rounded border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185]">
                          CRASH-LOOP LOCKED
                        </span>
                      )}
                    </div>
                  )}
                  <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    ID: {bot.id} · Nomor: <span className="text-[var(--md-on-surface)]">{phoneLabel}</span>
                    {bot.info.connectedName ? ` (${bot.info.connectedName})` : ''}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <BotConnectionStateBadge
                    state={bot.info.connectionState}
                    isMock={false}
                    language={language}
                    sessionExists={hasPersistedBotSession(bot.info)}
                    authSessionStatus={bot.info.authSessionStatus}
                    runtimeState={bot.info.runtimeState}
                    unifiedConnectionState={bot.info.unifiedConnectionState}
                    stoppedByUser={bot.info.stoppedByUser}
                    desiredState={bot.info.desiredState}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleAccessMode(bot)}
                      title="Klik untuk ganti SELF / PUBLIC"
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        (bot.config.accessMode ?? 'SELF') === 'SELF'
                          ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                          : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                      }`}
                    >
                      Mode: {bot.config.accessMode ?? 'SELF'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleEnabled(bot)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        bot.enabled
                          ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      Master Switch: {bot.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                {(() => {
                  const botAuthDisplay = resolveAuthSessionDisplay({
                    info: bot.info,
                    hydrated: true,
                    language,
                  });
                  return (
                    <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                      <p className="text-[var(--md-on-surface-variant)]">Sesi Auth</p>
                      <p className={botAuthDisplay.toneClass}>{botAuthDisplay.label}</p>
                    </div>
                  );
                })()}
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                  <p className="text-[var(--md-on-surface-variant)]">Auto Read Story</p>
                  <p className="font-mono text-[var(--md-on-surface)]">{bot.config.autoReadStatus ? 'ON' : 'OFF'}</p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                  <p className="text-[var(--md-on-surface-variant)]">Anti-Delete / Edit</p>
                  <p className="font-mono text-[var(--md-on-surface)]">
                    {bot.config.antiDeleteMessage !== false ? 'ON' : 'OFF'} /{' '}
                    {bot.config.antiEditMessage !== false ? 'ON' : 'OFF'}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                  <p className="text-[var(--md-on-surface-variant)]">Msg In / Out</p>
                  <p className="text-[var(--md-on-surface)] tabular-nums">
                    {bot.info.stats.messagesIn ?? 0} / {bot.info.stats.messagesOut ?? 0}
                  </p>
                </div>
              </div>

              {intelAcc?.queueStats && (
                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px] font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--md-on-surface-variant)]">
                      Antrean:{' '}
                      <strong className="text-[var(--md-primary)] tabular-nums">
                        {intelAcc.queueStats.queued} queued / {intelAcc.queueStats.active} active
                      </strong>{' '}
                      · ok {intelAcc.queueStats.completed} · fail{' '}
                      {intelAcc.queueStats.nonTimeoutFailed ??
                        Math.max(0, intelAcc.queueStats.failed - intelAcc.queueStats.timedOut)}{' '}
                      · to {intelAcc.queueStats.timedOut} · rty {intelAcc.queueStats.retried}
                    </span>
                    <span className="text-[var(--md-on-surface-variant)] tabular-nums">
                      exec {intelAcc.queueStats.avgExecMs}/{intelAcc.queueStats.p95ExecMs}ms · sock{' '}
                      {intelAcc.queueStats.activeSockets} · lst {intelAcc.queueStats.attachedListeners}
                      {intelAcc.queueStats.backlogged ? (
                        <span className="ml-1.5 rounded border border-[#F59E0B]/45 px-1 text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                          BACKLOG
                        </span>
                      ) : null}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                  <p className="text-[var(--md-on-surface-variant)]">Last Connected</p>
                  <p className="text-[var(--md-on-surface)] tabular-nums">
                    {(bot.info.lastSuccessfulConnectionAtMs ?? intelAcc?.lastConnectedAtMs)
                      ? formatIndonesianDateTime(
                          (bot.info.lastSuccessfulConnectionAtMs ?? intelAcc?.lastConnectedAtMs)!,
                          { includeSeconds: true }
                        )
                      : 'Belum pernah tersambung'}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5">
                  <p className="text-[var(--md-on-surface-variant)]">Last Disconnected</p>
                  <p className="text-[var(--md-on-surface)] tabular-nums">
                    {(bot.info.lastDisconnectedAtMs ?? intelAcc?.lastDisconnectedAtMs)
                      ? formatIndonesianDateTime(
                          (bot.info.lastDisconnectedAtMs ?? intelAcc?.lastDisconnectedAtMs)!,
                          { includeSeconds: true }
                        )
                      : 'Belum ada putus koneksi'}
                  </p>
                  {bot.info.lastDisconnectReason && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-variant)]" title={bot.info.lastDisconnectReason}>
                      {bot.info.lastDisconnectReason}
                    </p>
                  )}
                </div>
              </div>

              {((bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts ?? 0) > 0 ||
                bot.info.nextRetryAtMs ||
                bot.info.lastRecoveredAtMs ||
                (intelAcc?.recoveryStatus && intelAcc.recoveryStatus !== 'IDLE')) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                  <span>
                    Recovery:{' '}
                    <strong className="text-[var(--md-primary)]">
                      {bot.info.reconnectRecoveryStatus ?? intelAcc?.recoveryStatus ?? 'IDLE'}
                    </strong>
                    {(bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts ?? 0) > 0
                      ? ` · Attempt #${bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts}`
                      : ''}
                    {bot.info.lastRecoveryCause ? ` · Cause: ${bot.info.lastRecoveryCause}` : ''}
                  </span>
                  {bot.info.nextRetryAtMs ? (
                    <span className="text-[#92400E] dark:text-[#FBBF24] tabular-nums">
                      Next Retry: {formatIndonesianTimeOnly(bot.info.nextRetryAtMs)}
                    </span>
                  ) : bot.info.lastRecoveredAtMs ? (
                    <span className="text-[var(--md-primary)] tabular-nums">
                      Pulih: {formatIndonesianTimeOnly(bot.info.lastRecoveredAtMs)}
                    </span>
                  ) : null}
                </div>
              )}

              {/* Connection History Timeline Toggle */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setExpandedHistoryBotId(historyExpanded ? null : bot.id)}
                  className="flex w-full items-center justify-between text-left text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <History className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                    <span>Riwayat Koneksi ({recentConns.length})</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--md-primary)]">
                    {historyExpanded ? 'Tutup' : 'Lihat Timeline'}
                  </span>
                </button>
                {historyExpanded && (
                  <div className="mt-2 max-h-36 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] border-t border-black/[0.06] dark:border-white/[0.056] pt-1.5">
                    {recentConns.length === 0 ? (
                      <p className="py-1 text-[var(--md-on-surface-variant)]">Belum ada transisi koneksi tercatat.</p>
                    ) : (
                      recentConns.slice(0, 10).map((evt) => (
                        <div key={evt.id} className="flex items-center justify-between gap-2 py-1">
                          <div className="min-w-0 truncate">
                            <span className="font-mono text-[11px] text-[var(--md-primary)]">{evt.state}</span>{' '}
                            <span className="text-[var(--md-on-surface-variant)]">{evt.reason}</span>
                          </div>
                          <span className="shrink-0 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                            {formatIndonesianTimeOnly(evt.timestampMs)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {bot.info.lastError && (
                <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-1.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                  {bot.info.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy || isSelected}
                  onClick={() => void onSelectActiveBot(bot.id)}
                  className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-45"
                >
                  {isSelected ? 'Sedang Dikontrol' : 'Pilih Bot Ini'}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    await onSelectActiveBot(bot.id);
                    onNavigatePairing();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                >
                  <QrCode className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  <span>Pairing QR/Kode</span>
                </button>

                <button
                  type="button"
                  disabled={isStartBotButtonDisabled(bot.info, isBusy || !bot.enabled)}
                  onClick={() => void handleBotLifecycle(bot, 'start')}
                  className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-primary)] disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  <span>Start</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !isRunning}
                  onClick={() => void handleBotLifecycle(bot, 'stop')}
                  className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185] disabled:opacity-40"
                >
                  <Square className="h-3 w-3" />
                  <span>Stop</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !bot.enabled}
                  onClick={() => void handleBotLifecycle(bot, 'reconnect')}
                  className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] disabled:opacity-40"
                >
                  <RotateCw className="h-3 w-3 text-[var(--md-primary)]" />
                  <span>Reconnect</span>
                </button>

                {intelAcc?.crashLoopLocked && (
                  <button
                    type="button"
                    disabled={isBusy || !bot.enabled}
                    onClick={() => void handleBotLifecycle(bot, 'override_reconnect')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/15 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-40"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Reset Isolasi & Reconnect</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmResetSessionBot(bot)}
                  className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 text-xs text-[#92400E] dark:text-[#FBBF24]"
                >
                  Logout / Reset Sesi
                </button>

                {!bot.isDefault && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmRemoveBot(bot)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Bot</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Global Default Config Editor (Admin Only) */}
      {userRole === 'ADMIN' && globalDraft && (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Konfigurasi Default Global (Template Bot Baru)
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              Pengaturan per-bot tetap bisa override di tab Fitur & Perintah
            </span>
          </div>

          <form onSubmit={(e) => void handleSaveGlobalConfig(e)} className="space-y-4 text-xs">
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {(
                [
                  ['autoReadStatus', 'Auto Read Story'],
                  ['autoLikeStatus', 'Auto Like Story'],
                  ['downloadMediaStatus', 'Download Media Story'],
                  ['sensorNomor', 'Sensor Nomor'],
                  ['antiTelpon', 'Anti-Telpon'],
                  ['autoKickStory', 'Auto Kick Tag Grup'],
                  ['viewOnce', 'View Once Extractor'],
                  ['antiDeleteMessage', 'Anti-Delete Pesan'],
                  ['antiEditMessage', 'Anti-Edit Pesan'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(globalDraft[field])}
                    onChange={(e) =>
                      setGlobalDraft((prev) => (prev ? { ...prev, [field]: e.target.checked } : prev))
                    }
                    className="accent-[var(--md-primary)]"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]">
                <span>Mode Akses</span>
                <select
                  value={globalDraft.accessMode ?? 'SELF'}
                  onChange={(e) =>
                    setGlobalDraft((prev) =>
                      prev ? { ...prev, accessMode: e.target.value as 'SELF' | 'PUBLIC' } : prev
                    )
                  }
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                >
                  <option value="SELF">SELF</option>
                  <option value="PUBLIC">PUBLIC</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 text-xs text-[#92400E] dark:text-[#FBBF24]">
                <input
                  type="checkbox"
                  checked={applyGlobalToExisting}
                  onChange={(e) => setApplyGlobalToExisting(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
                <span>Terapkan juga ke seluruh bot yang sudah terdaftar (overwrite setting fitur per-bot)</span>
              </label>

              <button
                type="submit"
                disabled={busyId === '__global__'}
                className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Simpan Global Config
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Confirmation Modals */}
      {confirmResetSessionBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F59E0B]/50 bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#92400E] dark:text-[#FBBF24]">
              <ShieldAlert className="h-5 w-5" />
              <h4 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Logout & Hapus Sesi "{confirmResetSessionBot.label}"?
              </h4>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Hanya folder sesi auth untuk bot <strong>{confirmResetSessionBot.id}</strong> yang akan dihapus. Nomor bot lainnya tidak akan terpengaruh.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetSessionBot(null)}
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteSessionConfirmed()}
                className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[var(--md-surface-dim)] hover:bg-[#FBBF24]"
              >
                Ya, Logout & Hapus Sesi
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmRemoveBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F43F5E]/50 bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#9F1239] dark:text-[#FB7185]">
              <Trash2 className="h-5 w-5" />
              <h4 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Hapus Permanen "{confirmRemoveBot.label}"?
              </h4>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Tindakan ini menghentikan socket WhatsApp dan menghapus seluruh workspace & sesi auth di <code className="font-mono text-[var(--md-primary)]">{confirmRemoveBot.workspaceDir}</code>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveBot(null)}
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleRemoveBotConfirmed()}
                className="rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[#FB7185] hover:text-[var(--md-surface-dim)]"
              >
                Ya, Hapus Bot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
