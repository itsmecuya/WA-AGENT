import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { C as ConfirmActionModal, Mt as RotateCw, N as controlApiClient, an as Eye, c as formatIndonesianTimeOnly, en as GitBranch, tn as Forward, vn as BellRing, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { PrivateChatForwarderPanel } from "./PrivateChatForwarderPanel-BUUXCASF.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Pencil } from "./pencil-ykgFqvfE.js";
import { t as Star } from "./star-DzFoGrTI.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
// src/components/ControlRoutingView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ControlRoutingView = ({ language, isMock, sensorNomor, contacts, botInfo, onSyncConfigState }) => {
	const [tab, setTab] = import_react.useState("priority");
	const [priorities, setPriorities] = import_react.useState([]);
	const [forwarding, setForwarding] = import_react.useState(null);
	const [alerts, setAlerts] = import_react.useState([]);
	const [monitors, setMonitors] = import_react.useState([]);
	const [joinedGroups, setJoinedGroups] = import_react.useState([]);
	const [loading, setLoading] = import_react.useState(() => !isMock);
	const [mutating, setMutating] = import_react.useState(false);
	const [pendingConfirm, setPendingConfirm] = import_react.useState(null);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [prioPhone, setPrioPhone] = import_react.useState("");
	const [prioAlias, setPrioAlias] = import_react.useState("");
	const [prioChat, setPrioChat] = import_react.useState(true);
	const [prioStory, setPrioStory] = import_react.useState(true);
	const [prioAntiDelete, setPrioAntiDelete] = import_react.useState(true);
	const [prioAntiEdit, setPrioAntiEdit] = import_react.useState(true);
	const [prioMediaOnly, setPrioMediaOnly] = import_react.useState(false);
	const [defaultMode, setDefaultMode] = import_react.useState("OWNER");
	const [defaultTargetJid, setDefaultTargetJid] = import_react.useState("");
	const [editingRuleId, setEditingRuleId] = import_react.useState(null);
	const [ruleScope, setRuleScope] = import_react.useState("PLUGIN");
	const [ruleKey, setRuleKey] = import_react.useState("anti-delete");
	const [ruleMode, setRuleMode] = import_react.useState("NUMBER");
	const [ruleTargetJid, setRuleTargetJid] = import_react.useState("");
	const [ruleExtraTargets, setRuleExtraTargets] = import_react.useState([]);
	const [extraTargetMode, setExtraTargetMode] = import_react.useState("NUMBER");
	const [extraTargetJid, setExtraTargetJid] = import_react.useState("");
	const [extraTargetLabel, setExtraTargetLabel] = import_react.useState("");
	const [alertKeyword, setAlertKeyword] = import_react.useState("");
	const [alertScope, setAlertScope] = import_react.useState("ALL");
	const [alertCaseSensitive, setAlertCaseSensitive] = import_react.useState(false);
	const [monPhone, setMonPhone] = import_react.useState("");
	const [monLabel, setMonLabel] = import_react.useState("");
	const loadAll = import_react.useCallback(async () => {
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
				controlApiClient.listJoinedGroups().catch(() => [])
			]);
			setPriorities(p);
			setForwarding(f);
			setDefaultMode(f.defaultMode);
			setDefaultTargetJid(f.defaultTargetJid);
			setAlerts(a);
			setMonitors(m);
			setJoinedGroups(Array.isArray(g) ? g : []);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data routing.");
		} finally {
			setLoading(false);
		}
	}, [isMock]);
	import_react.useEffect(() => {
		loadAll();
	}, [loadAll]);
	const handleSavePriority = async (e) => {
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
				mediaOnly: prioMediaOnly
			});
			setPriorities(next);
			await onSyncConfigState();
			setPrioPhone("");
			setPrioAlias("");
			setNoticeMsg("Kontak prioritas tersimpan dan disinkronkan ke perintah #prioritas.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan kontak prioritas.");
		} finally {
			setMutating(false);
		}
	};
	const handleTogglePriorityFlag = async (entry, key) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.upsertPriorityContact({
				...entry,
				[key]: !entry[key]
			});
			setPriorities(next);
			await onSyncConfigState();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui opsi kontak prioritas.");
		} finally {
			setMutating(false);
		}
	};
	const handleDeletePriority = async (phoneNumber) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.removePriorityContact(phoneNumber);
			setPriorities(next);
			await onSyncConfigState();
			setNoticeMsg("Kontak prioritas dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus kontak prioritas.");
		} finally {
			setMutating(false);
		}
	};
	const handleSaveDefaultForward = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (defaultMode !== "OWNER" && !defaultTargetJid.trim()) {
			setErrorMsg(defaultMode === "GROUP" ? "Masukkan JID grup (@g.us) untuk tujuan default." : "Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).");
			return;
		}
		setMutating(true);
		try {
			const targetPayload = defaultMode === "OWNER" ? "" : defaultTargetJid.trim();
			const snap = await controlApiClient.setDefaultForwardTarget(defaultMode, targetPayload);
			setForwarding(snap);
			setDefaultMode(snap.defaultMode);
			setDefaultTargetJid(snap.defaultTargetJid);
			await onSyncConfigState();
			setNoticeMsg("Tujuan default (#tujuan) berhasil diperbarui.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan tujuan default.");
		} finally {
			setMutating(false);
		}
	};
	const resetRuleForm = () => {
		setEditingRuleId(null);
		setRuleScope("PLUGIN");
		setRuleKey("anti-delete");
		setRuleMode("NUMBER");
		setRuleTargetJid("");
		setRuleExtraTargets([]);
		setExtraTargetMode("NUMBER");
		setExtraTargetJid("");
		setExtraTargetLabel("");
	};
	const handleEditForwardRule = (rule) => {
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
		if (extraTargetMode !== "OWNER" && !extraTargetJid.trim()) return;
		setRuleExtraTargets((prev) => [...prev, {
			mode: extraTargetMode,
			targetJid: extraTargetMode === "OWNER" ? "" : extraTargetJid.trim(),
			...extraTargetLabel.trim() ? { label: extraTargetLabel.trim() } : {}
		}]);
		setExtraTargetJid("");
		setExtraTargetLabel("");
	};
	const handleToggleForwardRule = async (rule) => {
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
				enabled: !rule.enabled
			});
			setForwarding(snap);
			await onSyncConfigState();
			setNoticeMsg(`Aturan [${rule.scope}:${rule.key}] ${!rule.enabled ? "diaktifkan" : "dinonaktifkan"}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status aturan routing.");
		} finally {
			setMutating(false);
		}
	};
	const handleAddForwardRule = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!ruleKey.trim()) {
			setErrorMsg("Key aturan routing wajib diisi.");
			return;
		}
		if (ruleMode !== "OWNER" && !ruleTargetJid.trim()) {
			setErrorMsg("Target nomor atau JID grup wajib diisi jika mode bukan OWNER.");
			return;
		}
		setMutating(true);
		try {
			const existing = editingRuleId ? forwarding?.rules.find((r) => r.id === editingRuleId) : void 0;
			const snap = await controlApiClient.upsertForwardingRule({
				id: editingRuleId ?? void 0,
				scope: ruleScope,
				key: ruleKey.trim(),
				mode: ruleMode,
				targetJid: ruleMode === "OWNER" ? "" : ruleTargetJid.trim(),
				extraTargets: ruleExtraTargets.length > 0 ? ruleExtraTargets : void 0,
				enabled: existing ? existing.enabled : true
			});
			setForwarding(snap);
			const wasEditing = Boolean(editingRuleId);
			resetRuleForm();
			await onSyncConfigState();
			setNoticeMsg(wasEditing ? "Aturan routing override berhasil diperbarui." : "Aturan routing spesifik ditambahkan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan aturan routing.");
		} finally {
			setMutating(false);
		}
	};
	const handleDeleteForwardRule = async (ruleId) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const snap = await controlApiClient.deleteForwardingRule(ruleId);
			setForwarding(snap);
			if (editingRuleId === ruleId) resetRuleForm();
			await onSyncConfigState();
			setNoticeMsg("Aturan override routing dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus aturan routing.");
		} finally {
			setMutating(false);
		}
	};
	const handleAddAlert = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.upsertAlert({
				keyword: alertKeyword,
				targetScope: alertScope,
				caseSensitive: alertCaseSensitive,
				enabled: true
			});
			setAlerts(next);
			setAlertKeyword("");
			setNoticeMsg("Keyword alert ditambahkan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menambah keyword alert.");
		} finally {
			setMutating(false);
		}
	};
	const handleDeleteAlert = async (alertId) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.deleteAlert(alertId);
			setAlerts(next);
			setNoticeMsg("Keyword alert dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus keyword alert.");
		} finally {
			setMutating(false);
		}
	};
	const handleAddMonitor = async (e) => {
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
				enabled: true
			});
			setMonitors(next);
			setMonPhone("");
			setMonLabel("");
			setNoticeMsg("Contact monitor ditambahkan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menambah contact monitor.");
		} finally {
			setMutating(false);
		}
	};
	const handleDeleteMonitor = async (phoneNumber) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.deleteMonitor(phoneNumber);
			setMonitors(next);
			setNoticeMsg("Contact monitor dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus contact monitor.");
		} finally {
			setMutating(false);
		}
	};
	const executeConfirmedDelete = async () => {
		if (!pendingConfirm) return;
		const action = pendingConfirm;
		setPendingConfirm(null);
		if (action.kind === "priority") await handleDeletePriority(action.phoneNumber);
		else if (action.kind === "rule") await handleDeleteForwardRule(action.id);
		else if (action.kind === "alert") await handleDeleteAlert(action.id);
		else if (action.kind === "monitor") await handleDeleteMonitor(action.phoneNumber);
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Priority, Forwarding Router & Alerts"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Mode Preview UI aktif (tanpa backend Node.js). Jalankan runtime Node.js lokal agar manajemen #prioritas, #tujuan (Destination Manager), #alert, dan #monitor terhubung ke data sebenarnya." : "UI Preview mode active (no Node.js backend). Start the local Node.js runtime to connect #prioritas, #tujuan Destination Manager, #alert, and #monitor."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-xl font-extrabold text-[var(--md-on-surface)]",
									children: language === "id" ? "Prioritas, Destination Manager & Alert" : "Priority Contacts, Destination Manager & Alerts"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: loading || mutating,
									onClick: () => void loadAll(),
									className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: `h-3 w-3 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Muat Ulang" : "Reload" })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
								children: language === "id" ? "Sinkron dua arah antara UI dan perintah WhatsApp (#prioritas, #tujuan, #alert, #monitor)." : "Two-way sync between Dashboard UI and WhatsApp owner commands (#prioritas, #tujuan, #alert, #monitor)."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 w-full lg:w-auto",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("priority"),
									className: `inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${tab === "priority" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Star, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Prioritas (",
										priorities.length,
										")"
									] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("forwarding"),
									className: `inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${tab === "forwarding" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(GitBranch, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Destination (#tujuan)" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("private-chat"),
									className: `inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${tab === "private-chat" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Forward, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Private Forwarder" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTab("alerts"),
									className: `inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${tab === "alerts" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Alerts & Monitor" })]
								})
							]
						})]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 min-w-0",
							children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "break-words",
								children: errorMsg || noticeMsg
							})]
						}), errorMsg && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => void loadAll(),
							className: "rounded border border-[#FB7185]/50 px-2 py-0.5 font-mono text-[11px] hover:bg-[#FB7185]/15",
							children: language === "id" ? "Coba Lagi" : "Retry"
						})]
					}),
					loading && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Memuat konfigurasi Destination Manager, prioritas, dan alert..." : "Loading Destination Manager, priorities, and alert rules..." })]
					})
				]
			}),
			tab === "priority" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: "Tambah Kontak Prioritas"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleSavePriority(e),
						className: "mt-4 space-y-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Nomor WhatsApp (628xxx)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: prioPhone,
									onChange: (e) => setPrioPhone(e.target.value),
									placeholder: "6281234567890",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								}),
								contacts.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: "",
									onChange: (e) => {
										const picked = contacts.find((c) => c.phoneNumber === e.target.value);
										if (picked) {
											setPrioPhone(picked.phoneNumber);
											if (!prioAlias) setPrioAlias(picked.name);
										}
									},
									className: "mt-1.5 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "",
										children: "-- Pilih dari kontak tersinkron --"
									}), contacts.slice(0, 60).map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: c.phoneNumber,
										children: [
											c.name,
											" (",
											formatPhoneWithSensor(c.phoneNumber, sensorNomor),
											")"
										]
									}, c.phoneNumber))]
								})
							] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs text-[var(--md-on-surface-variant)]",
								children: "Alias / Label"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: prioAlias,
								onChange: (e) => setPrioAlias(e.target.value),
								placeholder: "Contoh: Klien VIP / Atasan",
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs",
								children: [
									{
										label: "Teruskan Chat Personal",
										val: prioChat,
										set: setPrioChat
									},
									{
										label: "Teruskan Story / Status",
										val: prioStory,
										set: setPrioStory
									},
									{
										label: "Teruskan Anti-Delete",
										val: prioAntiDelete,
										set: setPrioAntiDelete
									},
									{
										label: "Teruskan Anti-Edit",
										val: prioAntiEdit,
										set: setPrioAntiEdit
									},
									{
										label: "Hanya Media (Skip Teks)",
										val: prioMediaOnly,
										set: setPrioMediaOnly
									}
								].map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: item.val,
										onChange: (e) => item.set(e.target.checked),
										className: "accent-[var(--md-primary)]"
									})]
								}, item.label))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "submit",
								className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
								children: "Simpan Kontak Prioritas"
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-8",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: [
							"Daftar Prioritas Aktif (",
							priorities.length,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-4 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
						children: priorities.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "p-5 text-xs text-[var(--md-on-surface-variant)]",
							children: "Belum ada kontak prioritas. Gunakan form atau kirim perintah `#prioritas add 628xxx`."
						}) : priorities.map((entry) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-3.5 space-y-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: entry.alias || "Kontak Prioritas"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "ml-2 font-mono text-xs text-[var(--md-primary)]",
									children: formatPhoneWithSensor(entry.phoneNumber, sensorNomor)
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({
										kind: "priority",
										phoneNumber: entry.phoneNumber,
										label: entry.alias || entry.phoneNumber
									}),
									className: "inline-flex items-center gap-1 rounded border border-[#FB7185]/40 bg-[#FB7185]/10 px-2 py-1 text-[11px] text-[#9F1239] dark:text-[#FB7185] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Hapus" })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap gap-1.5 text-[11px]",
								children: [
									["enabled", "Aktif"],
									["forwardPersonalChat", "Chat"],
									["forwardStory", "Story"],
									["forwardAntiDelete", "Anti-Delete"],
									["forwardAntiEdit", "Anti-Edit"],
									["mediaOnly", "Media-Only"]
								].map(([field, label]) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => void handleTogglePriorityFlag(entry, field),
									className: `rounded border px-2 py-0.5 font-mono ${entry[field] ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
									children: [
										label,
										": ",
										entry[field] ? "ON" : "OFF"
									]
								}, field))
							})]
						}, entry.phoneNumber))
					})]
				})]
			}),
			tab === "forwarding" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-3 text-xs flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: language === "id" ? "Prioritas Resolusi Tujuan: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)" : "Destination Resolution Order: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: botInfo?.connectionState === "CONNECTED" ? `Bot aktif (${botInfo.botLabel || "Bot Utama"}) terhubung — mode OWNER otomatis mengarah ke chat pribadi pemilik.` : `Bot aktif (${botInfo?.botLabel || "Bot Utama"}) saat ini ${botInfo?.connectionState ?? "DISCONNECTED"} — mode OWNER akan resolved otomatis setelah WhatsApp terhubung.`
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: `shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${botInfo?.connectionState === "CONNECTED" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
							children: ["WA: ", botInfo?.connectionState ?? "STANDBY"]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Delivered"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums",
									children: forwarding?.deliveredCount ?? 0
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Failed"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-sm font-bold text-[#9F1239] dark:text-[#FB7185] tabular-nums",
									children: forwarding?.failedCount ?? 0
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Dedup Skipped"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums",
									children: forwarding?.dedupSuppressedCount ?? 0
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-6 lg:grid-cols-12",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5 space-y-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleSaveDefaultForward(e),
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-base font-bold text-[var(--md-on-surface)]",
										children: "Tujuan Default (#tujuan)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: defaultMode,
										onChange: (e) => {
											const nextMode = e.target.value;
											setDefaultMode(nextMode);
											if (nextMode === "OWNER") setDefaultTargetJid("");
										},
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "OWNER",
												children: "OWNER (Chat Pribadi Pemilik Bot)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "NUMBER",
												children: "NUMBER (Nomor WhatsApp Tertentu)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "GROUP",
												children: "GROUP (Grup WhatsApp)"
											})
										]
									}),
									defaultMode !== "OWNER" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												value: defaultTargetJid,
												onChange: (e) => setDefaultTargetJid(e.target.value),
												placeholder: defaultMode === "GROUP" ? "group:120363xxxx atau 120363xxxx@g.us" : "6281234567890",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
											}),
											defaultMode === "NUMBER" && contacts.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: "",
												onChange: (e) => {
													if (e.target.value) setDefaultTargetJid(e.target.value);
												},
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "",
													children: "-- Pilih cepat dari kontak tersinkron --"
												}), contacts.slice(0, 60).map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
													value: c.phoneNumber,
													children: [
														c.name,
														" (",
														formatPhoneWithSensor(c.phoneNumber, sensorNomor),
														")"
													]
												}, c.phoneNumber))]
											}),
											defaultMode === "GROUP" && joinedGroups.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: "",
												onChange: (e) => {
													if (e.target.value) setDefaultTargetJid(e.target.value);
												},
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "",
													children: "-- Pilih cepat dari grup WhatsApp terhubung --"
												}), joinedGroups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
													value: g.groupId,
													children: [
														g.subject,
														" (",
														g.size,
														" anggota · ",
														g.groupId,
														")"
													]
												}, g.groupId))]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono break-all",
											children: [
												"Aktif:",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
													className: "text-[var(--md-primary)]",
													children: [forwarding?.defaultMode ?? defaultMode, forwarding?.defaultMode && forwarding.defaultMode !== "OWNER" && forwarding.defaultTargetJid ? ` (${forwarding.defaultTargetJid})` : ""]
												})
											]
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "submit",
										disabled: mutating,
										className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: "Terapkan Tujuan Default"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleAddForwardRule(e),
								className: "space-y-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
											children: editingRuleId ? "Edit Aturan Override" : "Tambah Aturan Override Spesifik"
										}), editingRuleId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: resetRuleForm,
											className: "text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
											children: "Batal Edit"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: ruleScope,
											onChange: (e) => {
												const nextScope = e.target.value;
												setRuleScope(nextScope);
												if (nextScope === "CATEGORY") setRuleKey("PRIORITY");
												else if (nextScope === "PLUGIN") setRuleKey("anti-delete");
												else setRuleKey("");
											},
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "PLUGIN",
													children: "Scope: PLUGIN"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "CONTACT",
													children: "Scope: CONTACT"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "CATEGORY",
													children: "Scope: CATEGORY"
												})
											]
										}), ruleScope === "CATEGORY" ? /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: ruleKey,
											onChange: (e) => setRuleKey(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "PRIORITY",
													children: "PRIORITY (Chat/Status Prioritas)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "STORY",
													children: "STORY (Story Prioritas)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "NOTIFICATIONS",
													children: "NOTIFICATIONS (Keyword Alert)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "STORE_TRANSACTIONS",
													children: "STORE_TRANSACTIONS (Transaksi Toko)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "ADMIN",
													children: "ADMIN (Laporan Admin)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "SECURITY",
													children: "SECURITY (Anti-Delete/Edit)"
												})
											]
										}) : /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											required: true,
											value: ruleKey,
											onChange: (e) => setRuleKey(e.target.value),
											placeholder: ruleScope === "CONTACT" ? "6281234567890" : "anti-delete / anti-edit",
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: ruleMode,
											onChange: (e) => setRuleMode(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "OWNER",
													children: "OWNER"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "NUMBER",
													children: "NUMBER"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "GROUP",
													children: "GROUP"
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: ruleTargetJid,
											disabled: ruleMode === "OWNER",
											onChange: (e) => setRuleTargetJid(e.target.value),
											placeholder: ruleMode === "OWNER" ? "(otomatis owner)" : ruleMode === "GROUP" ? "group:120363xxx atau xxx@g.us" : "628xxx",
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)] disabled:opacity-50"
										})]
									}),
									ruleMode === "GROUP" && joinedGroups.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: "",
										onChange: (e) => {
											if (e.target.value) setRuleTargetJid(e.target.value);
										},
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "",
											children: "-- Pilih grup target dari daftar grup aktif --"
										}), joinedGroups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: g.groupId,
											children: [
												g.subject,
												" (",
												g.size,
												" anggota · ",
												g.groupId,
												")"
											]
										}, g.groupId))]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "flex items-center justify-between",
												children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-[11px] font-semibold text-[var(--md-on-surface-variant)]",
													children: [
														"Tujuan Ekstra / Multi-Destination (",
														ruleExtraTargets.length,
														"/6)"
													]
												})
											}),
											ruleExtraTargets.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "flex flex-wrap gap-1.5",
												children: ruleExtraTargets.map((et, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
														et.label ? `${et.label} · ` : "",
														et.mode,
														" ",
														et.targetJid || "OWNER"
													] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => setRuleExtraTargets((prev) => prev.filter((_, i) => i !== idx)),
														className: "text-[#9F1239] dark:text-[#FB7185] hover:text-[var(--md-on-surface)]",
														"aria-label": "Hapus tujuan ekstra",
														children: "×"
													})]
												}, `${et.mode}-${et.targetJid}-${idx}`))
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-12 gap-1.5",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														value: extraTargetMode,
														onChange: (e) => setExtraTargetMode(e.target.value),
														className: "col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "NUMBER",
																children: "NUMBER"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "GROUP",
																children: "GROUP"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "OWNER",
																children: "OWNER"
															})
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "text",
														value: extraTargetJid,
														disabled: extraTargetMode === "OWNER",
														onChange: (e) => setExtraTargetJid(e.target.value),
														placeholder: extraTargetMode === "OWNER" ? "Owner" : "628xx / xxx@g.us",
														className: "col-span-5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)] disabled:opacity-50"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: handleAddExtraTarget,
														disabled: ruleExtraTargets.length >= 6,
														className: "col-span-3 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45",
														children: "+ Target"
													})
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "submit",
										disabled: mutating,
										className: "w-full rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50",
										children: editingRuleId ? "Simpan Perubahan Aturan" : "Tambah Aturan Routing"
									})
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7 space-y-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Aturan Override (",
									forwarding?.rules.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-2 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: (forwarding?.rules ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada aturan override; semua menggunakan tujuan default."
								}) : forwarding?.rules.map((r) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 p-3 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 flex-1 break-words space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[var(--md-primary)]",
												children: [
													"[",
													r.scope,
													":",
													r.key,
													"]"
												]
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "->"
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[var(--md-on-surface)] break-all",
												children: [
													r.mode,
													" ",
													r.targetJid
												]
											})
										] }), r.extraTargets && r.extraTargets.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "flex flex-wrap gap-1",
											children: r.extraTargets.map((et, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "rounded border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													"+",
													et.mode,
													" ",
													et.targetJid || "OWNER"
												]
											}, `${r.id}-et-${idx}`))
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1.5 shrink-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => void handleToggleForwardRule(r),
												className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${r.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
												children: r.enabled ? "ON" : "OFF"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => handleEditForwardRule(r),
												"aria-label": `Edit aturan ${r.scope}:${r.key}`,
												className: "p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] disabled:opacity-50",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => setPendingConfirm({
													kind: "rule",
													id: r.id,
													label: `${r.scope}:${r.key} (${r.mode})`
												}),
												"aria-label": `Hapus aturan ${r.scope}:${r.key}`,
												className: "p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
											})
										]
									})]
								}, r.id))
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: "Riwayat Routing Terbaru"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-2 max-h-60 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] rounded-lg border border-black/[0.06] dark:border-white/[0.056] bg-[var(--md-surface-dim)] px-3 text-xs",
								children: (forwarding?.history ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "py-4 text-xs text-[var(--md-on-surface-variant)]",
									children: language === "id" ? "Belum ada riwayat routing forwarding pada runtime ini." : "No forwarding routing history recorded yet."
								}) : (forwarding?.history ?? []).slice(0, 20).map((h) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: h.status
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[var(--md-on-surface)]",
												children: h.sourcePlugin
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "text-[var(--md-on-surface-variant)]",
												children: ["-> ", h.targetMode]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: formatIndonesianTimeOnly(h.timestampMs)
									})]
								}, h.id))
							})] })]
						})]
					})
				]
			}),
			tab === "private-chat" && /* @__PURE__ */ import_jsx_runtime.jsx(PrivateChatForwarderPanel, {
				language,
				isMock,
				sensorNomor,
				contacts,
				botInfo
			}),
			tab === "alerts" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: "Keyword Alerts (#alert)"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleAddAlert(e),
							className: "space-y-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-2 sm:grid-cols-12",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: alertKeyword,
									onChange: (e) => setAlertKeyword(e.target.value),
									placeholder: "Kata kunci (contoh: transfer, urgent)",
									className: "sm:col-span-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: alertScope,
									onChange: (e) => setAlertScope(e.target.value),
									className: "sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ALL",
											children: "ALL Chats"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "PERSONAL",
											children: "PERSONAL Only"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "GROUP",
											children: "GROUP Only"
										})
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: alertCaseSensitive,
										onChange: (e) => setAlertCaseSensitive(e.target.checked),
										className: "accent-[var(--md-primary)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Case Sensitive" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: mutating,
									className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: "Tambah Alert"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: alerts.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
								children: "Belum ada aturan keyword alert."
							}) : alerts.map((al) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 p-3 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 break-words",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono font-bold text-[var(--md-on-surface)]",
										children: [
											"\"",
											al.keyword,
											"\""
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "ml-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											al.targetScope,
											" · ",
											al.hitCount,
											" hits"
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({
										kind: "alert",
										id: al.id,
										label: `"${al.keyword}"`
									}),
									"aria-label": `Hapus alert ${al.keyword}`,
									className: "shrink-0 p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
								})]
							}, al.id))
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: "Contact Monitor (#monitor)"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleAddMonitor(e),
							className: "grid grid-cols-1 gap-2 sm:grid-cols-12",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: monPhone,
									onChange: (e) => setMonPhone(e.target.value),
									placeholder: "6281234567890",
									className: "sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: monLabel,
									onChange: (e) => setMonLabel(e.target.value),
									placeholder: "Label kontak",
									className: "sm:col-span-4 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: mutating,
									className: "sm:col-span-3 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: "Monitor"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: monitors.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
								children: "Belum ada kontak yang dimonitor presence-nya."
							}) : monitors.map((m) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 p-3 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 break-words",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: m.label
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[var(--md-primary)]",
											children: formatPhoneWithSensor(m.phoneNumber, sensorNomor)
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: m.lastStatusNote ?? "Menunggu event presence.update"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({
										kind: "monitor",
										phoneNumber: m.phoneNumber,
										label: `${m.label} (${m.phoneNumber})`
									}),
									"aria-label": `Hapus monitor ${m.phoneNumber}`,
									className: "shrink-0 p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
								})]
							}, m.phoneNumber))
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.kind === "priority" ? "Hapus Kontak Prioritas?" : pendingConfirm?.kind === "rule" ? "Hapus Aturan Override?" : pendingConfirm?.kind === "alert" ? "Hapus Keyword Alert?" : "Hapus Contact Monitor?",
				description: `Tindakan ini akan menghapus ${pendingConfirm?.label ?? "item ini"} dari konfigurasi aktif runtime.`,
				confirmLabel: "Ya, Hapus",
				cancelLabel: "Batal",
				busy: mutating,
				onCancel: () => setPendingConfirm(null),
				onConfirm: executeConfirmedDelete
			})
		]
	});
};
export { ControlRoutingView };
