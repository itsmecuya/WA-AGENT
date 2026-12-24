import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { It as Power, N as controlApiClient, Ot as ShieldAlert, Pt as RefreshCw, c as formatIndonesianTimeOnly, cn as Download, gn as Blocks, hn as BookOpen, jt as Search, xt as Store } from "./index-C9LcbYVl.js";
import { J as isLifecycleAbortError, R as StaleBotContextError, W as createLifecycleAbortReason } from "./apiBase-BYb2wMRv.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as CodeXml } from "./code-xml-Dkuxh3jG.js";
import { t as History } from "./history-D8kItT7e.js";
import { t as Layers } from "./layers-ArHDLAeI.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CircleArrowUp = createLucideIcon("circle-arrow-up", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "m16 12-4-4-4 4",
		key: "177agl"
	}],
	["path", {
		d: "M12 16V8",
		key: "1sbj14"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FolderPlus = createLucideIcon("folder-plus", [
	["path", {
		d: "M12 10v6",
		key: "1bos4e"
	}],
	["path", {
		d: "M9 13h6",
		key: "1uhe8q"
	}],
	["path", {
		d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
		key: "1kt360"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PowerOff = createLucideIcon("power-off", [
	["path", {
		d: "M18.36 6.64A9 9 0 0 1 20.77 15",
		key: "dxknvb"
	}],
	["path", {
		d: "M6.16 6.16a9 9 0 1 0 12.68 12.68",
		key: "1x7qb5"
	}],
	["path", {
		d: "M12 2v4",
		key: "3427ic"
	}],
	["path", {
		d: "m2 2 20 20",
		key: "1ooewy"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Settings2 = createLucideIcon("settings-2", [
	["path", {
		d: "M14 17H5",
		key: "gfn3mx"
	}],
	["path", {
		d: "M19 7h-9",
		key: "6i9tg"
	}],
	["circle", {
		cx: "17",
		cy: "17",
		r: "3",
		key: "18b49y"
	}],
	["circle", {
		cx: "7",
		cy: "7",
		r: "3",
		key: "dfmy0x"
	}]
]);
// src/components/PluginEcosystemView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var STORE_CATEGORIES = [
	"ALL",
	"AUTOMATION",
	"UTILITY",
	"SECURITY",
	"MODERATION",
	"SYSTEM",
	"INTEGRATION"
];
var CATEGORIES = [
	"ALL",
	"CORE",
	"STORY",
	"SECURITY",
	"MEDIA",
	"AUTOMATION",
	"GROUP",
	"INTEGRATION",
	"AI",
	"CUSTOM"
];
var DEFAULT_CUSTOM_PLUGIN_CODE = `export default function initPlugin(api) {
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
var PluginEcosystemView = ({ language, isMock, userRole = "ADMIN", onSyncConfigState }) => {
	const [tab, setTab] = import_react.useState("manager");
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [storeSnapshot, setStoreSnapshot] = import_react.useState(null);
	const [storeCategory, setStoreCategory] = import_react.useState("ALL");
	const [confirmUninstallItem, setConfirmUninstallItem] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(false);
	const [busyId, setBusyId] = import_react.useState(null);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [searchQuery, setSearchQuery] = import_react.useState("");
	const [categoryFilter, setCategoryFilter] = import_react.useState("ALL");
	const [editingPlugin, setEditingPlugin] = import_react.useState(null);
	const [configJsonDraft, setConfigJsonDraft] = import_react.useState("{}");
	const [editingPluginBackups, setEditingPluginBackups] = import_react.useState([]);
	const [readmeModal, setReadmeModal] = import_react.useState(null);
	const [devGuideText, setDevGuideText] = import_react.useState("");
	const [customId, setCustomId] = import_react.useState("custom-ping");
	const [customName, setCustomName] = import_react.useState("Custom Ping");
	const [customVersion, setCustomVersion] = import_react.useState("1.0.0");
	const [customDescription, setCustomDescription] = import_react.useState("Contoh plugin kustom dari Developer Center.");
	const [customCommands, setCustomCommands] = import_react.useState("pingcustom");
	const [customCode, setCustomCode] = import_react.useState(DEFAULT_CUSTOM_PLUGIN_CODE);
	const [customConfigJson, setCustomConfigJson] = import_react.useState("{\n  \"prefix\": \"!\"\n}");
	const [acceptCustomRisk, setAcceptCustomRisk] = import_react.useState(false);
	const [approveRiskPlugin, setApproveRiskPlugin] = import_react.useState(null);
	const [approveRiskChecked, setApproveRiskChecked] = import_react.useState(false);
	const [validationResult, setValidationResult] = import_react.useState(null);
	const loadAbortRef = import_react.useRef(null);
	const loadData = import_react.useCallback(async () => {
		if (isMock) return;
		loadAbortRef.current?.abort(createLifecycleAbortReason("Superseded by newer PluginEcosystemView refresh"));
		const controller = new AbortController();
		loadAbortRef.current = controller;
		setLoading(true);
		setErrorMsg(null);
		try {
			const [reg, store, guide] = await Promise.all([
				controlApiClient.getPluginRegistry({ signal: controller.signal }),
				controlApiClient.getPluginStoreSnapshot().catch(() => null),
				controlApiClient.getPluginGuideDoc().catch(() => ({ content: "" }))
			]);
			if (controller.signal.aborted) return;
			setSnapshot(reg);
			if (store) setStoreSnapshot(store);
			if (guide.content) setDevGuideText(guide.content);
		} catch (err) {
			if (controller.signal.aborted || isLifecycleAbortError(err) || err instanceof StaleBotContextError) return;
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat registry plugin.");
		} finally {
			if (!controller.signal.aborted) setLoading(false);
			if (loadAbortRef.current === controller) loadAbortRef.current = null;
		}
	}, [isMock]);
	import_react.useEffect(() => {
		loadData();
		return () => {
			loadAbortRef.current?.abort(createLifecycleAbortReason("PluginEcosystemView unmounted"));
			loadAbortRef.current = null;
		};
	}, [loadData]);
	const filteredPlugins = import_react.useMemo(() => {
		const list = snapshot?.plugins ?? [];
		const q = searchQuery.trim().toLowerCase();
		return list.filter((p) => {
			if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
			if (!q) return true;
			return p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.commands.some((c) => c.toLowerCase().includes(q));
		});
	}, [
		snapshot,
		searchQuery,
		categoryFilter
	]);
	const counts = import_react.useMemo(() => {
		const list = snapshot?.plugins ?? [];
		return {
			total: list.length,
			active: list.filter((p) => p.status === "ACTIVE").length,
			disabled: list.filter((p) => p.status === "DISABLED").length,
			error: list.filter((p) => p.status === "ERROR" || p.status === "INCOMPATIBLE").length
		};
	}, [snapshot]);
	const handleToggle = async (plugin) => {
		setBusyId(plugin.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = await controlApiClient.togglePlugin(plugin.id, !plugin.enabled);
			setSnapshot(next);
			await onSyncConfigState();
			setNoticeMsg(`${plugin.name} ${!plugin.enabled ? language === "id" ? "diaktifkan" : "enabled" : language === "id" ? "dinonaktifkan" : "disabled"}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleBulkToggle = async (enabled) => {
		setBusyId("__bulk__");
		setErrorMsg(null);
		try {
			const next = await controlApiClient.bulkTogglePlugins(enabled);
			setSnapshot(next);
			await onSyncConfigState();
			setNoticeMsg(enabled ? language === "id" ? "Semua plugin yang kompatibel diaktifkan." : "All compatible plugins enabled." : language === "id" ? "Semua plugin dinonaktifkan." : "All plugins disabled.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan bulk toggle.");
		} finally {
			setBusyId(null);
		}
	};
	const handleReload = async () => {
		setBusyId("__reload__");
		setErrorMsg(null);
		try {
			const next = await controlApiClient.reloadPluginRegistry();
			setSnapshot(next);
			setNoticeMsg(language === "id" ? "Folder plugins/ dipindai ulang." : "plugins/ directory reloaded.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal reload plugins/.");
		} finally {
			setBusyId(null);
		}
	};
	const loadEditingPluginBackups = import_react.useCallback(async (pluginId) => {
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
			const parsed = JSON.parse(configJsonDraft);
			if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Config JSON harus berupa object.");
			const next = await controlApiClient.updatePluginConfig(editingPlugin.id, parsed);
			setSnapshot(next);
			setEditingPlugin(null);
			setNoticeMsg(`Config ${editingPlugin.name} diperbarui (backup otomatis dibuat).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Config JSON tidak valid.");
		} finally {
			setBusyId(null);
		}
	};
	const handleCreatePluginSnapshot = async () => {
		if (!editingPlugin) return;
		setBusyId(editingPlugin.id);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.createPluginConfigBackup(editingPlugin.id, "Manual snapshot dari Dashboard");
			setSnapshot(res.snapshot);
			await loadEditingPluginBackups(editingPlugin.id);
			setNoticeMsg(`Snapshot config "${editingPlugin.name}" dibuat.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat snapshot config.");
		} finally {
			setBusyId(null);
		}
	};
	const handleRollbackPluginBackup = async (backupId) => {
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
			setErrorMsg(err instanceof Error ? err.message : "Gagal rollback config plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleOpenReadme = async (plugin) => {
		setErrorMsg(null);
		try {
			const res = await controlApiClient.getPluginReadme(plugin.id);
			setReadmeModal({
				title: `${plugin.name} (${plugin.id} v${plugin.version})`,
				body: res.readme || plugin.description
			});
		} catch {
			setReadmeModal({
				title: `${plugin.name} (${plugin.id} v${plugin.version})`,
				body: plugin.readme || plugin.description
			});
		}
	};
	const handleValidateCustom = async () => {
		setBusyId("__validate__");
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const commands = customCommands.split(",").map((c) => c.trim().replace(/^#/, "")).filter(Boolean);
			const res = await controlApiClient.validateCustomPlugin({
				id: customId.trim(),
				commands,
				code: customCode,
				allowLegacyCjs: true
			});
			setValidationResult(res);
			if (res.valid) setNoticeMsg(`Validasi kode berhasil (${res.format}).`);
			else setErrorMsg(res.errors.join(" | "));
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memvalidasi kode plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleEditExternalSource = async (plugin) => {
		setBusyId(plugin.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const src = await controlApiClient.getCustomPluginSource(plugin.id);
			setCustomId(src.id);
			setCustomName(src.name);
			setCustomVersion(src.version);
			setCustomDescription(src.description);
			setCustomCommands(src.commands.join(", "));
			setCustomCode(src.code);
			setCustomConfigJson(src.configJson || "{}");
			setValidationResult(null);
			setTab("store");
			setNoticeMsg(`Sumber plugin "${src.id}" (${src.format}) dimuat ke editor.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat source plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleInstallCustom = async (e) => {
		e.preventDefault();
		if (!acceptCustomRisk) {
			setErrorMsg(language === "id" ? "Centang persetujuan risiko Owner sebelum memasang kode plugin kustom." : "Confirm the Owner risk acknowledgment before installing custom plugin code.");
			return;
		}
		setBusyId("__install__");
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const parsedCfg = customConfigJson.trim() ? JSON.parse(customConfigJson) : {};
			const commands = customCommands.split(",").map((c) => c.trim().replace(/^#/, "")).filter(Boolean);
			const val = await controlApiClient.validateCustomPlugin({
				id: customId.trim(),
				commands,
				code: customCode,
				allowLegacyCjs: true
			});
			setValidationResult(val);
			if (!val.valid) throw new Error(val.errors.join(" | "));
			const next = await controlApiClient.installCustomPlugin({
				id: customId.trim(),
				name: customName.trim(),
				version: customVersion.trim() || "1.0.0",
				description: customDescription.trim(),
				commands,
				code: customCode,
				config: parsedCfg,
				acceptUntrustedRisk: true
			});
			setSnapshot(next);
			setAcceptCustomRisk(false);
			await onSyncConfigState();
			setNoticeMsg(`Custom plugin "${customId.trim()}" (${val.format}) berhasil dipasang & disetujui Owner di plugins/${customId.trim()}/.`);
			setTab("manager");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memasang custom plugin.");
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
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyetujui plugin eksternal.");
		} finally {
			setBusyId(null);
		}
	};
	const handleRevokeTrust = async (plugin) => {
		setBusyId(plugin.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = await controlApiClient.revokePluginApproval(plugin.id);
			setSnapshot(next);
			await onSyncConfigState();
			setNoticeMsg(`Persetujuan trust untuk "${plugin.name}" dicabut (fail-closed UNTRUSTED).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut persetujuan plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleDeleteCustom = async (plugin) => {
		setBusyId(plugin.id);
		setErrorMsg(null);
		try {
			const next = await controlApiClient.removeCustomPlugin(plugin.id);
			setSnapshot(next);
			const store = await controlApiClient.getPluginStoreSnapshot().catch(() => null);
			if (store) setStoreSnapshot(store);
			setNoticeMsg(`Custom plugin ${plugin.id} dihapus.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const handleInstallStorePlugin = async (item) => {
		setBusyId(item.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.installStorePlugin(item.id);
			setSnapshot(res.registry);
			setStoreSnapshot(res.store);
			await onSyncConfigState();
			setNoticeMsg(item.updateAvailable ? `Plugin "${item.name}" berhasil diperbarui ke v${item.version}.` : `Plugin "${item.name}" v${item.version} berhasil dipasang & diaktifkan.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memasang plugin dari Store.");
		} finally {
			setBusyId(null);
		}
	};
	const handleToggleStorePlugin = async (item) => {
		setBusyId(item.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.toggleStorePlugin(item.id, !item.enabled);
			setSnapshot(res.registry);
			setStoreSnapshot(res.store);
			await onSyncConfigState();
			setNoticeMsg(`${item.name} ${!item.enabled ? "diaktifkan" : "dinonaktifkan"}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status plugin store.");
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
			setErrorMsg(err instanceof Error ? err.message : "Gagal uninstall plugin.");
		} finally {
			setBusyId(null);
		}
	};
	const getStatusBadge = (status) => {
		if (status === "ACTIVE") return "border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]";
		if (status === "ERROR") return "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]";
		if (status === "INCOMPATIBLE") return "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]";
		return "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]";
	};
	const getTrustBadge = (trustLevel) => {
		if (trustLevel === "BUILTIN" || trustLevel === "BUNDLED_VERIFIED" || trustLevel === "STORE_CATALOG_VERIFIED") return "border-[#10B981]/40 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]";
		if (trustLevel === "OWNER_APPROVED") return "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]";
		if (trustLevel === "UNTRUSTED") return "border-[#F43F5E]/45 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]";
		return "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]";
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: language === "id" ? "Plugin Ecosystem (Backend Diperlukan)" : "Plugin Ecosystem (Backend Required)"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "mt-2 text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Plugin Manager, folder plugins/, dan Developer Center berjalan langsung di server Node.js/Android host. Buka tanpa ?mock=1 untuk mengelola plugin nyata." : "Plugin Manager, plugins/ host, and Developer Center run on the Node.js/Android backend. Open without ?mock=1 to manage live plugins."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Blocks, {
								className: "h-5 w-5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-xl font-extrabold text-[var(--md-on-surface)]",
								children: language === "id" ? "Plugin Ecosystem & Developer Center" : "Plugin Ecosystem & Developer Center"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
							children: language === "id" ? "Semua plugin terintegrasi dengan ConfigManager, Command Router (#perintah), dan folder terbuka plugins/." : "All plugins share ConfigManager, Command Router, and open plugins/ folder discovery."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("manager"),
									className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${tab === "manager" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Layers, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Plugin Manager" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("catalog"),
									className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${tab === "catalog" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Store, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Plugins Store (",
										storeSnapshot?.items.length ?? 0,
										")"
									] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("store"),
									className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${tab === "store" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CodeXml, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Custom Developer" : "Custom Developer" })]
								})
							]
						})]
					}),
					userRole !== "ADMIN" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-4 rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]",
						children: language === "id" ? "Mode Baca: Instalasi, toggle, dan pengeditan kode plugin server-wide hanya tersedia untuk Owner (Admin Utama). Anda tetap dapat mengelola Auto-Responder, Scheduler, Automation Studio, Store, dan AI di bot Anda sendiri." : "Read-only view: Server-wide plugin installation, toggles, and custom code editing require Owner (Admin) role. You can still manage your own bot Auto-Responder, Scheduler, Automation, Store, and AI."
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "CUYARA Core"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-0.5 text-base font-bold text-[var(--md-on-surface)] tabular-nums",
									children: ["v", snapshot?.coreVersion ?? "1.0.0"]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: language === "id" ? "Plugin Aktif" : "Active Plugins"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-0.5 text-base font-bold text-[var(--md-primary)] tabular-nums",
									children: [
										counts.active,
										" / ",
										counts.total
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Disabled"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-base font-bold text-[var(--md-on-surface-variant)] tabular-nums",
									children: counts.disabled
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Error / Incompatible"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-base font-bold text-[#9F1239] dark:text-[#FB7185] tabular-nums",
									children: counts.error
								})]
							})
						]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${errorMsg ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
					})
				]
			}),
			tab === "manager" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative flex-1 min-w-[200px]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: searchQuery,
									onChange: (e) => setSearchQuery(e.target.value),
									placeholder: language === "id" ? "Cari plugin, ID, atau #perintah…" : "Search plugin, ID, or #command…",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-3 text-sm text-[var(--md-on-surface)] placeholder-[#71717A] focus:border-[var(--md-primary)] focus:outline-none"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
								value: categoryFilter,
								onChange: (e) => setCategoryFilter(e.target.value),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
								children: CATEGORIES.map((cat) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: cat,
									children: cat
								}, cat))
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busyId !== null,
									onClick: () => void handleBulkToggle(true),
									className: "inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Power, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Aktifkan Semua" : "Enable All" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busyId !== null,
									onClick: () => void handleBulkToggle(false),
									className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(PowerOff, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Nonaktifkan Semua" : "Disable All" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busyId !== null || loading,
									onClick: () => void handleReload(),
									className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 text-[var(--md-primary)] ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Reload plugins/" })]
								})
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-5 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
						children: filteredPlugins.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "p-6 text-center text-sm text-[var(--md-on-surface-variant)]",
							children: language === "id" ? "Tidak ada plugin yang cocok." : "No matching plugins found."
						}) : filteredPlugins.map((plugin) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 flex-1 space-y-1.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
												children: plugin.displayName || plugin.name
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													plugin.id,
													" · v",
													plugin.version
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: plugin.category
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadge(plugin.status)}`,
												children: plugin.status
											}),
											plugin.trustLevel && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-2 py-0.5 text-[11px] font-semibold ${getTrustBadge(plugin.trustLevel)}`,
												children: plugin.trustLevel
											}),
											!plugin.isBuiltIn && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
												children: plugin.pluginSourceType === "SINGLE_FILE" ? "SINGLE FILE plugins/*.js" : "FOLDER plugins/"
											}),
											plugin.access === "OWNER" && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
												children: "OWNER ONLY"
											}),
											!plugin.isBuiltIn && plugin.pluginFormat === "CJS_LEGACY" && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
												children: "LEGACY CJS ADAPTER"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: plugin.description
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Author: ", plugin.author || plugin.developer] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Compat: ", plugin.compatibility || `>=${plugin.minCuyaraVersion}`] }),
											plugin.codeSha256 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: ["SHA-256: ", plugin.codeSha256.slice(0, 12)]
											}),
											plugin.commands.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[var(--md-primary)]",
												children: ["Cmd: ", plugin.commands.map((c) => `#${c}`).join(", ")]
											}),
											plugin.dependencies.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono",
												children: ["Deps: ", plugin.dependencies.join(", ")]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[var(--md-on-surface)]",
												children: [
													"Sandbox: ",
													plugin.execCount ?? 0,
													" exec · ",
													plugin.timeoutCount ?? 0,
													" timeout · avg ",
													plugin.avgDurationMs ?? 0,
													"ms (limit ",
													plugin.executionTimeoutMs ?? 8e3,
													"ms)"
												]
											})
										]
									}),
									plugin.permissions && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Permissions:"
										}), plugin.permissions.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]",
											children: "NONE (FAIL-CLOSED)"
										}) : plugin.permissions.map((perm) => /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
											children: perm
										}, `${plugin.id}-${perm}`))]
									}),
									plugin.compatibilityOk === false && plugin.compatibilityIssues && plugin.compatibilityIssues.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
										children: ["Compatibility Diagnostic: ", plugin.compatibilityIssues.join(" · ")]
									}),
									plugin.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]",
										children: [
											"Last Error (",
											plugin.errorCount,
											"x): ",
											plugin.lastError
										]
									}),
									plugin.recentLogs && plugin.recentLogs.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)] space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] font-semibold text-[var(--md-on-surface)]",
											children: "Log Terbaru Plugin:"
										}), plugin.recentLogs.slice(0, 3).map((entry, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "truncate",
											children: typeof entry === "string" ? entry : `[${entry.level}] ${entry.message}`
										}, `${plugin.id}-log-${idx}`))]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2 shrink-0",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => void handleOpenReadme(plugin),
										className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, { className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "README" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => {
											setEditingPlugin(plugin);
											setConfigJsonDraft(JSON.stringify(plugin.config ?? {}, null, 2));
											loadEditingPluginBackups(plugin.id);
										},
										className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Settings2, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Config" })]
									}),
									!plugin.isBuiltIn && userRole === "ADMIN" && plugin.trustLevel === "UNTRUSTED" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busyId === plugin.id,
										onClick: () => {
											setApproveRiskPlugin(plugin);
											setApproveRiskChecked(false);
										},
										className: "inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/55 bg-[#F59E0B]/15 px-2.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25 disabled:opacity-45",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Setujui Risiko" : "Approve Risk" })]
									}),
									!plugin.isBuiltIn && userRole === "ADMIN" && plugin.trustLevel === "OWNER_APPROVED" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busyId === plugin.id,
										onClick: () => void handleRevokeTrust(plugin),
										className: "inline-flex items-center gap-1 rounded-md border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/20 disabled:opacity-45",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Cabut Trust" : "Revoke Trust" })
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busyId === plugin.id || plugin.status === "INCOMPATIBLE" || !plugin.isBuiltIn && plugin.trustLevel === "UNTRUSTED",
										onClick: () => void handleToggle(plugin),
										className: `inline-flex min-w-[90px] items-center justify-center rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-45 ${plugin.enabled ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)] border border-[var(--md-primary)]/45" : "bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] border border-black/[0.08] dark:border-white/[0.08] hover:text-[var(--md-on-surface)]"}`,
										children: plugin.enabled ? language === "id" ? "Aktif" : "Enabled" : language === "id" ? "Nonaktif" : "Disabled"
									}),
									!plugin.isBuiltIn && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busyId === plugin.id,
										onClick: () => void handleEditExternalSource(plugin),
										className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(CodeXml, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Edit" })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busyId === plugin.id,
										onClick: () => void handleDeleteCustom(plugin),
										"aria-label": `Delete ${plugin.name}`,
										className: "inline-flex items-center justify-center rounded-md border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1.5 text-[#9F1239] dark:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
									})] })
								]
							})]
						}, plugin.id))
					})]
				}),
				editingPlugin && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Edit Config JSON · ",
									editingPlugin.name,
									" (",
									editingPlugin.id,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [userRole === "ADMIN" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busyId === editingPlugin.id,
									onClick: () => void handleCreatePluginSnapshot(),
									className: "rounded-md border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-50",
									children: "+ Create Snapshot"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setEditingPlugin(null),
									className: "text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: language === "id" ? "Tutup" : "Close"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
							rows: 7,
							value: configJsonDraft,
							onChange: (e) => setConfigJsonDraft(e.target.value),
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setEditingPlugin(null),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: language === "id" ? "Batal" : "Cancel"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: busyId === editingPlugin.id || userRole !== "ADMIN",
								onClick: () => void handleSavePluginConfig(),
								className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: language === "id" ? "Simpan Config Plugin" : "Save Plugin Config"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border-t border-black/[0.08] dark:border-white/[0.08] pt-3 space-y-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs font-semibold text-[var(--md-on-surface)]",
								children: [
									"Backup Snapshot & Rollback Config (",
									editingPluginBackups.length,
									")"
								]
							}), editingPluginBackups.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Belum ada snapshot tersimpan untuk plugin ini. Perubahan config akan otomatis membuat snapshot sebelum disimpan."
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-40 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 text-xs",
								children: editingPluginBackups.map((bk) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: bk.id
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-on-surface)]",
												children: bk.reason
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													"(",
													formatIndonesianTimeOnly(bk.createdAtMs),
													")"
												]
											})
										]
									}), userRole === "ADMIN" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busyId === editingPlugin.id,
										onClick: () => void handleRollbackPluginBackup(bk.id),
										className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/20 disabled:opacity-50",
										children: "Rollback"
									})]
								}, bk.id))
							})]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(History, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
							children: language === "id" ? "Riwayat Aktivitas Plugin" : "Plugin Lifecycle History"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-3 max-h-60 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] text-xs",
						children: (snapshot?.history ?? []).slice(0, 25).map((h) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 py-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 min-w-0",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 text-[var(--md-primary)]",
										children: h.action
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[var(--md-on-surface)]",
										children: h.pluginId
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)] truncate",
										children: h.detail
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
								children: formatIndonesianTimeOnly(h.timestampMs)
							})]
						}, h.id))
					})]
				})
			] }),
			tab === "catalog" && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: "CUYARA Official Plugins Store"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Pasang, update, nonaktifkan, atau uninstall plugin terverifikasi ke folder terbuka ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "plugins/"
								}),
								"."
							]
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
							value: storeCategory,
							onChange: (e) => setStoreCategory(e.target.value),
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs text-[var(--md-on-surface)]",
							children: STORE_CATEGORIES.map((cat) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
								value: cat,
								children: ["Kategori: ", cat]
							}, cat))
						})]
					}),
					storeSnapshot?.securityNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2 rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "mt-0.5 h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: storeSnapshot.securityNotice })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid gap-4 md:grid-cols-2",
						children: (storeSnapshot?.items ?? []).filter((item) => storeCategory === "ALL" || item.category === storeCategory).map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-col justify-between rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
														className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
														children: item.name
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "font-mono text-[11px] text-[var(--md-primary)]",
														children: ["v", item.version]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
														children: item.category
													})
												]
											}),
											item.updateAvailable && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "inline-flex items-center gap-1 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-2 py-0.5 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleArrowUp, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Update dari v", item.installedVersion] })]
											}),
											item.installed && !item.updateAvailable && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-2 py-0.5 text-[11px] font-semibold ${item.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
												children: item.enabled ? "TERPASANG · AKTIF" : "TERPASANG · NONAKTIF"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: item.description
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"Author: ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface)]",
													children: item.author
												}),
												" · Min Core: v",
												item.minCuyaraVersion
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono",
												children: ["Perintah: ", item.commands.map((c) => `#${c}`).join(", ")]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px]",
												children: ["Izin: ", item.permissions.join(", ")]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-[11px] text-[var(--md-on-surface-variant)]/90",
												children: ["Changelog: ", item.changelog]
											})
										]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setReadmeModal({
										title: `${item.name} (v${item.version})`,
										body: item.readme
									}),
									className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, { className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Docs" })]
								}), !item.installed || item.updateAvailable ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busyId === item.id,
									onClick: () => void handleInstallStorePlugin(item),
									className: "inline-flex items-center gap-1.5 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.updateAvailable ? "Update Plugin" : "Install" })]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busyId === item.id,
									onClick: () => void handleToggleStorePlugin(item),
									className: `rounded border px-3 py-1.5 text-xs font-semibold ${item.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]"}`,
									children: item.enabled ? "Nonaktifkan" : "Aktifkan"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busyId === item.id,
									onClick: () => setConfirmUninstallItem(item),
									className: "ml-auto inline-flex items-center gap-1 rounded border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Uninstall" })]
								})] })]
							})]
						}, item.id))
					})
				]
			}),
			tab === "store" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(FolderPlus, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: language === "id" ? "Pasang Plugin Kustom ke plugins/" : "Install Custom Plugin to plugins/"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleInstallCustom(e),
						className: "mt-4 space-y-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-3 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "Plugin ID (slug)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: customId,
									onChange: (e) => setCustomId(e.target.value),
									placeholder: "custom-ping",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "Version"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: customVersion,
									onChange: (e) => setCustomVersion(e.target.value),
									placeholder: "1.0.0",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-3 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "Plugin Name"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: customName,
									onChange: (e) => setCustomName(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "Commands (comma)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: customCommands,
									onChange: (e) => setCustomCommands(e.target.value),
									placeholder: "pingcustom, cek",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
								children: "Description"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: customDescription,
								onChange: (e) => setCustomDescription(e.target.value),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "index.js (ES Module — export default function initPlugin(api))"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setCustomCode(DEFAULT_CUSTOM_PLUGIN_CODE);
										setValidationResult(null);
									},
									className: "text-[11px] font-medium text-[var(--md-primary)] hover:underline",
									children: "Reset Template ESM"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 9,
								required: true,
								value: customCode,
								onChange: (e) => {
									setCustomCode(e.target.value);
									setValidationResult(null);
								},
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							})] }),
							validationResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: `rounded-lg border px-3 py-2 text-xs space-y-1 ${validationResult.valid ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-mono font-semibold",
										children: validationResult.valid ? `VALID (${validationResult.format})` : `INVALID (${validationResult.format})`
									}),
									validationResult.errors.map((err, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("p", { children: err }, idx)),
									validationResult.warnings.map((w, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[#92400E] dark:text-[#FBBF24]",
										children: w
									}, idx))
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
								children: "config.json"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 3,
								value: customConfigJson,
								onChange: (e) => setCustomConfigJson(e.target.value),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24] cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: acceptCustomRisk,
									onChange: (e) => setAcceptCustomRisk(e.target.checked),
									className: "mt-0.5 h-4 w-4 accent-[var(--md-primary)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Saya memahami kode plugin kustom berjalan di dalam proses Node.js yang sama (node:vm/import() bukan sandbox OS/V8 terisolasi) dan menyetujui eksekusinya sebagai Owner." : "I understand custom plugin code runs inside the same Node.js process (node:vm/import() is not an isolated OS/V8 sandbox) and explicitly approve execution as Owner." })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busyId !== null,
									onClick: () => void handleValidateCustom(),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
									children: language === "id" ? "Validasi Kode" : "Validate Code"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busyId !== null || !acceptCustomRisk,
									className: "flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: language === "id" ? "Pasang & Muat Plugin ke Runtime" : "Install & Load Plugin"
								})]
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: "docs/PLUGIN_DEVELOPER_GUIDE.md"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
						className: "mt-4 max-h-[480px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
						children: devGuideText || "Memuat dokumentasi developer plugin..."
					})]
				})]
			}),
			confirmUninstallItem && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-md rounded-xl border border-[#F43F5E]/50 bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: [
								"Uninstall \"",
								confirmUninstallItem.name,
								"\"?"
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Plugin akan dinonaktifkan, command-nya dilepas dari Command Router, dan direktori",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsxs("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: [
										"plugins/",
										confirmUninstallItem.id,
										"/"
									]
								}),
								" akan dihapus."
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setConfirmUninstallItem(null),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: "Batal"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => void handleConfirmUninstallStore(),
								className: "rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[#FB7185] hover:text-[var(--md-surface-dim)]",
								children: "Ya, Uninstall"
							})]
						})
					]
				})
			}),
			approveRiskPlugin && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-md rounded-xl border border-[#F59E0B]/50 bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: language === "id" ? `Setujui Eksekusi Plugin "${approveRiskPlugin.name}"?` : `Approve External Plugin "${approveRiskPlugin.name}"?`
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Plugin ini berstatus ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[#9F1239] dark:text-[#FB7185]",
									children: "UNTRUSTED"
								}),
								" (kode lokal atau pihak ketiga tidak cocok dengan katalog resmi CUYARA Store). Karena ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "node:vm"
								}),
								" dan ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "import()"
								}),
								" berjalan di dalam proses host yang sama, hanya setujui plugin yang kodenya telah Anda audit."
							]
						}),
						approveRiskPlugin.codeSha256 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-primary)] break-all",
							children: ["SHA-256: ", approveRiskPlugin.codeSha256]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24] cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: approveRiskChecked,
								onChange: (e) => setApproveRiskChecked(e.target.checked),
								className: "mt-0.5 h-4 w-4 accent-[var(--md-primary)]"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Saya telah memeriksa kode plugin ini dan menyetujui risikonya sebagai Owner." : "I have reviewed this plugin code and accept the execution risk as Owner." })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setApproveRiskPlugin(null);
									setApproveRiskChecked(false);
								},
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: language === "id" ? "Batal" : "Cancel"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: !approveRiskChecked || busyId === approveRiskPlugin.id,
								onClick: () => void handleConfirmApproveTrust(),
								className: "rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[var(--md-surface-dim)] hover:bg-[#FBBF24] disabled:opacity-45",
								children: language === "id" ? "Setujui & Aktifkan" : "Approve & Enable"
							})]
						})
					]
				})
			}),
			readmeModal && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-xl rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: readmeModal.title
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setReadmeModal(null),
							className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
							children: language === "id" ? "Tutup" : "Close"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
						className: "mt-3 max-h-[60vh] overflow-y-auto whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 font-mono text-xs text-[var(--md-on-surface-variant)]",
						children: readmeModal.body
					})]
				})
			})
		]
	});
};
export { PluginEcosystemView };
