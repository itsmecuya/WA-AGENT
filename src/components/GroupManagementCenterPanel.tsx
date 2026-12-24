import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AntiToxicSensitivity,
  GroupFeatureSuiteConfig,
  GroupManagementCenterSnapshot,
  GroupModerationActionMode,
  ModerationIntelPolicy,
  ModerationRiskLevel,
  ModerationRiskSignal,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  CUYARA_FEATURE_REGISTRY,
  type FeatureCategoryId,
} from '../core/groupFeatureRegistry';
import { formatIndonesianDateTime } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  AuditRecoveryPanel,
  MultiAccountManagerPanel,
  ReliabilityCapabilityPanel,
  VisualWorkflowBuilderPanel,
  type ConfirmRequestPayload,
} from './GroupIntelligencePanels';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  History,
  Layers,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
  Workflow,
} from 'lucide-react';

interface GroupManagementCenterPanelProps {
  lang?: 'id' | 'en';
  compactSummaryOnly?: boolean;
  onOpenFullTab?: () => void;
}

type SuiteSubTab =
  | 'dashboard'
  | 'actions'
  | 'moderation'
  | 'workflows'
  | 'smart'
  | 'analytics'
  | 'audit'
  | 'multiaccount'
  | 'reliability';
type ScopeSelection = 'GLOBAL' | 'ACCOUNT' | string;
type GroupFilterMode = 'ALL' | 'BOT_ADMIN' | 'NOT_ADMIN' | 'CUSTOM_OVERRIDE';
type FeatureStatusFilter = 'ALL' | 'ACTIVE' | 'DISABLED' | 'NEEDS_ADMIN' | 'CONDITIONAL';

const ACTION_MODES: Array<{ value: GroupModerationActionMode; label: string }> = [
  { value: 'MONITOR_ONLY', label: 'Monitor Saja (Catat Audit)' },
  { value: 'WARN', label: 'Beri Peringatan (Warn)' },
  { value: 'DELETE', label: 'Hapus Pesan (Butuh Bot Admin)' },
  { value: 'DELETE_AND_WARN', label: 'Hapus & Warn (Butuh Bot Admin)' },
  { value: 'KICK_ON_MAX_WARN', label: 'Hapus, Warn & Kick Saat Maks' },
];

const DEFAULT_SUITE_DRAFT: GroupFeatureSuiteConfig = {
  featureOverrides: {},
  authorizedUsers: [],
  tagAllChunkSize: 25,
  tagAllDelayMs: 600,
  autoDeleteCommandDefault: true,
  rulesText: '',
  welcomeEnabled: true,
  goodbyeEnabled: false,
  tagNewMemberEnabled: false,
  welcomeTemplate: 'Selamat datang {user} di *{group}*! Saat ini ada {count} anggota.{rules}',
  goodbyeTemplate: 'Sampai jumpa {user} dari *{group}*.',
  antiLinkEnabled: false,
  antiLinkMode: 'DELETE_AND_WARN',
  antiLinkWhitelist: ['youtube.com', 'youtu.be', 'github.com'],
  antiLinkBlockedDomains: ['bit.ly', 'tinyurl.com'],
  antiSpamEnabled: false,
  antiSpamMaxMessages: 6,
  antiSpamWindowSec: 10,
  antiSpamRepeatMax: 3,
  antiSpamCmdRepeatMax: 4,
  antiSpamCooldownSec: 20,
  antiSpamMode: 'WARN',
  antiToxicEnabled: false,
  antiToxicSensitivity: 'MEDIUM',
  antiToxicBlockedWords: ['anjing', 'babi', 'bangsat', 'kontol', 'memek', 'tolol', 'goblok'],
  antiToxicWhitelist: ['anjir', 'babi panggang'],
  antiToxicMode: 'DELETE_AND_WARN',
  warningEnabled: true,
  warningMaxCount: 3,
  warningExpiryHours: 24,
  warningAutoKick: true,
  antiFloodMentionEnabled: false,
  antiFloodMentionMax: 5,
  antiFloodMentionMode: 'DELETE_AND_WARN',
  exemptGroupAdmins: true,
  antiDeleteEnabledInGroup: false,
  previousAnnounceState: null,
  autoReadChatEnabled: false,
  autoTypingEnabled: false,
  autoRecordingEnabled: false,
  autoReplyGroupEnabled: false,
  autoReactEnabled: false,
  chatBackupConsent: false,
  chatBackupMaxMessagesPerGroup: 150,
  moderationIntelPolicy: 'WARN',
  moderationSimulationMode: false,
  moderationMemberWhitelist: [],
  moderationDuplicateWindowSec: 8,
  moderationRiskWeights: {
    antiLink: 40,
    antiSpam: 30,
    antiToxic: 35,
    antiFloodMention: 30,
  },
  moderationThresholdWarn: 25,
  moderationThresholdDelete: 50,
  moderationThresholdEscalate: 80,
};

