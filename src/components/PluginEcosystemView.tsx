import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BotLanguage,
  PluginCategory,
  PluginConfigBackupSnapshot,
  PluginRegistrySnapshot,
  PluginRuntimeRecord,
  PluginStoreCategory,
  PluginStoreItem,
  PluginStoreSnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  createLifecycleAbortReason,
  isLifecycleAbortError,
  StaleBotContextError,
} from '../core/backendReliability';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  ArrowUpCircle,
  Blocks,
  BookOpen,
  CheckCircle2,
  Code2,
  Download,
  FolderPlus,
  History,
  Layers,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react';

interface PluginEcosystemViewProps {
  language: BotLanguage;
  isMock: boolean;
  userRole?: 'ADMIN' | 'USER';
  onSyncConfigState: () => Promise<void>;
}

type EcosystemTab = 'manager' | 'catalog' | 'store';

const STORE_CATEGORIES: Array<PluginStoreCategory | 'ALL'> = [
  'ALL',
  'AUTOMATION',
  'UTILITY',
  'SECURITY',
  'MODERATION',
  'SYSTEM',
  'INTEGRATION',
];

const CATEGORIES: Array<PluginCategory | 'ALL'> = [
  'ALL',
  'CORE',
  'STORY',
  'SECURITY',
  'MEDIA',
  'AUTOMATION',
  'GROUP',
  'INTEGRATION',
  'AI',
  'CUSTOM',
];

const DEFAULT_CUSTOM_PLUGIN_CODE = `export default function initPlugin(api) {
  const cfg = api.getConfig();
  api.log('INFO', 'Plugin custom-ping aktif');

  api.registerCommand('pingcustom', async ({ argsText, senderName }) => {
    const prefix = String(cfg.prefix || '!');
    return \`\${prefix} Pong dari \${senderName || 'Operator'}! Args: \${argsText || '-'}\`;
  });

  const unsub = api.onEvent('message:incoming', async (ctx) => {
    // Dipanggil oleh event incoming message tanpa mengganggu bot utama
    if (ctx.text === 'cekplugin') {
      api.log('INFO', 'Menerima cekplugin dari ' + (ctx.senderName || 'kontak'));
    }
  });

  api.onDispose(() => {
    unsub();
  });
}`;