function splitCsvInput(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function downloadBlobFile(fileName: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const GroupManagementCenterPanel: React.FC<GroupManagementCenterPanelProps> = ({
  lang = 'id',
  compactSummaryOnly = false,
  onOpenFullTab,
}) => {
  const [snapshot, setSnapshot] = useState<GroupManagementCenterSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [subTab, setSubTab] = useState<SuiteSubTab>('dashboard');
  const [selectedScope, setSelectedScope] = useState<ScopeSelection>('ACCOUNT');
  const [draft, setDraft] = useState<GroupFeatureSuiteConfig>(DEFAULT_SUITE_DRAFT);

  // Dashboard freshness, polling, search & filters (Improvement A)
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [groupSearch, setGroupSearch] = useState('');
  const [groupFilterMode, setGroupFilterMode] = useState<GroupFilterMode>('ALL');
  const [featureStatusFilter, setFeatureStatusFilter] = useState<FeatureStatusFilter>('ALL');

  // Batch 1 quick action states
  const [actionNote, setActionNote] = useState('');
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupDescInput, setGroupDescInput] = useState('');
  const [memberTargetInput, setMemberTargetInput] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('Setuju\nTidak Setuju');
  const [pollMultiSelect, setPollMultiSelect] = useState(false);
  const [actionOutput, setActionOutput] = useState<string | null>(null);

  // Batch 2 & Smart Moderation Intelligence states
  const [warnTargetInput, setWarnTargetInput] = useState('');
  const [warnReasonInput, setWarnReasonInput] = useState('');
  const [whitelistInput, setWhitelistInput] = useState('');
  const [blockedDomainInput, setBlockedDomainInput] = useState('');
  const [toxicWordsInput, setToxicWordsInput] = useState('');
  const [toxicWhitelistInput, setToxicWhitelistInput] = useState('');
  const [memberWhitelistInput, setMemberWhitelistInput] = useState('');
  const [modDryText, setModDryText] = useState('Cek promo klik https://bit.ly/demo-test');
  const [modDrySenderAdmin, setModDrySenderAdmin] = useState(false);
  const [modDryBotAdmin, setModDryBotAdmin] = useState(true);
  const [modDryResult, setModDryResult] = useState<{
    exemptedAdmin: boolean;
    whitelistedMember?: boolean;
    duplicateSuppressed?: boolean;
    simulated?: boolean;
    violated: boolean;
    featureId: string | null;
    policy?: ModerationIntelPolicy;
    riskScore?: number;
    riskLevel?: ModerationRiskLevel;
    signals?: ModerationRiskSignal[];
    reasons: string[];
    shouldDeleteMessage: boolean;
    shouldNotifyWarning: boolean;
    shouldKick: boolean;
    explanation?: string;
    actionBlockedReason?: string | null;
  } | null>(null);

  // Batch 3 AutoReply & AutoReact form states
  const [arName, setArName] = useState('');
  const [arKeywords, setArKeywords] = useState('');
  const [arMatchMode, setArMatchMode] = useState<'contains' | 'exact' | 'startsWith'>('contains');
  const [arReplyText, setArReplyText] = useState('');
  const [arCooldown, setArCooldown] = useState(30);

  const [reactKeywords, setReactKeywords] = useState('');
  const [reactEmoji, setReactEmoji] = useState('🔥');
  const [reactCooldown, setReactCooldown] = useState(15);

  // Batch 4 Backup & Registry states
  const [chatBackupConsent, setChatBackupConsent] = useState(false);
  const [chatBackupFormat, setChatBackupFormat] = useState<'json' | 'txt'>('json');
  const [chatBackupPassphrase, setChatBackupPassphrase] = useState('');
  const [registrySearch, setRegistrySearch] = useState('');
  const [registryCategory, setRegistryCategory] = useState<'ALL' | FeatureCategoryId>('ALL');

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<ConfirmRequestPayload | null>(null);

  const selectedGroupEntry = useMemo(
    () =>
      snapshot?.groups.find(
        (g) => g.groupJid === selectedScope || g.groupId === selectedScope
      ) ?? null,
    [snapshot, selectedScope]
  );

  const activeGroupJid = selectedGroupEntry?.groupJid ?? snapshot?.groups[0]?.groupJid ?? '';

  const syncDraftFromSnapshot = useCallback(
    (snap: GroupManagementCenterSnapshot, scope: ScopeSelection) => {
      let base: GroupFeatureSuiteConfig = {
        ...DEFAULT_SUITE_DRAFT,
        ...snap.globalConfig,
      };
      if (scope === 'ACCOUNT') {
        base = { ...base, ...snap.accountConfig };
      } else if (scope !== 'GLOBAL') {
        const grp = snap.groups.find((g) => g.groupJid === scope || g.groupId === scope);
        if (grp) {
          base = { ...DEFAULT_SUITE_DRAFT, ...grp.effectiveConfig };
        }
      }
      setDraft(base);
      setWhitelistInput((base.antiLinkWhitelist ?? []).join(', '));
      setBlockedDomainInput((base.antiLinkBlockedDomains ?? []).join(', '));
      setToxicWordsInput((base.antiToxicBlockedWords ?? []).join(', '));
      setToxicWhitelistInput((base.antiToxicWhitelist ?? []).join(', '));
      setMemberWhitelistInput((base.moderationMemberWhitelist ?? []).join(', '));
    },
    []
  );

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const snap = await controlApiClient.getGroupAutomationSnapshot();
      setSnapshot(snap);
      syncDraftFromSnapshot(snap, selectedScope);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat snapshot Pusat Manajemen Grup.';
      setLoadError(msg);
      setFeedback({ tone: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [selectedScope, syncDraftFromSnapshot]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  // Respect page visibility & keep safe 30s optional polling interval
  useEffect(() => {
    if (!autoRefresh || compactSummaryOnly) return;
    let timer: number | null = null;
    const schedule = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      timer = window.setInterval(() => {
        void loadSnapshot();
      }, 30_000);
    };
    schedule();
    const onVis = () => schedule();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis);
    }
    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis);
      }
    };
  }, [autoRefresh, compactSummaryOnly, loadSnapshot]);

  const applyNewSnapshot = (snap: GroupManagementCenterSnapshot, msg?: string) => {
    setSnapshot(snap);
    syncDraftFromSnapshot(snap, selectedScope);
    if (msg) setFeedback({ tone: 'ok', text: msg });
  };

  const handleSaveConfigPatch = async (patch: Partial<GroupFeatureSuiteConfig>, label: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const scopeType: 'GLOBAL' | 'ACCOUNT' | 'GROUP' =
        selectedScope === 'GLOBAL' ? 'GLOBAL' : selectedScope === 'ACCOUNT' ? 'ACCOUNT' : 'GROUP';
      const snap = await controlApiClient.updateGroupAutomationConfig({
        scope: scopeType,
        groupJid: scopeType === 'GROUP' ? selectedScope : undefined,
        patch,
      });
      applyNewSnapshot(snap, `${label} berhasil disimpan.`);
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFeature = async (featureId: string, enabled: boolean) => {
    setBusy(true);
    setFeedback(null);
    try {
      const scopeType: 'GLOBAL' | 'ACCOUNT' | 'GROUP' =
        selectedScope === 'GLOBAL' ? 'GLOBAL' : selectedScope === 'ACCOUNT' ? 'ACCOUNT' : 'GROUP';
      const snap = await controlApiClient.toggleGroupAutomationFeature({
        featureId,
        enabled,
        scope: scopeType,
        groupJid: scopeType === 'GROUP' ? selectedScope : undefined,
      });
      applyNewSnapshot(snap, `Fitur ${featureId} diatur ke ${enabled ? 'AKTIF' : 'NONAKTIF'}.`);
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah status fitur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const runGroupAction = async (payload: {
    action: string;
    groupJid: string;
    text?: string;
    targetJids?: string[];
    pollQuestion?: string;
    pollOptions?: string[];
    multiSelect?: boolean;
  }) => {
    if (!payload.groupJid) {
      setFeedback({ tone: 'err', text: 'Pilih grup WhatsApp terlebih dahulu.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await controlApiClient.executeGroupDashboardAction(payload);
      setActionOutput(res.detail);
      applyNewSnapshot(res.snapshot, `Aksi ${res.action} selesai.`);
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengeksekusi aksi grup.',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredGroups = useMemo(() => {
    if (!snapshot) return [];
    const q = groupSearch.trim().toLowerCase();
    return snapshot.groups.filter((g) => {
      if (groupFilterMode === 'BOT_ADMIN' && !g.botIsAdmin) return false;
      if (groupFilterMode === 'NOT_ADMIN' && g.botIsAdmin) return false;
      if (groupFilterMode === 'CUSTOM_OVERRIDE' && !g.hasCustomOverride) return false;
      if (!q) return true;
      return g.subject.toLowerCase().includes(q) || g.groupJid.toLowerCase().includes(q);
    });
  }, [snapshot, groupSearch, groupFilterMode]);

  const filteredRegistry = useMemo(() => {
    const q = registrySearch.trim().toLowerCase();
    return CUYARA_FEATURE_REGISTRY.filter((f) => {
      if (registryCategory !== 'ALL' && f.category !== registryCategory) return false;
      const ov = draft.featureOverrides?.[f.id];
      const enabled = typeof ov?.enabled === 'boolean' ? ov.enabled : f.defaultEnabled;
      if (featureStatusFilter === 'ACTIVE' && !enabled) return false;
      if (featureStatusFilter === 'DISABLED' && enabled) return false;
      if (featureStatusFilter === 'NEEDS_ADMIN' && !f.requiresBotAdmin) return false;
      if (featureStatusFilter === 'CONDITIONAL' && f.runtimeCapability !== 'CONDITIONAL') return false;
      if (!q) return true;
      return (
        f.nameId.toLowerCase().includes(q) ||
        f.nameEn.toLowerCase().includes(q) ||
        f.descriptionId.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.commands.some((c) => c.includes(q))
      );
    });
  }, [registryCategory, registrySearch, featureStatusFilter, draft.featureOverrides]);

  const dashboardMetrics = useMemo(() => {
    const groups = snapshot?.groups ?? [];
    const totalMembersObserved = groups.reduce((acc, g) => acc + (g.size || 0), 0);
    const totalCommands = groups.reduce((acc, g) => acc + g.stats.commandsExecuted, 0);
    const totalJoins = groups.reduce((acc, g) => acc + g.stats.joinsCount, 0);
    const totalMod = groups.reduce((acc, g) => acc + g.stats.moderationTriggers, 0);
    const activeAutoReplies = (snapshot?.autoReplyRules ?? []).filter((r) => r.enabled).length;
    const activeAutoReacts = (snapshot?.autoReactRules ?? []).filter((r) => r.enabled).length;
    const activeFeatures = CUYARA_FEATURE_REGISTRY.filter((f) => {
      const ov = draft.featureOverrides?.[f.id];
      return typeof ov?.enabled === 'boolean' ? ov.enabled : f.defaultEnabled;
    }).length;
    const activeWorkflows = (snapshot?.workflows ?? []).filter((w) => w.enabled).length;
    const isStale = Boolean(
      snapshot?.dataFreshness &&
        Date.now() - snapshot.dataFreshness.capturedAtMs > snapshot.dataFreshness.staleAfterSec * 1000
    );
    return {
      totalGroups: groups.length,
      totalMembersObserved,
      totalCommands,
      totalJoins,
      activeAutoReplies,
      activeAutoReacts,
      totalMod,
      activeFeatures,
      activeWorkflows,
      isStale,
    };
  }, [snapshot, draft.featureOverrides]);

  if (compactSummaryOnly) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)] flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              {lang === 'id'
                ? `Pusat Manajemen Grup & Otomasi (${CUYARA_FEATURE_REGISTRY.length} Fitur)`
                : `Group Management & Automation Center (${CUYARA_FEATURE_REGISTRY.length} Features)`}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
              {snapshot
                ? `${snapshot.groups.length} grup · ${snapshot.warnings.length} warn · ${dashboardMetrics.activeWorkflows} workflow aktif · ${dashboardMetrics.activeFeatures}/${CUYARA_FEATURE_REGISTRY.length} fitur aktif.`
                : 'Dasbor grup, Smart Moderation, Visual Workflow Builder, Audit & Rollback, Multi-Akun & Keandalan.'}
            </p>
          </div>
          {onOpenFullTab && (
            <button
              type="button"
              onClick={onOpenFullTab}
              className="rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer"
            >
              {lang === 'id' ? 'Buka Tab Grup & Intelligence' : 'Open Groups & Intelligence'}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-5">
      {/* Header + Scope Switcher */}
      <div className="flex flex-col gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)] flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--md-primary)]" aria-hidden="true" />
            {lang === 'id'
              ? 'Pusat Manajemen Grup & Otomasi Lengkap'
              : 'Group Management & Automation Center'}
          </h2>
          <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
            {lang === 'id'
              ? 'Prioritas konfigurasi: Safe Defaults < Global < Akun Bot < Override Per-Grup < Pengaturan Per-Fitur. Sinkron langsung dengan perintah WhatsApp.'
              : 'Resolution hierarchy: Safe Defaults < Global < Bot Account < Per-Group Override < Per-Feature Settings.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Scope Konfigurasi Grup"
            value={selectedScope}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedScope(next);
              if (snapshot) syncDraftFromSnapshot(snapshot, next);
            }}
            className="min-h-[36px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs text-[var(--md-on-surface)] max-w-[260px]"
          >
            <option value="ACCOUNT">Akun Bot ({snapshot?.botLabel || 'Aktif'})</option>
            <option value="GLOBAL">Global (Semua Akun)</option>
            {snapshot?.groups.map((g) => (
              <option key={g.groupJid} value={g.groupJid}>
                Grup: {g.subject} ({g.size} anggota){g.hasCustomOverride ? ' ★' : ''}
              </option>
            ))}
          </select>

          {selectedGroupEntry?.hasCustomOverride && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmState({
                  title: 'Reset Override Grup?',
                  description: `Pengaturan khusus untuk "${selectedGroupEntry.subject}" akan dihapus dan kembali mewarisi konfigurasi Akun/Global.`,
                  confirmLabel: 'Ya, Reset Grup',
                  onRun: async () => {
                    const snap = await controlApiClient.resetGroupAutomationOverride(
                      selectedGroupEntry.groupJid
                    );
                    applyNewSnapshot(snap, 'Override grup berhasil direset.');
                  },
                })
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FBBF24]/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Override
            </button>
          )}

          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadSnapshot()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Muat Ulang
          </button>
          <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] text-[var(--md-on-surface-variant)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-[var(--md-primary)]"
            />
            Auto 30d
          </label>
        </div>
      </div>

      {/* Freshness & Data Source Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 text-[var(--md-on-surface-variant)]">
          <Clock className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
          <span>
            Terakhir diperbarui:{' '}
            <span className="font-mono text-[var(--md-on-surface)]">
              {snapshot ? formatIndonesianDateTime(snapshot.updatedAtMs) : 'Memuat...'}
            </span>
          </span>
          {snapshot?.dataFreshness && (
            <span className="font-mono text-[11px]">
              · Sumber:{' '}
              <span
                className={
                  snapshot.dataFreshness.snapshotSource === 'LIVE_SOCKET_AND_LOCAL'
                    ? 'text-[var(--md-primary)]'
                    : 'text-[#92400E] dark:text-[#FBBF24]'
                }
              >
                {snapshot.dataFreshness.snapshotSource === 'LIVE_SOCKET_AND_LOCAL'
                  ? 'Live Socket + Cache Lokal'
                  : 'Cache Lokal (Socket Offline)'}
              </span>
            </span>
          )}
          {dashboardMetrics.isStale && (
            <span className="rounded border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
              STALE (&gt;45d) — Klik Muat Ulang
            </span>
          )}
        </div>
        <span className="text-[11px] text-[var(--md-on-surface-variant)]">
          Statistik dihitung murni dari event runtime nyata
        </span>
      </div>

      {loadError && !snapshot && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-xs text-[#9F1239] dark:text-[#FB7185]">
          <span>Gagal memuat Pusat Manajemen Grup: {loadError}</span>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            className="rounded border border-[#FB7185]/50 px-2.5 py-1 text-[11px] font-semibold hover:bg-[#FB7185]/20 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Selected Group Status Badges */}
      {selectedGroupEntry ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[var(--md-on-surface)]">{selectedGroupEntry.subject}</span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
              selectedGroupEntry.botIsAdmin
                ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                : 'border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
            }`}
          >
            {selectedGroupEntry.botIsAdmin ? 'Bot Admin' : 'Bot Bukan Admin (Hapus/Kick/Promote Nonaktif)'}
          </span>
          {selectedGroupEntry.isAnnounceLocked !== null && (
            <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
              {selectedGroupEntry.isAnnounceLocked ? '🔒 Terkunci (Admin saja)' : '🔓 Terbuka'}
            </span>
          )}
          <span className="text-[var(--md-on-surface-variant)] tabular-nums">
            · {selectedGroupEntry.size} anggota · {selectedGroupEntry.warningsCount} warn aktif
          </span>
        </div>
      ) : (
        <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]">
          {snapshot && snapshot.groups.length === 0
            ? 'Belum ada grup WhatsApp terdeteksi (bot belum terhubung atau belum tergabung ke grup). Anda tetap dapat mengatur konfigurasi Global / Akun Bot, membangun Workflow Visual, dan meninjau kapabilitas.'
            : `Mengedit profil ${selectedScope === 'GLOBAL' ? 'Global Semua Akun' : `Akun Bot (${snapshot?.botLabel || 'default'})`}. Pilih grup di dropdown atas atau di kartu Dasbor Grup untuk override per-grup.`}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.tone === 'ok'
              ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
              : 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'dashboard', label: 'Dasbor Grup', icon: LayoutDashboard },
            { id: 'actions', label: 'Aksi & Welcome', icon: Users },
            { id: 'moderation', label: 'Smart Moderasi', icon: ShieldAlert },
            { id: 'workflows', label: 'Visual Builder', icon: Workflow },
            { id: 'smart', label: 'AutoReply & React', icon: Sparkles },
            { id: 'audit', label: 'Audit & Rollback', icon: History },
            { id: 'multiaccount', label: 'Multi-Akun', icon: Layers },
            { id: 'reliability', label: 'Keandalan & Izin', icon: ShieldCheck },
            { id: 'analytics', label: 'Analitik & Backup', icon: BarChart3 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                  : 'border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 0: ADVANCED GROUP DASHBOARD (IMPROVEMENT A) */}
      {subTab === 'dashboard' && (
        <div className="space-y-4 text-xs">
          {/* KPI Summary Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Grup &amp; Anggota Terdeteksi</p>
              <p className="text-lg font-bold text-[var(--md-on-surface)]">
                {dashboardMetrics.totalGroups} grup
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                {snapshot?.dataFreshness?.groupsMetadataLive
                  ? `${dashboardMetrics.totalMembersObserved} total anggota teramati`
                  : 'Metadata anggota menunggu koneksi'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Status 34 Fitur Registry</p>
              <p className="text-lg font-bold text-[var(--md-primary)]">
                {dashboardMetrics.activeFeatures} / {CUYARA_FEATURE_REGISTRY.length} Aktif
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                {dashboardMetrics.activeWorkflows} workflow visual aktif
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Aktivitas &amp; Otomasi Grup</p>
              <p className="text-lg font-bold text-[var(--md-on-surface)]">
                {dashboardMetrics.totalCommands + dashboardMetrics.totalJoins} event
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Cmd {dashboardMetrics.totalCommands} · Join {dashboardMetrics.totalJoins} · Reply {dashboardMetrics.activeAutoReplies} · React {dashboardMetrics.activeAutoReacts}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Moderasi &amp; Peringatan</p>
              <p className="text-lg font-bold text-[#92400E] dark:text-[#FBBF24]">
                {snapshot?.warnings.length ?? 0} warn · {dashboardMetrics.totalMod} moderasi
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Policy: {draft.moderationIntelPolicy ?? 'WARN'}
                {draft.moderationSimulationMode ? ' (SIMULASI)' : ''}
              </p>
            </div>
          </div>

          {/* Group Explorer + Search & Filter */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--md-on-surface)]">Daftar Grup Terpantau</h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Klik kartu grup untuk melihat konfigurasi efektif dan mengelola aturan khusus grup tersebut.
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
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder="Cari nama atau JID grup..."
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1 text-[var(--md-on-surface)]"
                  />
                </div>
                <select
                  value={groupFilterMode}
                  onChange={(e) => setGroupFilterMode(e.target.value as GroupFilterMode)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]"
                >
                  <option value="ALL">Semua Grup ({snapshot?.groups.length ?? 0})</option>
                  <option value="BOT_ADMIN">Bot Sebagai Admin</option>
                  <option value="NOT_ADMIN">Bot Bukan Admin</option>
                  <option value="CUSTOM_OVERRIDE">Punya Override Khusus</option>
                </select>
              </div>
            </div>

            {loading && !snapshot ? (
              <p className="py-4 text-center text-[var(--md-on-surface-variant)]">Memuat daftar grup dan statistik...</p>
            ) : filteredGroups.length === 0 ? (
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 text-center text-[var(--md-on-surface-variant)]">
                {snapshot?.groups.length
                  ? 'Tidak ada grup yang cocok dengan filter pencarian saat ini.'
                  : 'Belum ada grup WhatsApp terhubung pada sesi bot ini.'}
              </div>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2 max-h-72 overflow-y-auto pr-1">
                {filteredGroups.map((g) => {
                  const isSel = selectedScope === g.groupJid;
                  return (
                    <button
                      key={g.groupJid}
                      type="button"
                      onClick={() => {
                        setSelectedScope(g.groupJid);
                        if (snapshot) syncDraftFromSnapshot(snapshot, g.groupJid);
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                        isSel
                          ? 'border-[var(--md-primary)] bg-[var(--md-surface-container)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/70 hover:border-[var(--md-primary)]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-[var(--md-on-surface)] truncate">{g.subject}</p>
                        <span
                          className={`shrink-0 font-mono text-[11px] font-semibold ${
                            g.botIsAdmin ? 'text-[var(--md-primary)]' : 'text-[#92400E] dark:text-[#FBBF24]'
                          }`}
                        >
                          {g.botIsAdmin ? 'ADMIN' : 'MEMBER'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {g.size} anggota · Pesan: {g.stats.messagesTotal} · Mod: {g.stats.moderationTriggers} · Warn:{' '}
                        {g.warningsCount}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        Command: {g.stats.commandsExecuted} · Join: +{g.stats.joinsCount} / -{g.stats.leavesCount}
                        {g.hasCustomOverride ? ' · ★ Override Aktif' : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 34-Feature Status Quick Matrix right inside Advanced Dashboard */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
                  Status 34 Fitur Registry ({filteredRegistry.length})
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Menampilkan status aktif/nonaktif efektif &amp; prasyarat izin Bot Admin per fitur.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={registrySearch}
                  onChange={(e) => setRegistrySearch(e.target.value)}
                  placeholder="Cari fitur atau #perintah..."
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]"
                />
                <select
                  value={featureStatusFilter}
                  onChange={(e) => setFeatureStatusFilter(e.target.value as FeatureStatusFilter)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]"
                >
                  <option value="ALL">Semua Status ({CUYARA_FEATURE_REGISTRY.length})</option>
                  <option value="ACTIVE">Hanya Aktif</option>
                  <option value="DISABLED">Hanya Nonaktif</option>
                  <option value="NEEDS_ADMIN">Butuh Bot Admin</option>
                  <option value="CONDITIONAL">Conditional / Terbatas</option>
                </select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto pr-1">
              {filteredRegistry.map((f) => {
                const ov = draft.featureOverrides?.[f.id];
                const enabled = typeof ov?.enabled === 'boolean' ? ov.enabled : f.defaultEnabled;
                const needsAdminNow =
                  f.requiresBotAdmin && selectedGroupEntry && !selectedGroupEntry.botIsAdmin;
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--md-on-surface)] truncate">
                        {lang === 'id' ? f.nameId : f.nameEn}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] truncate">
                        {needsAdminNow ? 'Butuh Admin Grup' : f.runtimeCapability} · {f.commands[0] ? `#${f.commands[0]}` : f.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleFeature(f.id, !enabled)}
                      className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        enabled
                          ? needsAdminNow
                            ? 'border-[#FBBF24]/50 text-[#92400E] dark:text-[#FBBF24]'
                            : 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      {enabled ? (needsAdminNow ? 'IZIN' : 'ON') : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 1: GROUP ACTIONS & ONBOARDING */}
      {subTab === 'actions' && (
        <div className="space-y-5">
          {/* Quick Group Actions */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--md-on-surface)]">Eksekusi Aksi Grup Langsung</h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Target grup aktif: {selectedGroupEntry?.subject || (activeGroupJid || 'Belum ada grup dipilih')}
                </p>
              </div>
              {!activeGroupJid && (
                <span className="rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-2 py-0.5 text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                  Hubungkan WhatsApp & pilih grup untuk menjalankan aksi langsung
                </span>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Pesan Pengumuman / Catatan Tag</label>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Contoh: Rapat dimulai pukul 19.00 WIB"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() => void runGroupAction({ action: 'TAGALL', groupJid: activeGroupJid, text: actionNote })}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer"
                  >
                    TagAll
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() => void runGroupAction({ action: 'HIDETAG', groupJid: activeGroupJid, text: actionNote })}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer"
                  >
                    HideTag
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() => void runGroupAction({ action: 'TAGADMIN', groupJid: activeGroupJid, text: actionNote })}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer"
                  >
                    TagAdmin
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() => void runGroupAction({ action: 'GROUPINFO', groupJid: activeGroupJid })}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer"
                  >
                    GroupInfo
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() => void runGroupAction({ action: 'UNLOCK', groupJid: activeGroupJid })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-45 cursor-pointer"
                  >
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                    Buka Grup
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() =>
                      setConfirmState({
                        title: 'Kunci Grup (Mode Admin)?',
                        description: 'Anggota biasa tidak akan dapat mengirim pesan di grup ini sampai dibuka kembali.',
                        confirmLabel: 'Ya, Kunci Grup',
                        onRun: () => runGroupAction({ action: 'LOCK', groupJid: activeGroupJid }),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-2.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] disabled:opacity-45 cursor-pointer"
                  >
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Tutup Grup
                  </button>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid}
                    onClick={() =>
                      setConfirmState({
                        title: 'Reset Link Undangan Grup?',
                        description: 'Link undangan grup lama akan hangus dan digantikan link baru oleh WhatsApp.',
                        confirmLabel: 'Ya, Reset Link',
                        onRun: () => runGroupAction({ action: 'RESETLINK', groupJid: activeGroupJid }),
                      })
                    }
                    className="rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer"
                  >
                    Reset Link
                  </button>
                </div>
              </div>

              {/* Poll Builder */}
              <div className="space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3">
                <p className="text-xs font-semibold text-[var(--md-on-surface)]">Buat Native Poll WhatsApp (#poll)</p>
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Pertanyaan polling..."
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                />
                <textarea
                  rows={2}
                  value={pollOptionsText}
                  onChange={(e) => setPollOptionsText(e.target.value)}
                  placeholder="Opsi per baris (minimal 2, maks 12)"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    <input
                      type="checkbox"
                      checked={pollMultiSelect}
                      onChange={(e) => setPollMultiSelect(e.target.checked)}
                      className="accent-[var(--md-primary)]"
                    />
                    Boleh pilih lebih dari 1 opsi
                  </label>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid || !pollQuestion.trim()}
                    onClick={() =>
                      void runGroupAction({
                        action: 'POLL',
                        groupJid: activeGroupJid,
                        pollQuestion: pollQuestion.trim(),
                        pollOptions: pollOptionsText.split('\n').map((s) => s.trim()).filter(Boolean),
                        multiSelect: pollMultiSelect,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="h-3 w-3" aria-hidden="true" />
                    Kirim Poll
                  </button>
                </div>
              </div>
            </div>

            {/* Name, Desc, Promote/Demote */}
            <div className="grid gap-3 md:grid-cols-3 pt-1">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={groupNameInput}
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  placeholder="Nama grup baru (#setname)"
                  className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                />
                <button
                  type="button"
                  disabled={busy || !activeGroupJid || !groupNameInput.trim()}
                  onClick={() =>
                    void runGroupAction({ action: 'SETNAME', groupJid: activeGroupJid, text: groupNameInput })
                  }
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] disabled:opacity-45 cursor-pointer"
                >
                  SetNama
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={groupDescInput}
                  onChange={(e) => setGroupDescInput(e.target.value)}
                  placeholder="Deskripsi grup baru (#setdesc)"
                  className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                />
                <button
                  type="button"
                  disabled={busy || !activeGroupJid}
                  onClick={() =>
                    void runGroupAction({ action: 'SETDESC', groupJid: activeGroupJid, text: groupDescInput })
                  }
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] disabled:opacity-45 cursor-pointer"
                >
                  SetDesc
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={memberTargetInput}
                  onChange={(e) => setMemberTargetInput(e.target.value)}
                  placeholder="Nomor/JID target (628xxx)"
                  className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                />
                <button
                  type="button"
                  disabled={busy || !activeGroupJid || !memberTargetInput.trim()}
                  onClick={() =>
                    void runGroupAction({
                      action: 'PROMOTE',
                      groupJid: activeGroupJid,
                      targetJids: splitCsvInput(memberTargetInput),
                    })
                  }
                  className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45 cursor-pointer"
                >
                  Promote
                </button>
                <button
                  type="button"
                  disabled={busy || !activeGroupJid || !memberTargetInput.trim()}
                  onClick={() =>
                    setConfirmState({
                      title: 'Demote Admin Grup?',
                      description: `Target "${memberTargetInput}" akan diturunkan dari status admin grup.`,
                      confirmLabel: 'Ya, Demote',
                      onRun: () =>
                        runGroupAction({
                          action: 'DEMOTE',
                          groupJid: activeGroupJid,
                          targetJids: splitCsvInput(memberTargetInput),
                        }),
                    })
                  }
                  className="rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-2 py-1.5 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer"
                >
                  Demote
                </button>
              </div>
            </div>

            {actionOutput && (
              <pre className="whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 font-mono text-[11px] text-[var(--md-on-surface)]">
                {actionOutput}
              </pre>
            )}
          </div>

          {/* Onboarding, Rules & AutoDelete Command */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4">
            <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
              Welcome, TagNewMember, Aturan Grup (#rules) &amp; Auto-Hapus Command
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                <span>Welcome Member Baru</span>
                <input
                  type="checkbox"
                  checked={draft.welcomeEnabled}
                  onChange={(e) => setDraft((p) => ({ ...p, welcomeEnabled: e.target.checked }))}
                  className="accent-[var(--md-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                <span>TagNewMember + Aturan (#tagnewmember)</span>
                <input
                  type="checkbox"
                  checked={draft.tagNewMemberEnabled}
                  onChange={(e) => setDraft((p) => ({ ...p, tagNewMemberEnabled: e.target.checked }))}
                  className="accent-[var(--md-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                <span>Goodbye Member Keluar</span>
                <input
                  type="checkbox"
                  checked={draft.goodbyeEnabled}
                  onChange={(e) => setDraft((p) => ({ ...p, goodbyeEnabled: e.target.checked }))}
                  className="accent-[var(--md-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                <span>Auto-Hapus Command Sukses (#autodelcmd)</span>
                <input
                  type="checkbox"
                  checked={draft.autoDeleteCommandDefault}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, autoDeleteCommandDefault: e.target.checked }))
                  }
                  className="accent-[var(--md-primary)]"
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-2 text-xs">
              <div>
                <label className="mb-1 block text-[var(--md-on-surface-variant)]">Aturan Grup (#rules)</label>
                <textarea
                  rows={3}
                  value={draft.rulesText}
                  onChange={(e) => setDraft((p) => ({ ...p, rulesText: e.target.value }))}
                  placeholder="1. Dilarang spam & kirim link tanpa izin..."
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--md-on-surface-variant)]">
                  Template Welcome &amp; TagNewMember ({'{user}'}, {'{group}'}, {'{count}'}, {'{rules}'})
                </label>
                <textarea
                  rows={2}
                  value={draft.welcomeTemplate}
                  onChange={(e) => setDraft((p) => ({ ...p, welcomeTemplate: e.target.value }))}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--md-on-surface-variant)]">Template Goodbye</label>
                <input
                  type="text"
                  value={draft.goodbyeTemplate}
                  onChange={(e) => setDraft((p) => ({ ...p, goodbyeTemplate: e.target.value }))}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleSaveConfigPatch(
                  {
                    welcomeEnabled: draft.welcomeEnabled,
                    tagNewMemberEnabled: draft.tagNewMemberEnabled,
                    goodbyeEnabled: draft.goodbyeEnabled,
                    autoDeleteCommandDefault: draft.autoDeleteCommandDefault,
                    rulesText: draft.rulesText,
                    welcomeTemplate: draft.welcomeTemplate,
                    goodbyeTemplate: draft.goodbyeTemplate,
                  },
                  'Pengaturan Onboarding & Aturan Grup'
                )
              }
              className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
            >
              Simpan Pengaturan Grup
            </button>
          </div>
        </div>
      )}

      {/* SUBTAB 2: MODERATION & WARNINGS */}
      {subTab === 'moderation' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
                Moderasi Grup Terpadu (AntiLink, AntiSpam, AntiToxic Aturan, AntiFloodMention &amp; AntiDelete)
              </h3>
              <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                Filter kata berbasis aturan lokal + whitelist (tanpa klaim AI)
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2 text-xs">
              {/* AntiLink */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
                <label className="flex items-center justify-between font-semibold text-[var(--md-on-surface)]">
                  <span>AntiLink (Whitelist Domain)</span>
                  <input
                    type="checkbox"
                    checked={draft.antiLinkEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, antiLinkEnabled: e.target.checked }))}
                    className="accent-[var(--md-primary)]"
                  />
                </label>
                <select
                  value={draft.antiLinkMode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      antiLinkMode: e.target.value as GroupModerationActionMode,
                    }))
                  }
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                >
                  {ACTION_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={whitelistInput}
                  onChange={(e) => setWhitelistInput(e.target.value)}
                  placeholder="Whitelist domain (pisah koma): youtube.com, github.com"
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={blockedDomainInput}
                  onChange={(e) => setBlockedDomainInput(e.target.value)}
                  placeholder="Domain wajib blokir: bit.ly, tinyurl.com"
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
              </div>

              {/* AntiSpam */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
                <label className="flex items-center justify-between font-semibold text-[var(--md-on-surface)]">
                  <span>AntiSpam (Sliding Window + Flood Command)</span>
                  <input
                    type="checkbox"
                    checked={draft.antiSpamEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, antiSpamEnabled: e.target.checked }))}
                    className="accent-[var(--md-primary)]"
                  />
                </label>
                <select
                  value={draft.antiSpamMode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      antiSpamMode: e.target.value as GroupModerationActionMode,
                    }))
                  }
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                >
                  {ACTION_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Maks Pesan
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={draft.antiSpamMaxMessages}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiSpamMaxMessages: Number(e.target.value) || 6 }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Window (dtk)
                    <input
                      type="number"
                      min={3}
                      max={120}
                      value={draft.antiSpamWindowSec}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiSpamWindowSec: Number(e.target.value) || 10 }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Cooldown (dtk)
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={draft.antiSpamCooldownSec}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiSpamCooldownSec: Number(e.target.value) || 20 }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                </div>
              </div>

              {/* AntiToxic */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
                <label className="flex items-center justify-between font-semibold text-[var(--md-on-surface)]">
                  <span>AntiToxic (Aturan Leksikal &amp; Whitelist)</span>
                  <input
                    type="checkbox"
                    checked={draft.antiToxicEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, antiToxicEnabled: e.target.checked }))}
                    className="accent-[var(--md-primary)]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={draft.antiToxicMode}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        antiToxicMode: e.target.value as GroupModerationActionMode,
                      }))
                    }
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[var(--md-on-surface)]"
                  >
                    {ACTION_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draft.antiToxicSensitivity}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        antiToxicSensitivity: e.target.value as AntiToxicSensitivity,
                      }))
                    }
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[var(--md-on-surface)]"
                  >
                    <option value="LOW">Sensitivitas: LOW (Kata Utuh)</option>
                    <option value="MEDIUM">Sensitivitas: MEDIUM</option>
                    <option value="HIGH">Sensitivitas: HIGH (Normalisasi Leet)</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={toxicWordsInput}
                  onChange={(e) => setToxicWordsInput(e.target.value)}
                  placeholder="Kata terlarang (pisah koma)"
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={toxicWhitelistInput}
                  onChange={(e) => setToxicWhitelistInput(e.target.value)}
                  placeholder="Whitelist aman (mencegah false positive)"
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
              </div>

              {/* AntiFloodMention, Warnings & AntiDelete */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between font-semibold text-[var(--md-on-surface)]">
                    <span>AntiFloodMention</span>
                    <input
                      type="checkbox"
                      checked={draft.antiFloodMentionEnabled}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiFloodMentionEnabled: e.target.checked }))
                      }
                      className="accent-[var(--md-primary)]"
                    />
                  </label>
                  <label className="flex items-center justify-between font-semibold text-[var(--md-on-surface)]">
                    <span>AntiDelete Grup</span>
                    <input
                      type="checkbox"
                      checked={draft.antiDeleteEnabledInGroup}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiDeleteEnabledInGroup: e.target.checked }))
                      }
                      className="accent-[var(--md-primary)]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Maks Mention
                    <input
                      type="number"
                      min={2}
                      max={50}
                      value={draft.antiFloodMentionMax}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, antiFloodMentionMax: Number(e.target.value) || 5 }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Maks Warn
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={draft.warningMaxCount}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, warningMaxCount: Number(e.target.value) || 3 }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    TTL Warn (Jam)
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={draft.warningExpiryHours}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          warningExpiryHours: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                    <input
                      type="checkbox"
                      checked={draft.warningEnabled}
                      onChange={(e) => setDraft((p) => ({ ...p, warningEnabled: e.target.checked }))}
                      className="accent-[var(--md-primary)]"
                    />
                    Aktifkan Sistem Warn
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                    <input
                      type="checkbox"
                      checked={draft.warningAutoKick}
                      onChange={(e) => setDraft((p) => ({ ...p, warningAutoKick: e.target.checked }))}
                      className="accent-[var(--md-primary)]"
                    />
                    Auto-Kick Maks Warn
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                    <input
                      type="checkbox"
                      checked={draft.exemptGroupAdmins}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, exemptGroupAdmins: e.target.checked }))
                      }
                      className="accent-[var(--md-primary)]"
                    />
                    Kecualikan Admin Grup
                  </label>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleSaveConfigPatch(
                  {
                    antiLinkEnabled: draft.antiLinkEnabled,
                    antiLinkMode: draft.antiLinkMode,
                    antiLinkWhitelist: splitCsvInput(whitelistInput),
                    antiLinkBlockedDomains: splitCsvInput(blockedDomainInput),
                    antiSpamEnabled: draft.antiSpamEnabled,
                    antiSpamMode: draft.antiSpamMode,
                    antiSpamMaxMessages: draft.antiSpamMaxMessages,
                    antiSpamWindowSec: draft.antiSpamWindowSec,
                    antiSpamCooldownSec: draft.antiSpamCooldownSec,
                    antiToxicEnabled: draft.antiToxicEnabled,
                    antiToxicMode: draft.antiToxicMode,
                    antiToxicSensitivity: draft.antiToxicSensitivity,
                    antiToxicBlockedWords: splitCsvInput(toxicWordsInput),
                    antiToxicWhitelist: splitCsvInput(toxicWhitelistInput),
                    antiFloodMentionEnabled: draft.antiFloodMentionEnabled,
                    antiFloodMentionMax: draft.antiFloodMentionMax,
                    warningEnabled: draft.warningEnabled,
                    warningMaxCount: draft.warningMaxCount,
                    warningExpiryHours: draft.warningExpiryHours,
                    warningAutoKick: draft.warningAutoKick,
                    exemptGroupAdmins: draft.exemptGroupAdmins,
                    antiDeleteEnabledInGroup: draft.antiDeleteEnabledInGroup,
                  },
                  'Pengaturan Moderasi & Peringatan'
                )
              }
              className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
            >
              Simpan Pengaturan Moderasi
            </button>
          </div>

          {/* Warnings + Audit + AntiDelete Logs */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
                  Peringatan Aktif ({snapshot?.warnings.length ?? 0})
                </h4>
                <button
                  type="button"
                  disabled={busy || (snapshot?.warnings.length ?? 0) === 0}
                  onClick={() =>
                    setConfirmState({
                      title: 'Reset Peringatan Grup?',
                      description: `Semua catatan peringatan ${selectedGroupEntry ? `untuk "${selectedGroupEntry.subject}"` : 'pada bot ini'} akan dihapus.`,
                      confirmLabel: 'Ya, Reset Warn',
                      onRun: async () => {
                        const res = await controlApiClient.resetGroupAutomationWarnings(
                          selectedGroupEntry?.groupJid || undefined
                        );
                        applyNewSnapshot(res.snapshot, `${res.cleared} peringatan dibersihkan.`);
                      },
                    })
                  }
                  className="rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer"
                >
                  Reset Peringatan
                </button>
              </div>

              <div className="flex gap-1.5 text-xs">
                <input
                  type="text"
                  value={warnTargetInput}
                  onChange={(e) => setWarnTargetInput(e.target.value)}
                  placeholder="Nomor/JID pelanggar"
                  className="min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={warnReasonInput}
                  onChange={(e) => setWarnReasonInput(e.target.value)}
                  placeholder="Alasan warn"
                  className="min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <button
                  type="button"
                  disabled={busy || !activeGroupJid || !warnTargetInput.trim()}
                  onClick={() =>
                    void (async () => {
                      setBusy(true);
                      try {
                        const res = await controlApiClient.addGroupManualWarning({
                          groupJid: activeGroupJid,
                          participantJid: warnTargetInput.trim(),
                          reason: warnReasonInput.trim() || 'Pelanggaran aturan grup',
                        });
                        setWarnTargetInput('');
                        setWarnReasonInput('');
                        applyNewSnapshot(res.snapshot, 'Peringatan ditambahkan.');
                      } catch (err) {
                        setFeedback({
                          tone: 'err',
                          text: err instanceof Error ? err.message : 'Gagal menambah warn.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    })()
                  }
                  className="rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  + Warn
                </button>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2">
                {snapshot?.warnings.length ? (
                  snapshot.warnings.map((w) => (
                    <div
                      key={w.key}
                      className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">
                          {w.participantLabel} · <span className="text-[#92400E] dark:text-[#FBBF24]">{w.count}x</span>
                        </p>
                        <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">{w.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Hapus Peringatan Anggota?',
                            description: `Peringatan untuk ${w.participantLabel} akan dihapus.`,
                            confirmLabel: 'Hapus',
                            onRun: async () => {
                              const res = await controlApiClient.resetGroupAutomationWarnings(
                                w.groupJid,
                                w.participantJid
                              );
                              applyNewSnapshot(res.snapshot, 'Peringatan anggota dihapus.');
                            },
                          })
                        }
                        className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                        aria-label="Hapus peringatan"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--md-on-surface-variant)]">Belum ada peringatan aktif.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
                Audit Moderasi &amp; Log Anti-Delete Grup (Khusus Pemilik)
              </h4>
              <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
                {snapshot?.antiDeleteLogs.slice(0, 6).map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-lg border border-[#FBBF24]/30 bg-[var(--md-surface-container)] p-2.5 space-y-0.5"
                  >
                    <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      [ANTI-DELETE] {ad.senderName} ({ad.groupSubject})
                    </p>
                    <p className="text-[11px] text-[var(--md-on-surface)]">{ad.contentPreview}</p>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                      {formatIndonesianDateTime(ad.capturedAtMs)}
                    </p>
                  </div>
                ))}
                {snapshot?.moderationAudit.slice(0, 10).map((ma) => (
                  <div
                    key={ma.id}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-0.5"
                  >
                    <p className="font-semibold text-[var(--md-on-surface)]">
                      [{ma.actionTaken}] {ma.reason}
                    </p>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                      {formatIndonesianDateTime(ma.timestampMs)} · BotAdmin={String(ma.botIsAdmin)}
                    </p>
                  </div>
                ))}
                {!snapshot?.moderationAudit.length && !snapshot?.antiDeleteLogs.length && (
                  <p className="text-xs text-[var(--md-on-surface-variant)]">
                    Belum ada kejadian moderasi atau anti-delete grup yang tercatat.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SMART MODERATION INTELLIGENCE (IMPROVEMENT B) */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                  Smart Moderation Intelligence (Rule-Based Risk Scoring 0–100)
                </h4>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Deteksi berbasis aturan lokal (tanpa klaim AI/ML) dengan skor risiko LOW / MEDIUM / HIGH / CRITICAL, penjelasan setiap keputusan, dan Mode Simulasi.
                </p>
              </div>
              {draft.moderationSimulationMode && (
                <span className="rounded border border-[#FBBF24]/55 bg-[#FBBF24]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]">
                  MODE SIMULASI / OBSERVE AKTIF
                </span>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--md-on-surface-variant)]">Kebijakan Aksi Otomatis</span>
                  <select
                    value={draft.moderationIntelPolicy ?? 'WARN'}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        moderationIntelPolicy: e.target.value as ModerationIntelPolicy,
                      }))
                    }
                    className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                  >
                    <option value="OBSERVE_ONLY">OBSERVE_ONLY (Catat Skor &amp; Audit Saja)</option>
                    <option value="WARN">WARN (Catat Peringatan Sesuai Ambang)</option>
                    <option value="DELETE">DELETE (Hapus Pesan jika Bot Admin)</option>
                    <option value="ESCALATE">ESCALATE (Hapus + Warn + Auto-Kick Ambang Tinggi)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]">
                  <span>Aktifkan Mode Simulasi / Observasi</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.moderationSimulationMode)}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, moderationSimulationMode: e.target.checked }))
                    }
                    className="accent-[var(--md-primary)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Whitelist Anggota Aman (JID/Nomor, pisah koma)
                  </span>
                  <input
                    type="text"
                    value={memberWhitelistInput}
                    onChange={(e) => setMemberWhitelistInput(e.target.value)}
                    placeholder="Contoh: 6281234567890"
                    className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Jendela Anti-Duplikat Event (detik)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={draft.moderationDuplicateWindowSec ?? 8}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        moderationDuplicateWindowSec: Math.max(1, Number(e.target.value) || 8),
                      }))
                    }
                    className="w-28 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[var(--md-on-surface)] tabular-nums"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleSaveConfigPatch(
                      {
                        moderationIntelPolicy: draft.moderationIntelPolicy ?? 'WARN',
                        moderationSimulationMode: Boolean(draft.moderationSimulationMode),
                        moderationMemberWhitelist: splitCsvInput(memberWhitelistInput),
                        moderationDuplicateWindowSec: draft.moderationDuplicateWindowSec ?? 8,
                        moderationRiskWeights: draft.moderationRiskWeights,
                        moderationThresholdWarn: draft.moderationThresholdWarn,
                        moderationThresholdDelete: draft.moderationThresholdDelete,
                        moderationThresholdEscalate: draft.moderationThresholdEscalate,
                      },
                      'Kebijakan Smart Moderation'
                    )
                  }
                  className="rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  Simpan Kebijakan Smart Moderation
                </button>
              </div>

              {/* Dry-Run Tester */}
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2.5">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  Uji Simulasi Risk Score (Dry-Run Tanpa Ubah Warn Nyata)
                </p>
                <textarea
                  rows={2}
                  value={modDryText}
                  onChange={(e) => setModDryText(e.target.value)}
                  placeholder="Ketik pesan contoh untuk diuji..."
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                    <input
                      type="checkbox"
                      checked={modDryBotAdmin}
                      onChange={(e) => setModDryBotAdmin(e.target.checked)}
                      className="accent-[var(--md-primary)]"
                    />
                    Bot Admin
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                    <input
                      type="checkbox"
                      checked={modDrySenderAdmin}
                      onChange={(e) => setModDrySenderAdmin(e.target.checked)}
                      className="accent-[var(--md-primary)]"
                    />
                    Pengirim Admin
                  </label>
                  <button
                    type="button"
                    disabled={busy || !modDryText.trim()}
                    onClick={() =>
                      void (async () => {
                        setBusy(true);
                        try {
                          const out = await controlApiClient.dryRunGroupModeration({
                            groupJid: activeGroupJid || undefined,
                            text: modDryText,
                            senderIsAdmin: modDrySenderAdmin,
                            botIsAdmin: modDryBotAdmin,
                          });
                          setModDryResult(out);
                        } catch (err) {
                          setFeedback({
                            tone: 'err',
                            text: err instanceof Error ? err.message : 'Gagal menjalankan simulasi moderasi.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 px-3 py-1 font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 cursor-pointer"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Uji Skor Risiko
                  </button>
                </div>

                {modDryResult && (
                  <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-1 text-[11px] tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--md-on-surface)]">
                        Skor: {modDryResult.riskScore ?? 0}/100 ({modDryResult.riskLevel ?? 'LOW'})
                      </span>
                      <span className="font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                        Policy: {modDryResult.policy ?? 'WARN'}
                      </span>
                    </div>
                    <p className="text-[var(--md-on-surface-variant)]">{modDryResult.explanation}</p>
                    {modDryResult.signals && modDryResult.signals.length > 0 && (
                      <p className="font-mono text-[11px] text-[var(--md-primary)]">
                        Sinyal: {modDryResult.signals.map((s) => `${s.rule}(+${s.weight})`).join(', ')}
                      </p>
                    )}
                    {modDryResult.actionBlockedReason && (
                      <p className="text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                        Penahanan aksi: {modDryResult.actionBlockedReason}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Per-Member Violation Risk Profiles */}
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  Profil Risiko Anggota Tercatat ({snapshot?.memberRiskProfiles?.length ?? 0})
                </p>
                <button
                  type="button"
                  disabled={busy || !(snapshot?.memberRiskProfiles?.length)}
                  onClick={() =>
                    setConfirmState({
                      title: 'Bersihkan Profil Risiko Anggota?',
                      description: 'Riwayat skor risiko pelanggaran anggota pada grup ini akan direset.',
                      confirmLabel: 'Ya, Bersihkan',
                      onRun: async () => {
                        const res = await controlApiClient.clearGroupMemberRiskProfiles(
                          selectedGroupEntry?.groupJid || undefined
                        );
                        applyNewSnapshot(res.snapshot, `${res.clearedCount} profil risiko dibersihkan.`);
                      },
                    })
                  }
                  className="rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer"
                >
                  Bersihkan Profil Risiko
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {snapshot?.memberRiskProfiles?.length ? (
                  snapshot.memberRiskProfiles.slice(0, 20).map((prof) => (
                    <div
                      key={prof.key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] tabular-nums"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">
                          {prof.participantLabel} ·{' '}
                          <span className="font-mono text-[#92400E] dark:text-[#FBBF24]">
                            {prof.lastRiskLevel} (akhir {prof.lastRiskScore} / max {prof.maxRiskScore})
                          </span>
                        </p>
                        <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">
                          Total pelanggaran: {prof.totalViolations} · Terakhir: {prof.lastReason || '-'}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {formatIndonesianDateTime(prof.lastViolationAtMs)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Belum ada profil risiko anggota tercatat.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: VISUAL AUTOMATION BUILDER (IMPROVEMENT C) */}
      {subTab === 'workflows' && (
        <VisualWorkflowBuilderPanel
          snapshot={snapshot}
          busy={busy}
          onBusyChange={setBusy}
          onSnapshotUpdate={applyNewSnapshot}
          onFeedback={setFeedback}
          requestConfirm={(req) => setConfirmState(req)}
        />
      )}

      {/* SUBTAB: AUDIT & ROLLBACK RECOVERY (IMPROVEMENT D) */}
      {subTab === 'audit' && (
        <AuditRecoveryPanel
          snapshot={snapshot}
          busy={busy}
          onSnapshotUpdate={applyNewSnapshot}
          onFeedback={setFeedback}
          requestConfirm={(req) => setConfirmState(req)}
        />
      )}

      {/* SUBTAB: MULTI-ACCOUNT MANAGER (IMPROVEMENT E) */}
      {subTab === 'multiaccount' && (
        <MultiAccountManagerPanel
          busy={busy}
          onBusyChange={setBusy}
          onFeedback={setFeedback}
          onSnapshotRefresh={loadSnapshot}
          requestConfirm={(req) => setConfirmState(req)}
        />
      )}

      {/* SUBTAB: RELIABILITY & CAPABILITY CENTER (IMPROVEMENT F) */}
      {subTab === 'reliability' && <ReliabilityCapabilityPanel busy={busy} />}

      {/* SUBTAB 3: SMART AUTOMATION (BATCH 3) */}
      {subTab === 'smart' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
              Kontrol Otomasi &amp; Kehadiran (AutoReply Grup, AutoReact, AutoRead, AutoTyping, AutoRecording, AntiCall)
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {(
                [
                  ['auto.reply_group', 'AutoReply Per-Grup', draft.autoReplyGroupEnabled],
                  ['auto.react', 'AutoReact Emoji Per-Grup', draft.autoReactEnabled],
                  ['auto.read', 'AutoRead Chat Otomatis', draft.autoReadChatEnabled],
                  ['auto.typing', 'AutoTyping Saat Memproses', draft.autoTypingEnabled],
                  ['auto.recording', 'AutoRecording (#sa Audio)', draft.autoRecordingEnabled],
                ] as const
              ).map(([featId, label, checked]) => (
                <div
                  key={featId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2.5"
                >
                  <span className="text-[var(--md-on-surface)] font-medium">{label}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleFeature(featId, !checked)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      checked
                        ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    {checked ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Catatan jujur: AutoTyping &amp; AutoRecording menggunakan timeout pengaman 4 detik agar indikator tidak macet. AutoRead tetap mematuhi pengaturan privasi Read Receipts WhatsApp Anda.
            </p>
          </div>

          {/* Per-Group AutoReply & AutoReact Builders */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* AutoReply Grup */}
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs">
              <h4 className="font-bold text-[var(--md-on-surface)]">Aturan AutoReply Per-Grup (#autoreply)</h4>
              <div className="space-y-2">
                <input
                  type="text"
                  value={arName}
                  onChange={(e) => setArName(e.target.value)}
                  placeholder="Nama aturan (contoh: Info Jadwal)"
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={arKeywords}
                    onChange={(e) => setArKeywords(e.target.value)}
                    placeholder="Kata kunci (pisah koma)"
                    className="col-span-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                  />
                  <select
                    value={arMatchMode}
                    onChange={(e) =>
                      setArMatchMode(e.target.value as 'contains' | 'exact' | 'startsWith')
                    }
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 text-[var(--md-on-surface)]"
                  >
                    <option value="contains">Contains</option>
                    <option value="exact">Exact</option>
                    <option value="startsWith">StartsWith</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={arReplyText}
                  onChange={(e) => setArReplyText(e.target.value)}
                  placeholder="Teks balasan otomatis di grup..."
                  className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Cooldown (dtk):
                    <input
                      type="number"
                      min={0}
                      max={86400}
                      value={arCooldown}
                      onChange={(e) => setArCooldown(Number(e.target.value) || 0)}
                      className="ml-2 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !activeGroupJid || !arName.trim() || !arKeywords.trim() || !arReplyText.trim()}
                    onClick={() =>
                      void (async () => {
                        setBusy(true);
                        try {
                          const res = await controlApiClient.upsertGroupAutoReplyRule({
                            groupJid: activeGroupJid,
                            name: arName.trim(),
                            keywords: splitCsvInput(arKeywords),
                            matchMode: arMatchMode,
                            replyText: arReplyText.trim(),
                            cooldownSec: arCooldown,
                          });
                          setArName('');
                          setArKeywords('');
                          setArReplyText('');
                          applyNewSnapshot(res.snapshot, 'Aturan AutoReply grup ditambahkan.');
                        } catch (err) {
                          setFeedback({
                            tone: 'err',
                            text: err instanceof Error ? err.message : 'Gagal menambah AutoReply.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Tambah Rule
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 pt-1">
                {snapshot?.autoReplyRules.length ? (
                  snapshot.autoReplyRules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">
                          {r.name} · <span className="text-[var(--md-on-surface-variant)]">{r.keywords.join(', ')}</span>
                        </p>
                        <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">{r.replyText}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Hapus Aturan AutoReply Grup?',
                            description: `Aturan "${r.name}" akan dihapus permanen.`,
                            confirmLabel: 'Ya, Hapus',
                            onRun: async () => {
                              const res = await controlApiClient.deleteGroupAutoReplyRule(r.id);
                              applyNewSnapshot(res.snapshot, 'Aturan AutoReply dihapus.');
                            },
                          })
                        }
                        className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                        aria-label="Hapus aturan AutoReply"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-[var(--md-on-surface-variant)]">Belum ada aturan AutoReply per-grup.</p>
                )}
              </div>
            </div>

            {/* AutoReact Grup */}
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs">
              <h4 className="font-bold text-[var(--md-on-surface)]">Aturan AutoReact Emoji Per-Grup (#autoreact)</h4>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={reactKeywords}
                  onChange={(e) => setReactKeywords(e.target.value)}
                  placeholder="Kata kunci (mantap, keren)"
                  className="col-span-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={reactEmoji}
                  onChange={(e) => setReactEmoji(e.target.value)}
                  placeholder="Emoji"
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-center text-[var(--md-on-surface)]"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Cooldown (dtk):
                  <input
                    type="number"
                    min={0}
                    max={86400}
                    value={reactCooldown}
                    onChange={(e) => setReactCooldown(Number(e.target.value) || 0)}
                    className="ml-2 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || !activeGroupJid || !reactKeywords.trim() || !reactEmoji.trim()}
                  onClick={() =>
                    void (async () => {
                      setBusy(true);
                      try {
                        const res = await controlApiClient.upsertGroupAutoReactRule({
                          groupJid: activeGroupJid,
                          keywords: splitCsvInput(reactKeywords),
                          emoji: reactEmoji.trim(),
                          cooldownSec: reactCooldown,
                        });
                        setReactKeywords('');
                        applyNewSnapshot(res.snapshot, 'Aturan AutoReact grup ditambahkan.');
                      } catch (err) {
                        setFeedback({
                          tone: 'err',
                          text: err instanceof Error ? err.message : 'Gagal menambah AutoReact.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambah React
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 pt-1">
                {snapshot?.autoReactRules.length ? (
                  snapshot.autoReactRules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">
                          {r.emoji} · {r.keywords.join(', ')}
                        </p>
                        <p className="text-[11px] text-[var(--md-on-surface-variant)]">Terpicu {r.hitCount}x</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Hapus Aturan AutoReact?',
                            description: `Aturan reaksi ${r.emoji} (${r.keywords.join(', ')}) akan dihapus.`,
                            confirmLabel: 'Ya, Hapus',
                            onRun: async () => {
                              const res = await controlApiClient.deleteGroupAutoReactRule(r.id);
                              applyNewSnapshot(res.snapshot, 'Aturan AutoReact dihapus.');
                            },
                          })
                        }
                        className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                        aria-label="Hapus aturan AutoReact"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-[var(--md-on-surface-variant)]">Belum ada aturan AutoReact per-grup.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: ANALYTICS, BACKUP & FEATURE REGISTRY (BATCH 4) */}
      {subTab === 'analytics' && (
        <div className="space-y-5">
          {/* Live Stats + Activity Timeline */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                  <BarChart3 className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                  Statistik Nyata Grup (#groupstats)
                </h3>
                <span className="text-[11px] text-[var(--md-on-surface-variant)]">100% dari event runtime</span>
              </div>
              {selectedGroupEntry ? (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                    <p className="text-[var(--md-on-surface-variant)]">Total Pesan Teramati</p>
                    <p className="text-base font-bold text-[var(--md-on-surface)]">
                      {selectedGroupEntry.stats.messagesTotal}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                    <p className="text-[var(--md-on-surface-variant)]">Command Dijalankan</p>
                    <p className="text-base font-bold text-[var(--md-on-surface)]">
                      {selectedGroupEntry.stats.commandsExecuted}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                    <p className="text-[var(--md-on-surface-variant)]">Moderasi / Warn</p>
                    <p className="text-base font-bold text-[#92400E] dark:text-[#FBBF24]">
                      {selectedGroupEntry.stats.moderationTriggers} / {selectedGroupEntry.stats.warningsIssued}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                    <p className="text-[var(--md-on-surface-variant)]">Anggota Masuk / Keluar</p>
                    <p className="text-base font-bold text-[var(--md-primary)]">
                      +{selectedGroupEntry.stats.joinsCount} / -{selectedGroupEntry.stats.leavesCount}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  Pilih salah satu grup pada dropdown scope di atas untuk melihat statistik rinci grup tersebut.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Ringkasan Aktivitas Grup (#groupactivity)
              </h3>
              <div className="max-h-44 overflow-y-auto space-y-1.5 text-xs">
                {snapshot?.activityTimeline.length ? (
                  snapshot.activityTimeline.slice(0, 20).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">[{ev.type}]</span>{' '}
                      <span className="font-semibold text-[var(--md-on-surface)]">{ev.actorLabel}:</span>{' '}
                      <span className="text-[var(--md-on-surface-variant)]">{ev.detail}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[var(--md-on-surface-variant)]">Belum ada kejadian aktivitas grup tercatat.</p>
                )}
              </div>
            </div>
          </div>

          {/* Protected Local ChatBackup & Config Backup */}
          <div className="grid gap-4 lg:grid-cols-2 text-xs">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <Archive className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Local ChatBackup Grup (Terproteksi &amp; Dengan Persetujuan)
              </h3>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Batasan jujur WhatsApp/Baileys: hanya mengekspor metadata grup, statistik, dan pesan yang sempat terekam saat bot aktif (bukan riwayat sebelum bot menyala). Tersimpan lokal saja.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={chatBackupFormat}
                  onChange={(e) => setChatBackupFormat(e.target.value as 'json' | 'txt')}
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                >
                  <option value="json">Format JSON</option>
                  <option value="txt">Format TXT</option>
                </select>
                <input
                  type="password"
                  value={chatBackupPassphrase}
                  onChange={(e) => setChatBackupPassphrase(e.target.value)}
                  placeholder="Password AES-256-GCM (opsional, min 8)"
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
              </div>
              <label className="flex items-start gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 text-[11px] text-[var(--md-on-surface)]">
                <input
                  type="checkbox"
                  checked={chatBackupConsent}
                  onChange={(e) => setChatBackupConsent(e.target.checked)}
                  className="mt-0.5 accent-[var(--md-primary)]"
                />
                <span>
                  Saya memahami ekspor ini hanya mencakup pesan yang terekam selama bot aktif dan akan menyimpannya secara lokal dengan tanggung jawab privasi anggota grup.
                </span>
              </label>
              <button
                type="button"
                disabled={busy || !activeGroupJid || !chatBackupConsent}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setFeedback(null);
                    try {
                      const out = await controlApiClient.exportGroupLocalChatBackup({
                        groupJid: activeGroupJid,
                        groupSubject: selectedGroupEntry?.subject,
                        consentConfirmed: chatBackupConsent,
                        format: chatBackupFormat,
                        passphrase: chatBackupPassphrase.trim() || undefined,
                      });
                      const rawStr =
                        typeof out.content === 'string'
                          ? out.content
                          : JSON.stringify(out.content, null, 2);
                      downloadBlobFile(out.fileName, out.mimeType, rawStr);
                      setFeedback({
                        tone: 'ok',
                        text: `Backup lokal "${out.fileName}" (${out.messageCount} pesan) berhasil diunduh.`,
                      });
                    } catch (err) {
                      setFeedback({
                        tone: 'err',
                        text: err instanceof Error ? err.message : 'Gagal mengekspor ChatBackup.',
                      });
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh Local ChatBackup
              </button>
            </div>

            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
              <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <Shield className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Backup &amp; Restore Konfigurasi Suite Grup
              </h3>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Ekspor atau pulihkan pengaturan global, per-akun, per-grup, serta aturan AutoReply &amp; AutoReact (tanpa menyentuh kredensial/session auth WhatsApp).
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void (async () => {
                      setBusy(true);
                      try {
                        const bundle = await controlApiClient.exportGroupAutomationConfigBackup();
                        downloadBlobFile(
                          `cuyara-group-suite-config-${new Date().toISOString().slice(0, 10)}.json`,
                          'application/json',
                          JSON.stringify(bundle, null, 2)
                        );
                        setFeedback({ tone: 'ok', text: 'File konfigurasi Group Suite diunduh.' });
                      } catch (err) {
                        setFeedback({
                          tone: 'err',
                          text: err instanceof Error ? err.message : 'Gagal ekspor konfigurasi.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Ekspor Config JSON
                </button>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore Config JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      void file.text().then((raw) => {
                        try {
                          const parsed = JSON.parse(raw) as Record<string, unknown>;
                          setConfirmState({
                            title: 'Pulihkan Konfigurasi Group Suite?',
                            description: `Konfigurasi dari "${file.name}" akan menggantikan aturan Group Suite saat ini.`,
                            confirmLabel: 'Ya, Pulihkan',
                            onRun: async () => {
                              const res = await controlApiClient.importGroupAutomationConfigBackup(parsed);
                              applyNewSnapshot(res.snapshot, 'Konfigurasi Group Suite dipulihkan.');
                            },
                          });
                        } catch {
                          setFeedback({ tone: 'err', text: 'File JSON konfigurasi tidak valid.' });
                        }
                      });
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 30-Feature Registry Matrix */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                  Referensi Terpusat Seluruh {CUYARA_FEATURE_REGISTRY.length} Fitur Grup &amp; Otomasi
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Menampilkan izin, kebutuhan Bot Admin, batasan jujur Baileys/WhatsApp, dan penyebab error umum.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
                  <input
                    type="text"
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    placeholder="Cari fitur atau #perintah..."
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1.5 text-xs text-[var(--md-on-surface)]"
                  />
                </div>
                <select
                  value={registryCategory}
                  onChange={(e) => setRegistryCategory(e.target.value as 'ALL' | FeatureCategoryId)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="ALL">Semua Batch ({CUYARA_FEATURE_REGISTRY.length})</option>
                  <option value="GROUP_MANAGEMENT">Batch 1: Manajemen Grup</option>
                  <option value="MODERATION">Batch 2: Moderasi</option>
                  <option value="SMART_AUTOMATION">Batch 3: Otomasi Pintar</option>
                  <option value="ANALYTICS_UTILITY">Batch 4: Analitik &amp; Backup</option>
                </select>
              </div>
            </div>

            <div className="grid gap-2.5 md:grid-cols-2 max-h-96 overflow-y-auto pr-1 text-xs">
              {filteredRegistry.map((f) => {
                const ov = draft.featureOverrides?.[f.id];
                const enabled = typeof ov?.enabled === 'boolean' ? ov.enabled : f.defaultEnabled;
                return (
                  <div
                    key={f.id}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">{lang === 'id' ? f.nameId : f.nameEn}</p>
                        <p className="font-mono text-[11px] text-[var(--md-primary)]">
                          {f.commands.map((c) => `#${c}`).join(' · ')} ({f.example})
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleFeature(f.id, !enabled)}
                        className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          enabled
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">{lang === 'id' ? f.descriptionId : f.descriptionEn}</p>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono ${
                          f.runtimeCapability === 'SUPPORTED'
                            ? 'border-[var(--md-primary)]/40 text-[var(--md-primary)]'
                            : f.runtimeCapability === 'CONDITIONAL'
                              ? 'border-[#FBBF24]/40 text-[#92400E] dark:text-[#FBBF24]'
                              : 'border-[#FB7185]/40 text-[#9F1239] dark:text-[#FB7185]'
                        }`}
                      >
                        {f.runtimeCapability}
                      </span>
                      <span className="rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 text-[var(--md-on-surface-variant)]">
                        {f.permissionLabelId}
                      </span>
                      {f.requiresBotAdmin && (
                        <span className="rounded border border-[#FBBF24]/40 px-1.5 py-0.5 text-[#92400E] dark:text-[#FBBF24]">
                          Butuh Bot Admin
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                      <MessageSquare className="mr-1 inline h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
                      {lang === 'id' ? f.capabilityNoteId : f.capabilityNoteEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Ya, Lanjutkan'}
        busy={busy}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (!confirmState) return;
          void (async () => {
            setBusy(true);
            try {
              await confirmState.onRun();
              setConfirmState(null);
            } catch (err) {
              setFeedback({
                tone: 'err',
                text: err instanceof Error ? err.message : 'Gagal menjalankan aksi.',
              });
              setConfirmState(null);
            } finally {
              setBusy(false);
            }
          })();
        }}
      />
    </section>
  );
};