export const PluginEcosystemView: React.FC<PluginEcosystemViewProps> = ({
  language,
  isMock,
  userRole = 'ADMIN',
  onSyncConfigState,
}) => {
  const [tab, setTab] = useState<EcosystemTab>('manager');
  const [snapshot, setSnapshot] = useState<PluginRegistrySnapshot | null>(null);
  const [storeSnapshot, setStoreSnapshot] = useState<PluginStoreSnapshot | null>(null);
  const [storeCategory, setStoreCategory] = useState<PluginStoreCategory | 'ALL'>('ALL');
  const [confirmUninstallItem, setConfirmUninstallItem] = useState<PluginStoreItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PluginCategory | 'ALL'>('ALL');

  const [editingPlugin, setEditingPlugin] = useState<PluginRuntimeRecord | null>(null);
  const [configJsonDraft, setConfigJsonDraft] = useState('{}');
  const [editingPluginBackups, setEditingPluginBackups] = useState<PluginConfigBackupSnapshot[]>([]);
  const [readmeModal, setReadmeModal] = useState<{ title: string; body: string } | null>(null);
  const [devGuideText, setDevGuideText] = useState<string>('');

  // Custom Plugin Form
  const [customId, setCustomId] = useState('custom-ping');
  const [customName, setCustomName] = useState('Custom Ping');
  const [customVersion, setCustomVersion] = useState('1.0.0');
  const [customDescription, setCustomDescription] = useState('Contoh plugin kustom dari Developer Center.');
  const [customCommands, setCustomCommands] = useState('pingcustom');
  const [customCode, setCustomCode] = useState(DEFAULT_CUSTOM_PLUGIN_CODE);
  const [customConfigJson, setCustomConfigJson] = useState('{\n  "prefix": "!"\n}');
  const [acceptCustomRisk, setAcceptCustomRisk] = useState(false);
  const [approveRiskPlugin, setApproveRiskPlugin] = useState<PluginRuntimeRecord | null>(null);
  const [approveRiskChecked, setApproveRiskChecked] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    format: string;
    errors: string[];
    warnings: string[];
  } | null>(null);

  const loadAbortRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    if (isMock) return;
    loadAbortRef.current?.abort(
      createLifecycleAbortReason('Superseded by newer PluginEcosystemView refresh')
    );
    const controller = new AbortController();
    loadAbortRef.current = controller;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [reg, store, guide] = await Promise.all([
        controlApiClient.getPluginRegistry({ signal: controller.signal }),
        controlApiClient.getPluginStoreSnapshot().catch(() => null),
        controlApiClient.getPluginGuideDoc().catch(() => ({ content: '' })),
      ]);
      if (controller.signal.aborted) return;
      setSnapshot(reg);
      if (store) setStoreSnapshot(store);
      if (guide.content) setDevGuideText(guide.content);
    } catch (err) {
      if (
        controller.signal.aborted ||
        isLifecycleAbortError(err) ||
        err instanceof StaleBotContextError
      ) {
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat registry plugin.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
      if (loadAbortRef.current === controller) {
        loadAbortRef.current = null;
      }
    }
  }, [isMock]);

  useEffect(() => {
    void loadData();
    return () => {
      loadAbortRef.current?.abort(createLifecycleAbortReason('PluginEcosystemView unmounted'));
      loadAbortRef.current = null;
    };
  }, [loadData]);

  const filteredPlugins = useMemo(() => {
    const list = snapshot?.plugins ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.commands.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [snapshot, searchQuery, categoryFilter]);

  const counts = useMemo(() => {
    const list = snapshot?.plugins ?? [];
    return {
      total: list.length,
      active: list.filter((p) => p.status === 'ACTIVE').length,
      disabled: list.filter((p) => p.status === 'DISABLED').length,
      error: list.filter((p) => p.status === 'ERROR' || p.status === 'INCOMPATIBLE').length,
    };
  }, [snapshot]);

  const handleToggle = async (plugin: PluginRuntimeRecord) => {
    setBusyId(plugin.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.togglePlugin(plugin.id, !plugin.enabled);
      setSnapshot(next);
      await onSyncConfigState();
      setNoticeMsg(
        `${plugin.name} ${!plugin.enabled ? (language === 'id' ? 'diaktifkan' : 'enabled') : language === 'id' ? 'dinonaktifkan' : 'disabled'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkToggle = async (enabled: boolean) => {
    setBusyId('__bulk__');
    setErrorMsg(null);
    try {
      const next = await controlApiClient.bulkTogglePlugins(enabled);
      setSnapshot(next);
      await onSyncConfigState();
      setNoticeMsg(
        enabled
          ? language === 'id'
            ? 'Semua plugin yang kompatibel diaktifkan.'
            : 'All compatible plugins enabled.'
          : language === 'id'
          ? 'Semua plugin dinonaktifkan.'
          : 'All plugins disabled.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan bulk toggle.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReload = async () => {
    setBusyId('__reload__');
    setErrorMsg(null);
    try {
      const next = await controlApiClient.reloadPluginRegistry();
      setSnapshot(next);
      setNoticeMsg(
        language === 'id'
          ? 'Folder plugins/ dipindai ulang.'
          : 'plugins/ directory reloaded.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal reload plugins/.');
    } finally {
      setBusyId(null);
    }
  };

  const loadEditingPluginBackups = useCallback(async (pluginId: string) => {
    try {
      const res = await controlApiClient.listPluginConfigBackups(pluginId);
      setEditingPluginBackups(res.backups ?? []);
    } catch {
      setEditingPluginBackups([]);
    }
  }, []);

  const handleSavePluginConfig = async () => {
    if (!editingPlugin) return;
    setBusyId(editingPlugin.id);
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(configJsonDraft) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Config JSON harus berupa object.');
      }
      const next = await controlApiClient.updatePluginConfig(editingPlugin.id, parsed);
      setSnapshot(next);
      setEditingPlugin(null);
      setNoticeMsg(`Config ${editingPlugin.name} diperbarui (backup otomatis dibuat).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Config JSON tidak valid.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePluginSnapshot = async () => {
    if (!editingPlugin) return;
    setBusyId(editingPlugin.id);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.createPluginConfigBackup(
        editingPlugin.id,
        'Manual snapshot dari Dashboard'
      );
      setSnapshot(res.snapshot);
      await loadEditingPluginBackups(editingPlugin.id);
      setNoticeMsg(`Snapshot config "${editingPlugin.name}" dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat snapshot config.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRollbackPluginBackup = async (backupId: string) => {
    if (!editingPlugin) return;
    setBusyId(editingPlugin.id);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.rollbackPluginConfig(editingPlugin.id, backupId);
      setSnapshot(next);
      const updated = next.plugins.find((p) => p.id === editingPlugin.id);
      if (updated) {
        setEditingPlugin(updated);
        setConfigJsonDraft(JSON.stringify(updated.config ?? {}, null, 2));
      }
      await loadEditingPluginBackups(editingPlugin.id);
      setNoticeMsg(`Config "${editingPlugin.name}" berhasil rollback ke snapshot.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal rollback config plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenReadme = async (plugin: PluginRuntimeRecord) => {
    setErrorMsg(null);
    try {
      const res = await controlApiClient.getPluginReadme(plugin.id);
      setReadmeModal({
        title: `${plugin.name} (${plugin.id} v${plugin.version})`,
        body: res.readme || plugin.description,
      });
    } catch {
      setReadmeModal({
        title: `${plugin.name} (${plugin.id} v${plugin.version})`,
        body: plugin.readme || plugin.description,
      });
    }
  };

  const handleValidateCustom = async () => {
    setBusyId('__validate__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const commands = customCommands
        .split(',')
        .map((c) => c.trim().replace(/^#/, ''))
        .filter(Boolean);
      const res = await controlApiClient.validateCustomPlugin({
        id: customId.trim(),
        commands,
        code: customCode,
        allowLegacyCjs: true,
      });
      setValidationResult(res);
      if (res.valid) {
        setNoticeMsg(`Validasi kode berhasil (${res.format}).`);
      } else {
        setErrorMsg(res.errors.join(' | '));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memvalidasi kode plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEditExternalSource = async (plugin: PluginRuntimeRecord) => {
    setBusyId(plugin.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const src = await controlApiClient.getCustomPluginSource(plugin.id);
      setCustomId(src.id);
      setCustomName(src.name);
      setCustomVersion(src.version);
      setCustomDescription(src.description);
      setCustomCommands(src.commands.join(', '));
      setCustomCode(src.code);
      setCustomConfigJson(src.configJson || '{}');
      setValidationResult(null);
      setTab('store');
      setNoticeMsg(`Sumber plugin "${src.id}" (${src.format}) dimuat ke editor.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat source plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptCustomRisk) {
      setErrorMsg(
        language === 'id'
          ? 'Centang persetujuan risiko Owner sebelum memasang kode plugin kustom.'
          : 'Confirm the Owner risk acknowledgment before installing custom plugin code.'
      );
      return;
    }
    setBusyId('__install__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const parsedCfg = customConfigJson.trim()
        ? (JSON.parse(customConfigJson) as Record<string, unknown>)
        : {};
      const commands = customCommands
        .split(',')
        .map((c) => c.trim().replace(/^#/, ''))
        .filter(Boolean);
      const val = await controlApiClient.validateCustomPlugin({
        id: customId.trim(),
        commands,
        code: customCode,
        allowLegacyCjs: true,
      });
      setValidationResult(val);
      if (!val.valid) {
        throw new Error(val.errors.join(' | '));
      }
      const next = await controlApiClient.installCustomPlugin({
        id: customId.trim(),
        name: customName.trim(),
        version: customVersion.trim() || '1.0.0',
        description: customDescription.trim(),
        commands,
        code: customCode,
        config: parsedCfg,
        acceptUntrustedRisk: true,
      });
      setSnapshot(next);
      setAcceptCustomRisk(false);
      await onSyncConfigState();
      setNoticeMsg(
        `Custom plugin "${customId.trim()}" (${val.format}) berhasil dipasang & disetujui Owner di plugins/${customId.trim()}/.`
      );
      setTab('manager');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memasang custom plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmApproveTrust = async () => {
    if (!approveRiskPlugin || !approveRiskChecked) return;
    const target = approveRiskPlugin;
    setBusyId(target.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.approvePluginForOwner(target.id, true);
      setSnapshot(next);
      setApproveRiskPlugin(null);
      setApproveRiskChecked(false);
      await onSyncConfigState();
      setNoticeMsg(`Plugin "${target.name}" disetujui Owner dan diaktifkan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyetujui plugin eksternal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeTrust = async (plugin: PluginRuntimeRecord) => {
    setBusyId(plugin.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.revokePluginApproval(plugin.id);
      setSnapshot(next);
      await onSyncConfigState();
      setNoticeMsg(`Persetujuan trust untuk "${plugin.name}" dicabut (fail-closed UNTRUSTED).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut persetujuan plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustom = async (plugin: PluginRuntimeRecord) => {
    setBusyId(plugin.id);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.removeCustomPlugin(plugin.id);
      setSnapshot(next);
      const store = await controlApiClient.getPluginStoreSnapshot().catch(() => null);
      if (store) setStoreSnapshot(store);
      setNoticeMsg(`Custom plugin ${plugin.id} dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallStorePlugin = async (item: PluginStoreItem) => {
    setBusyId(item.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.installStorePlugin(item.id);
      setSnapshot(res.registry);
      setStoreSnapshot(res.store);
      await onSyncConfigState();
      setNoticeMsg(
        item.updateAvailable
          ? `Plugin "${item.name}" berhasil diperbarui ke v${item.version}.`
          : `Plugin "${item.name}" v${item.version} berhasil dipasang & diaktifkan.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memasang plugin dari Store.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStorePlugin = async (item: PluginStoreItem) => {
    setBusyId(item.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.toggleStorePlugin(item.id, !item.enabled);
      setSnapshot(res.registry);
      setStoreSnapshot(res.store);
      await onSyncConfigState();
      setNoticeMsg(`${item.name} ${!item.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status plugin store.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmUninstallStore = async () => {
    if (!confirmUninstallItem) return;
    const item = confirmUninstallItem;
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.uninstallStorePlugin(item.id);
      setSnapshot(res.registry);
      setStoreSnapshot(res.store);
      setConfirmUninstallItem(null);
      await onSyncConfigState();
      setNoticeMsg(`Plugin "${item.name}" berhasil dicopot dari plugins/.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal uninstall plugin.');
    } finally {
      setBusyId(null);
    }
  };

  const getStatusBadge = (status: PluginRuntimeRecord['status']) => {
    if (status === 'ACTIVE') {
      return 'border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]';
    }
    if (status === 'ERROR') {
      return 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]';
    }
    if (status === 'INCOMPATIBLE') {
      return 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]';
    }
    return 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]';
  };

  const getTrustBadge = (trustLevel?: PluginRuntimeRecord['trustLevel']) => {
    if (trustLevel === 'BUILTIN' || trustLevel === 'BUNDLED_VERIFIED' || trustLevel === 'STORE_CATALOG_VERIFIED') {
      return 'border-[#10B981]/40 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]';
    }
    if (trustLevel === 'OWNER_APPROVED') {
      return 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]';
    }
    if (trustLevel === 'UNTRUSTED') {
      return 'border-[#F43F5E]/45 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]';
    }
    return 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]';
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          {language === 'id' ? 'Plugin Ecosystem (Backend Diperlukan)' : 'Plugin Ecosystem (Backend Required)'}
        </h2>
        <p className="mt-2 text-sm text-[var(--md-on-surface-variant)]">
          {language === 'id'
            ? 'Plugin Manager, folder plugins/, dan Developer Center berjalan langsung di server Node.js/Android host. Buka tanpa ?mock=1 untuk mengelola plugin nyata.'
            : 'Plugin Manager, plugins/ host, and Developer Center run on the Node.js/Android backend. Open without ?mock=1 to manage live plugins.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Blocks className="h-5 w-5 text-[var(--md-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
                {language === 'id' ? 'Plugin Ecosystem & Developer Center' : 'Plugin Ecosystem & Developer Center'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Semua plugin terintegrasi dengan ConfigManager, Command Router (#perintah), dan folder terbuka plugins/.'
                : 'All plugins share ConfigManager, Command Router, and open plugins/ folder discovery.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1">
            <button
              type="button"
              onClick={() => setTab('manager')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'manager' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Plugin Manager</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('catalog')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'catalog' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>Plugins Store ({storeSnapshot?.items.length ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('store')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'store' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Custom Developer' : 'Custom Developer'}</span>
            </button>
          </div>
        </div>

        {userRole !== 'ADMIN' && (
          <div className="mt-4 rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]">
            {language === 'id'
              ? 'Mode Baca: Instalasi, toggle, dan pengeditan kode plugin server-wide hanya tersedia untuk Owner (Admin Utama). Anda tetap dapat mengelola Auto-Responder, Scheduler, Automation Studio, Store, dan AI di bot Anda sendiri.'
              : 'Read-only view: Server-wide plugin installation, toggles, and custom code editing require Owner (Admin) role. You can still manage your own bot Auto-Responder, Scheduler, Automation, Store, and AI.'}
          </div>
        )}

        {/* Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">WA AGENT</p>
            <p className="mt-0.5 text-base font-bold text-[var(--md-on-surface)] tabular-nums">
              v{snapshot?.coreVersion ?? '1.0.0'}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">
              {language === 'id' ? 'Plugin Aktif' : 'Active Plugins'}
            </p>
            <p className="mt-0.5 text-base font-bold text-[var(--md-primary)] tabular-nums">
              {counts.active} / {counts.total}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Disabled</p>
            <p className="mt-0.5 text-base font-bold text-[var(--md-on-surface-variant)] tabular-nums">
              {counts.disabled}
            </p>
          </div>
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Error / Incompatible</p>
            <p className="mt-0.5 text-base font-bold text-[#9F1239] dark:text-[#FB7185] tabular-nums">
              {counts.error}
            </p>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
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

      {tab === 'manager' && (
        <>
          {/* Filter + Bulk Controls */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={language === 'id' ? 'Cari plugin, ID, atau #perintah…' : 'Search plugin, ID, or #command…'}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-3 text-sm text-[var(--md-on-surface)] placeholder-[#71717A] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as PluginCategory | 'ALL')}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleBulkToggle(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{language === 'id' ? 'Aktifkan Semua' : 'Enable All'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleBulkToggle(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>{language === 'id' ? 'Nonaktifkan Semua' : 'Disable All'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId !== null || loading}
                  onClick={() => void handleReload()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-[var(--md-primary)] ${loading ? 'animate-spin' : ''}`} />
                  <span>Reload plugins/</span>
                </button>
              </div>
            </div>

            {/* Plugin List */}
            <div className="mt-5 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {filteredPlugins.length === 0 ? (
                <div className="p-6 text-center text-sm text-[var(--md-on-surface-variant)]">
                  {language === 'id' ? 'Tidak ada plugin yang cocok.' : 'No matching plugins found.'}
                </div>
              ) : (
                filteredPlugins.map((plugin) => (
                  <div key={plugin.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                          {plugin.displayName || plugin.name}
                        </h3>
                        <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {plugin.id} · v{plugin.version}
                        </span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {plugin.category}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadge(
                            plugin.status
                          )}`}
                        >
                          {plugin.status}
                        </span>
                        {plugin.trustLevel && (
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${getTrustBadge(
                              plugin.trustLevel
                            )}`}
                          >
                            {plugin.trustLevel}
                          </span>
                        )}
                        {!plugin.isBuiltIn && (
                          <span className="rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                            {plugin.pluginSourceType === 'SINGLE_FILE'
                              ? 'SINGLE FILE plugins/*.js'
                              : 'FOLDER plugins/'}
                          </span>
                        )}
                        {plugin.access === 'OWNER' && (
                          <span className="rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                            OWNER ONLY
                          </span>
                        )}
                        {!plugin.isBuiltIn && plugin.pluginFormat === 'CJS_LEGACY' && (
                          <span className="rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                            LEGACY CJS ADAPTER
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[var(--md-on-surface-variant)]">{plugin.description}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--md-on-surface-variant)]">
                        <span>Author: {plugin.author || plugin.developer}</span>
                        <span>Compat: {plugin.compatibility || `>=${plugin.minCuyaraVersion}`}</span>
                        {plugin.codeSha256 && (
                          <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                            SHA-256: {plugin.codeSha256.slice(0, 12)}
                          </span>
                        )}
                        {plugin.commands.length > 0 && (
                          <span className="font-mono text-[var(--md-primary)]">
                            Cmd: {plugin.commands.map((c) => `#${c}`).join(', ')}
                          </span>
                        )}
                        {plugin.dependencies.length > 0 && (
                          <span className="font-mono">Deps: {plugin.dependencies.join(', ')}</span>
                        )}
                        <span className="font-mono text-[var(--md-on-surface)]">
                          Sandbox: {plugin.execCount ?? 0} exec · {plugin.timeoutCount ?? 0} timeout · avg {plugin.avgDurationMs ?? 0}ms (limit {plugin.executionTimeoutMs ?? 8000}ms)
                        </span>
                      </div>

                      {plugin.permissions && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">Permissions:</span>
                          {plugin.permissions.length === 0 ? (
                            <span className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                              NONE (FAIL-CLOSED)
                            </span>
                          ) : (
                            plugin.permissions.map((perm) => (
                              <span
                                key={`${plugin.id}-${perm}`}
                                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                              >
                                {perm}
                              </span>
                            ))
                          )}
                        </div>
                      )}

                      {plugin.compatibilityOk === false && plugin.compatibilityIssues && plugin.compatibilityIssues.length > 0 && (
                        <div className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                          Compatibility Diagnostic: {plugin.compatibilityIssues.join(' · ')}
                        </div>
                      )}

                      {plugin.lastError && (
                        <div className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                          Last Error ({plugin.errorCount}x): {plugin.lastError}
                        </div>
                      )}

                      {plugin.recentLogs && plugin.recentLogs.length > 0 && (
                        <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)] space-y-0.5">
                          <p className="text-[11px] font-semibold text-[var(--md-on-surface)]">Log Terbaru Plugin:</p>
                          {plugin.recentLogs.slice(0, 3).map((entry, idx) => (
                            <p key={`${plugin.id}-log-${idx}`} className="truncate">
                              {typeof entry === 'string' ? entry : `[${entry.level}] ${entry.message}`}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleOpenReadme(plugin)}
                        className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" />
                        <span>README</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlugin(plugin);
                          setConfigJsonDraft(JSON.stringify(plugin.config ?? {}, null, 2));
                          void loadEditingPluginBackups(plugin.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"
                      >
                        <Settings2 className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                        <span>Config</span>
                      </button>

                      {!plugin.isBuiltIn && userRole === 'ADMIN' && plugin.trustLevel === 'UNTRUSTED' && (
                        <button
                          type="button"
                          disabled={busyId === plugin.id}
                          onClick={() => {
                            setApproveRiskPlugin(plugin);
                            setApproveRiskChecked(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/55 bg-[#F59E0B]/15 px-2.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25 disabled:opacity-45"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>{language === 'id' ? 'Setujui Risiko' : 'Approve Risk'}</span>
                        </button>
                      )}

                      {!plugin.isBuiltIn && userRole === 'ADMIN' && plugin.trustLevel === 'OWNER_APPROVED' && (
                        <button
                          type="button"
                          disabled={busyId === plugin.id}
                          onClick={() => void handleRevokeTrust(plugin)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/20 disabled:opacity-45"
                        >
                          <span>{language === 'id' ? 'Cabut Trust' : 'Revoke Trust'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={
                          busyId === plugin.id ||
                          plugin.status === 'INCOMPATIBLE' ||
                          (!plugin.isBuiltIn && plugin.trustLevel === 'UNTRUSTED')
                        }
                        onClick={() => void handleToggle(plugin)}
                        className={`inline-flex min-w-[90px] items-center justify-center rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-45 ${
                          plugin.enabled
                            ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)] border border-[var(--md-primary)]/45'
                            : 'bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] border border-black/[0.08] dark:border-white/[0.08] hover:text-[var(--md-on-surface)]'
                        }`}
                      >
                        {plugin.enabled
                          ? language === 'id'
                            ? 'Aktif'
                            : 'Enabled'
                          : language === 'id'
                          ? 'Nonaktif'
                          : 'Disabled'}
                      </button>

                      {!plugin.isBuiltIn && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === plugin.id}
                            onClick={() => void handleEditExternalSource(plugin)}
                            className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"
                          >
                            <Code2 className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === plugin.id}
                            onClick={() => void handleDeleteCustom(plugin)}
                            aria-label={`Delete ${plugin.name}`}
                            className="inline-flex items-center justify-center rounded-md border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1.5 text-[#9F1239] dark:text-[#FB7185]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Config Editor Drawer */}
          {editingPlugin && (
            <section className="rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-surface-container)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Edit Config JSON · {editingPlugin.name} ({editingPlugin.id})
                </h3>
                <div className="flex items-center gap-2">
                  {userRole === 'ADMIN' && (
                    <button
                      type="button"
                      disabled={busyId === editingPlugin.id}
                      onClick={() => void handleCreatePluginSnapshot()}
                      className="rounded-md border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-50"
                    >
                      + Create Snapshot
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingPlugin(null)}
                    className="text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                  >
                    {language === 'id' ? 'Tutup' : 'Close'}
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={configJsonDraft}
                onChange={(e) => setConfigJsonDraft(e.target.value)}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPlugin(null)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  {language === 'id' ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={busyId === editingPlugin.id || userRole !== 'ADMIN'}
                  onClick={() => void handleSavePluginConfig()}
                  className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  {language === 'id' ? 'Simpan Config Plugin' : 'Save Plugin Config'}
                </button>
              </div>

              <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                  Backup Snapshot & Rollback Config ({editingPluginBackups.length})
                </p>
                {editingPluginBackups.length === 0 ? (
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Belum ada snapshot tersimpan untuk plugin ini. Perubahan config akan otomatis membuat snapshot sebelum disimpan.
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 text-xs">
                    {editingPluginBackups.map((bk) => (
                      <div key={bk.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-[var(--md-primary)]">{bk.id}</span>{' '}
                          <span className="text-[var(--md-on-surface)]">{bk.reason}</span>{' '}
                          <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                            ({formatIndonesianTimeOnly(bk.createdAtMs)})
                          </span>
                        </div>
                        {userRole === 'ADMIN' && (
                          <button
                            type="button"
                            disabled={busyId === editingPlugin.id}
                            onClick={() => void handleRollbackPluginBackup(bk.id)}
                            className="rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/20 disabled:opacity-50"
                          >
                            Rollback
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Plugin Lifecycle History */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <History className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                {language === 'id' ? 'Riwayat Aktivitas Plugin' : 'Plugin Lifecycle History'}
              </h3>
            </div>
            <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] text-xs">
              {(snapshot?.history ?? []).slice(0, 25).map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 text-[var(--md-primary)]">
                      {h.action}
                    </span>
                    <span className="font-mono text-[var(--md-on-surface)]">{h.pluginId}</span>
                    <span className="text-[var(--md-on-surface-variant)] truncate">{h.detail}</span>
                  </div>
                  <span className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                    {formatIndonesianTimeOnly(h.timestampMs)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === 'catalog' && (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                CUYARA Official Plugins Store
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Pasang, update, nonaktifkan, atau uninstall plugin terverifikasi ke folder terbuka <code className="font-mono text-[var(--md-primary)]">plugins/</code>.
              </p>
            </div>
            <select
              value={storeCategory}
              onChange={(e) => setStoreCategory(e.target.value as PluginStoreCategory | 'ALL')}
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs text-[var(--md-on-surface)]"
            >
              {STORE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  Kategori: {cat}
                </option>
              ))}
            </select>
          </div>

          {storeSnapshot?.securityNotice && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{storeSnapshot.securityNotice}</span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {(storeSnapshot?.items ?? [])
              .filter((item) => storeCategory === 'ALL' || item.category === storeCategory)
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">{item.name}</h4>
                        <span className="font-mono text-[11px] text-[var(--md-primary)]">v{item.version}</span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {item.category}
                        </span>
                      </div>
                      {item.updateAvailable && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-2 py-0.5 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]">
                          <ArrowUpCircle className="h-3 w-3" />
                          <span>Update dari v{item.installedVersion}</span>
                        </span>
                      )}
                      {item.installed && !item.updateAvailable && (
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            item.enabled
                              ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          {item.enabled ? 'TERPASANG · AKTIF' : 'TERPASANG · NONAKTIF'}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[var(--md-on-surface-variant)]">{item.description}</p>

                    <div className="space-y-1 text-[11px] text-[var(--md-on-surface-variant)]">
                      <p>
                        Author: <span className="text-[var(--md-on-surface)]">{item.author}</span> · Min Core: v{item.minCuyaraVersion}
                      </p>
                      <p className="font-mono">
                        Perintah: {item.commands.map((c) => `#${c}`).join(', ')}
                      </p>
                      <p className="font-mono text-[11px]">
                        Izin: {item.permissions.join(', ')}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-variant)]/90">Changelog: {item.changelog}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setReadmeModal({
                          title: `${item.name} (v${item.version})`,
                          body: item.readme,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" />
                      <span>Docs</span>
                    </button>

                    {!item.installed || item.updateAvailable ? (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleInstallStorePlugin(item)}
                        className="inline-flex items-center gap-1.5 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{item.updateAvailable ? 'Update Plugin' : 'Install'}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleToggleStorePlugin(item)}
                          className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                            item.enabled
                              ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]'
                          }`}
                        >
                          {item.enabled ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => setConfirmUninstallItem(item)}
                          className="ml-auto inline-flex items-center gap-1 rounded border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Uninstall</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {tab === 'store' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Install Custom Plugin Form */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <FolderPlus className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                {language === 'id' ? 'Pasang Plugin Kustom ke plugins/' : 'Install Custom Plugin to plugins/'}
              </h3>
            </div>

            <form onSubmit={(e) => void handleInstallCustom(e)} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Plugin ID (slug)</label>
                  <input
                    type="text"
                    required
                    value={customId}
                    onChange={(e) => setCustomId(e.target.value)}
                    placeholder="custom-ping"
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Version</label>
                  <input
                    type="text"
                    value={customVersion}
                    onChange={(e) => setCustomVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Plugin Name</label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Commands (comma)</label>
                  <input
                    type="text"
                    value={customCommands}
                    onChange={(e) => setCustomCommands(e.target.value)}
                    placeholder="pingcustom, cek"
                    className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Description</label>
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">
                    index.js (ES Module — export default function initPlugin(api))
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomCode(DEFAULT_CUSTOM_PLUGIN_CODE);
                      setValidationResult(null);
                    }}
                    className="text-[11px] font-medium text-[var(--md-primary)] hover:underline"
                  >
                    Reset Template ESM
                  </button>
                </div>
                <textarea
                  rows={9}
                  required
                  value={customCode}
                  onChange={(e) => {
                    setCustomCode(e.target.value);
                    setValidationResult(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>

              {validationResult && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
                    validationResult.valid
                      ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                      : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                  }`}
                >
                  <p className="font-mono font-semibold">
                    {validationResult.valid
                      ? `VALID (${validationResult.format})`
                      : `INVALID (${validationResult.format})`}
                  </p>
                  {validationResult.errors.map((err, idx) => (
                    <p key={idx}>{err}</p>
                  ))}
                  {validationResult.warnings.map((w, idx) => (
                    <p key={idx} className="text-[#92400E] dark:text-[#FBBF24]">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">config.json</label>
                <textarea
                  rows={3}
                  value={customConfigJson}
                  onChange={(e) => setCustomConfigJson(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptCustomRisk}
                  onChange={(e) => setAcceptCustomRisk(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--md-primary)]"
                />
                <span>
                  {language === 'id'
                    ? 'Saya memahami kode plugin kustom berjalan di dalam proses Node.js yang sama (node:vm/import() bukan sandbox OS/V8 terisolasi) dan menyetujui eksekusinya sebagai Owner.'
                    : 'I understand custom plugin code runs inside the same Node.js process (node:vm/import() is not an isolated OS/V8 sandbox) and explicitly approve execution as Owner.'}
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleValidateCustom()}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
                >
                  {language === 'id' ? 'Validasi Kode' : 'Validate Code'}
                </button>
                <button
                  type="submit"
                  disabled={busyId !== null || !acceptCustomRisk}
                  className="flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  {language === 'id' ? 'Pasang & Muat Plugin ke Runtime' : 'Install & Load Plugin'}
                </button>
              </div>
            </form>
          </section>

          {/* Developer Documentation */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <BookOpen className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                docs/PLUGIN_DEVELOPER_GUIDE.md
              </h3>
            </div>
            <pre className="mt-4 max-h-[480px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">
              {devGuideText || 'Memuat dokumentasi developer plugin...'}
            </pre>
          </section>
        </div>
      )}

      {/* Uninstall Store Plugin Confirmation */}
      {confirmUninstallItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F43F5E]/50 bg-[var(--md-surface-container)] p-5 space-y-4">
            <h4 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Uninstall "{confirmUninstallItem.name}"?
            </h4>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Plugin akan dinonaktifkan, command-nya dilepas dari Command Router, dan direktori{' '}
              <code className="font-mono text-[var(--md-primary)]">plugins/{confirmUninstallItem.id}/</code> akan dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmUninstallItem(null)}
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmUninstallStore()}
                className="rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[#FB7185] hover:text-[var(--md-surface-dim)]"
              >
                Ya, Uninstall
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner Risk Approval Modal for UNTRUSTED External Plugins */}
      {approveRiskPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F59E0B]/50 bg-[var(--md-surface-container)] p-5 space-y-4">
            <h4 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              {language === 'id'
                ? `Setujui Eksekusi Plugin "${approveRiskPlugin.name}"?`
                : `Approve External Plugin "${approveRiskPlugin.name}"?`}
            </h4>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Plugin ini berstatus <code className="font-mono text-[#9F1239] dark:text-[#FB7185]">UNTRUSTED</code> (kode lokal atau pihak ketiga tidak cocok dengan katalog resmi CUYARA Store). Karena <code className="font-mono text-[var(--md-primary)]">node:vm</code> dan <code className="font-mono text-[var(--md-primary)]">import()</code> berjalan di dalam proses host yang sama, hanya setujui plugin yang kodenya telah Anda audit.
            </p>
            {approveRiskPlugin.codeSha256 && (
              <p className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-primary)] break-all">
                SHA-256: {approveRiskPlugin.codeSha256}
              </p>
            )}
            <label className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24] cursor-pointer">
              <input
                type="checkbox"
                checked={approveRiskChecked}
                onChange={(e) => setApproveRiskChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--md-primary)]"
              />
              <span>
                {language === 'id'
                  ? 'Saya telah memeriksa kode plugin ini dan menyetujui risikonya sebagai Owner.'
                  : 'I have reviewed this plugin code and accept the execution risk as Owner.'}
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setApproveRiskPlugin(null);
                  setApproveRiskChecked(false);
                }}
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!approveRiskChecked || busyId === approveRiskPlugin.id}
                onClick={() => void handleConfirmApproveTrust()}
                className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[var(--md-surface-dim)] hover:bg-[#FBBF24] disabled:opacity-45"
              >
                {language === 'id' ? 'Setujui & Aktifkan' : 'Approve & Enable'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* README Modal */}
      {readmeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <h4 className="font-display text-base font-bold text-[var(--md-on-surface)]">{readmeModal.title}</h4>
              <button
                type="button"
                onClick={() => setReadmeModal(null)}
                className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                {language === 'id' ? 'Tutup' : 'Close'}
              </button>
            </div>
            <pre className="mt-3 max-h-[60vh] overflow-y-auto whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 font-mono text-xs text-[var(--md-on-surface-variant)]">
              {readmeModal.body}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
