import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { A as isStartBotButtonDisabled, Mt as RotateCw, N as controlApiClient, Ot as ShieldAlert, Pt as RefreshCw, Qt as Globe, Rt as Play, Sn as Activity, T as BotConnectionStateBadge, c as formatIndonesianTimeOnly, j as resolveAuthSessionDisplay, k as hasPersistedBotSession, mn as Bot, o as formatIndonesianDateTime, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as PenLine } from "./pen-line-DYIbFTDy.js";
import { t as History } from "./history-D8kItT7e.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as QrCode } from "./qr-code-C7CT17JT.js";
import { t as Square } from "./square-CJ0bCxnL.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
// src/components/MultiBotView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var MultiBotView = ({ language, isMock, userRole = "ADMIN", activeBotId, botsSnapshot, sensorNomor, onRefreshMultiBots, onSelectActiveBot, onNavigatePairing }) => {
	const [busyId, setBusyId] = import_react.useState(null);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [newLabel, setNewLabel] = import_react.useState("");
	const [inheritGlobal, setInheritGlobal] = import_react.useState(true);
	const [editingLabelId, setEditingLabelId] = import_react.useState(null);
	const [editingLabelValue, setEditingLabelValue] = import_react.useState("");
	const [confirmRemoveBot, setConfirmRemoveBot] = import_react.useState(null);
	const [confirmResetSessionBot, setConfirmResetSessionBot] = import_react.useState(null);
	const [globalDraft, setGlobalDraft] = import_react.useState(botsSnapshot?.globalConfig ?? null);
	const [applyGlobalToExisting, setApplyGlobalToExisting] = import_react.useState(false);
	const [intelOverview, setIntelOverview] = import_react.useState(null);
	const [expandedHistoryBotId, setExpandedHistoryBotId] = import_react.useState(null);
	const loadIntelOverview = async () => {
		if (isMock) return;
		try {
			const ov = await controlApiClient.getMultiAccountAutomationOverview();
			setIntelOverview(ov);
		} catch {}
	};
	const botsStateSignature = (botsSnapshot?.bots ?? []).map((b) => `${b.id}:${b.info.connectionState}:${b.enabled ? "1" : "0"}`).join("|");
	import_react.useEffect(() => {
		loadIntelOverview();
	}, [botsStateSignature, isMock]);
	import_react.useEffect(() => {
		if (botsSnapshot?.globalConfig) setGlobalDraft(botsSnapshot.globalConfig);
	}, [botsSnapshot?.globalConfig]);
	const handleAddBot = async (e) => {
		e.preventDefault();
		const label = newLabel.trim();
		if (!label) return;
		setBusyId("__add__");
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const created = await controlApiClient.createBotInstance({
				label,
				inheritGlobalConfig: inheritGlobal
			});
			setNewLabel("");
			await onRefreshMultiBots();
			await onSelectActiveBot(created.bot.id);
			setNoticeMsg(language === "id" ? `Bot "${created.bot.label}" (${created.bot.id}) dibuat dengan sesi & workspace terisolasi.` : `Bot "${created.bot.label}" (${created.bot.id}) created with isolated workspace & auth directory.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menambahkan nomor bot.");
		} finally {
			setBusyId(null);
		}
	};
	const handleToggleEnabled = async (bot) => {
		setBusyId(bot.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			await controlApiClient.updateBotInstance(bot.id, { enabled: !bot.enabled });
			await onRefreshMultiBots();
			setNoticeMsg(`${bot.label} ${!bot.enabled ? language === "id" ? "diaktifkan (ON)" : "enabled" : language === "id" ? "dinonaktifkan (OFF)" : "disabled"}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status ON/OFF bot.");
		} finally {
			setBusyId(null);
		}
	};
	const handleToggleAccessMode = async (bot) => {
		const nextMode = (bot.config.accessMode ?? "SELF") === "SELF" ? "PUBLIC" : "SELF";
		setBusyId(bot.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			await controlApiClient.updateBotInstanceConfig(bot.id, { accessMode: nextMode });
			await onRefreshMultiBots();
			setNoticeMsg(`Mode akses "${bot.label}" diubah ke ${nextMode}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah mode akses bot.");
		} finally {
			setBusyId(null);
		}
	};
	const handleRenameSubmit = async (botId) => {
		const clean = editingLabelValue.trim();
		if (!clean) return;
		setBusyId(botId);
		setErrorMsg(null);
		try {
			await controlApiClient.updateBotInstance(botId, { label: clean });
			setEditingLabelId(null);
			await onRefreshMultiBots();
			setNoticeMsg("Nama bot diperbarui.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah nama bot.");
		} finally {
			setBusyId(null);
		}
	};
	const handleBotLifecycle = async (bot, action) => {
		setBusyId(bot.id);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (action === "start") await controlApiClient.startBotInstance(bot.id);
			else if (action === "stop") await controlApiClient.stopBotInstance(bot.id);
			else if (action === "override_reconnect") {
				await controlApiClient.overrideRuntimeCrashLoop(`Manual per-account isolation override for ${bot.id}`, bot.id);
				await controlApiClient.reconnectBotInstance(bot.id);
				setNoticeMsg(`Isolasi akun "${bot.label}" di-reset & reconnect dipicu tanpa mengganggu akun lain.`);
			} else await controlApiClient.reconnectBotInstance(bot.id);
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
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus sesi bot.");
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
			if (snap.activeBotId) await onSelectActiveBot(snap.activeBotId);
			setNoticeMsg(`Bot "${bot.label}" (${bot.id}) dan sesinya dihapus permanen.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus bot.");
		} finally {
			setBusyId(null);
		}
	};
	const handleSaveGlobalConfig = async (e) => {
		e.preventDefault();
		if (!globalDraft) return;
		setBusyId("__global__");
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			await controlApiClient.updateGlobalBotConfig(globalDraft, applyGlobalToExisting);
			await onRefreshMultiBots();
			setNoticeMsg(applyGlobalToExisting ? "Konfigurasi Global tersimpan & diterapkan ke semua bot yang ada." : "Konfigurasi Global tersimpan untuk bot baru berikutnya.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi global.");
		} finally {
			setBusyId(null);
		}
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Multi-Bot WhatsApp Manager (Backend Node.js Diperlukan)"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "mt-2 text-sm text-[var(--md-on-surface-variant)]",
			children: "Pengelolaan banyak nomor bot dengan sesi Baileys 7.0.2 terisolasi, pairing terpisah, dan konfigurasi per bot berjalan pada backend Node.js. Nonaktifkan `?mock=1` dan jalankan server untuk mengelola multi-bot."
		})]
	});
	const bots = botsSnapshot?.bots ?? [];
	const connectedCount = bots.filter((b) => b.info.connectionState === "CONNECTED").length;
	const recoveringCount = bots.filter((b) => b.info.connectionState === "CONNECTING" || b.info.connectionState === "RECONNECTING" || b.info.connectionState === "NETWORK_OFFLINE").length;
	const errorCount = bots.filter((b) => b.info.connectionState === "ERROR" || b.info.connectionState === "LOGGED_OUT").length;
	const stoppedCount = bots.filter((b) => b.info.connectionState === "DISCONNECTED").length;
	const overviewMap = new Map((intelOverview?.accounts ?? []).map((acc) => [acc.botId, acc]));
	const avgHealthScore = intelOverview && intelOverview.accounts.length > 0 ? Math.round(intelOverview.accounts.reduce((sum, a) => sum + (a.healthScore ?? 100), 0) / intelOverview.accounts.length) : bots.length > 0 ? Math.round(connectedCount / bots.length * 100) : 100;
	const crashLoopLockedCount = (intelOverview?.accounts ?? []).filter((a) => a.crashLoopLocked).length;
	const totalMsgIn = bots.reduce((sum, b) => sum + (b.info.stats.messagesIn ?? 0), 0);
	const totalMsgOut = bots.reduce((sum, b) => sum + (b.info.stats.messagesOut ?? 0), 0);
	const overviewAccounts = intelOverview?.accounts ?? [];
	const totalQueuedJobs = overviewAccounts.reduce((sum, a) => sum + (a.queueStats?.queued ?? 0), 0);
	const totalActiveJobs = overviewAccounts.reduce((sum, a) => sum + (a.queueStats?.active ?? 0), 0);
	const totalBackloggedAccounts = overviewAccounts.filter((a) => a.queueStats?.backlogged).length;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bot, { className: "h-5 w-5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-xl font-extrabold text-[var(--md-on-surface)]",
								children: language === "id" ? "WhatsApp Intelligence Center & Multi-Bot" : "WhatsApp Intelligence Center & Multi-Bot"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
							children: language === "id" ? "Setiap nomor memiliki folder auth, socket Baileys, skor kesehatan, riwayat koneksi, dan isolasi recovery mandiri." : "Each number runs in an isolated workspace with separate Baileys socket, health score, connection history, and recovery isolation."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-3 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-[var(--md-on-surface)] tabular-nums",
								children: [
									"Bot Aktif: ",
									/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
										className: "text-[var(--md-primary)]",
										children: connectedCount
									}),
									" / ",
									bots.length
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									onRefreshMultiBots();
									loadIntelOverview();
								},
								className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Refresh" })]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-3 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
										children: "Connected Accounts"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 text-base font-bold text-[var(--md-primary)] tabular-nums",
										children: [
											connectedCount,
											" / ",
											bots.length
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: [
											"Recovery: ",
											recoveringCount,
											" · Error/Out: ",
											errorCount,
											" · Stop: ",
											stoppedCount
										]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Avg Health Score"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: `mt-0.5 text-base font-bold tabular-nums ${avgHealthScore >= 80 ? "text-[var(--md-primary)]" : avgHealthScore >= 50 ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[#9F1239] dark:text-[#FB7185]"}`,
									children: [avgHealthScore, " / 100"]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: "Crash-Loop Locked"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: `mt-0.5 text-base font-bold tabular-nums ${crashLoopLockedCount > 0 ? "text-[#9F1239] dark:text-[#FB7185]" : "text-[var(--md-primary)]"}`,
									children: crashLoopLockedCount
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
										children: "Traffic & Queues"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 text-base font-bold text-[var(--md-on-surface)] tabular-nums",
										children: [
											totalMsgIn,
											" / ",
											totalMsgOut
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: [
											"Queue: ",
											totalQueuedJobs,
											" antre · ",
											totalActiveJobs,
											" aktif",
											totalBackloggedAccounts > 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "ml-1 text-[#92400E] dark:text-[#FBBF24]",
												children: [
													"(",
													totalBackloggedAccounts,
													" backlog)"
												]
											}) : null
										]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleAddBot(e),
						className: "grid gap-3 md:grid-cols-12 items-end",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1",
									children: language === "id" ? "Nama / Label Nomor Bot Baru" : "New Bot Label"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: newLabel,
									onChange: (e) => setNewLabel(e.target.value),
									placeholder: "Contoh: Bot CS Toko / Bot Admin 2",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "md:col-span-4",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: inheritGlobal,
										onChange: (e) => setInheritGlobal(e.target.checked),
										className: "accent-[var(--md-primary)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Warisi Global Default Config" })]
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "md:col-span-3",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: busyId === "__add__",
									className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Tambah Nomor Bot" })]
								})
							})
						]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				className: "grid gap-4 lg:grid-cols-2",
				children: bots.map((bot) => {
					const isSelected = bot.id === activeBotId;
					const isBusy = busyId === bot.id;
					const phoneLabel = bot.info.connectedPhone ? formatPhoneWithSensor(bot.info.connectedPhone, sensorNomor) : language === "id" ? "Belum terpairing" : "Unpaired";
					const isRunning = bot.info.connectionState === "CONNECTED" || bot.info.connectionState === "CONNECTING" || bot.info.connectionState === "QR_REQUIRED" || bot.info.connectionState === "PAIRING_CODE_REQUIRED" || bot.info.connectionState === "RECONNECTING" || bot.info.connectionState === "NETWORK_OFFLINE";
					const intelAcc = overviewMap.get(bot.id);
					const healthScore = intelAcc?.healthScore ?? (bot.info.connectionState === "CONNECTED" ? 100 : 75);
					const recentConns = bot.info.connectionHistory ?? intelAcc?.recentConnections ?? [];
					const historyExpanded = expandedHistoryBotId === bot.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `rounded-xl border p-5 space-y-4 transition-colors ${isSelected ? "border-[var(--md-primary)]/70 bg-[var(--md-surface-container)] shadow-[0_0_24px_rgba(147,51,234,0.09)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"}`,
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 flex-1 space-y-1",
									children: [editingLabelId === bot.id ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: editingLabelValue,
												onChange: (e) => setEditingLabelValue(e.target.value),
												className: "rounded border border-[var(--md-primary)] bg-[var(--md-surface-dim)] px-2 py-1 text-xs text-[var(--md-on-surface)]"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleRenameSubmit(bot.id),
												className: "rounded bg-[var(--md-primary-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110",
												children: "Simpan"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setEditingLabelId(null),
												className: "text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
												children: "Batal"
											})
										]
									}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-base font-bold text-[var(--md-on-surface)] truncate",
												children: bot.label
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setEditingLabelId(bot.id);
													setEditingLabelValue(bot.label);
												},
												"aria-label": `Rename ${bot.label}`,
												className: "text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(PenLine, { className: "h-3.5 w-3.5" })
											}),
											bot.isDefault && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: "DEFAULT"
											}),
											isSelected && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--md-primary)]",
												children: "ACTIVE CONSOLE"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: `inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${healthScore >= 80 ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]" : healthScore >= 50 ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [healthScore, "/100"] })]
											}),
											intelAcc?.diagnosisStatus && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-1.5 py-0.5 text-[11px] font-semibold ${intelAcc.diagnosisStatus === "HEALTHY" ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]" : intelAcc.diagnosisStatus === "RECOVERING" || intelAcc.diagnosisStatus === "HIGH_LOAD" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : intelAcc.diagnosisStatus === "DEGRADED" ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]"}`,
												children: intelAcc.diagnosisStatus
											}),
											intelAcc?.crashLoopLocked && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185]",
												children: "CRASH-LOOP LOCKED"
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											"ID: ",
											bot.id,
											" · Nomor: ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-on-surface)]",
												children: phoneLabel
											}),
											bot.info.connectedName ? ` (${bot.info.connectedName})` : ""
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-col items-end gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(BotConnectionStateBadge, {
										state: bot.info.connectionState,
										isMock: false,
										language,
										sessionExists: hasPersistedBotSession(bot.info),
										authSessionStatus: bot.info.authSessionStatus,
										runtimeState: bot.info.runtimeState,
										unifiedConnectionState: bot.info.unifiedConnectionState,
										stoppedByUser: bot.info.stoppedByUser,
										desiredState: bot.info.desiredState
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: isBusy,
											onClick: () => void handleToggleAccessMode(bot),
											title: "Klik untuk ganti SELF / PUBLIC",
											className: `rounded border px-2 py-0.5 text-[11px] font-semibold ${(bot.config.accessMode ?? "SELF") === "SELF" ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
											children: ["Mode: ", bot.config.accessMode ?? "SELF"]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: isBusy,
											onClick: () => void handleToggleEnabled(bot),
											className: `rounded border px-2 py-0.5 text-[11px] font-semibold ${bot.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
											children: ["Master Switch: ", bot.enabled ? "ON" : "OFF"]
										})]
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4",
								children: [
									(() => {
										const botAuthDisplay = resolveAuthSessionDisplay({
											info: bot.info,
											hydrated: true,
											language
										});
										return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Sesi Auth"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: botAuthDisplay.toneClass,
												children: botAuthDisplay.label
											})]
										});
									})(),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Auto Read Story"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[var(--md-on-surface)]",
											children: bot.config.autoReadStatus ? "ON" : "OFF"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Anti-Delete / Edit"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[var(--md-on-surface)]",
											children: [
												bot.config.antiDeleteMessage !== false ? "ON" : "OFF",
												" /",
												" ",
												bot.config.antiEditMessage !== false ? "ON" : "OFF"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Msg In / Out"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface)] tabular-nums",
											children: [
												bot.info.stats.messagesIn ?? 0,
												" / ",
												bot.info.stats.messagesOut ?? 0
											]
										})]
									})
								]
							}),
							intelAcc?.queueStats && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px] font-mono",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[var(--md-on-surface-variant)]",
										children: [
											"Antrean:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
												className: "text-[var(--md-primary)] tabular-nums",
												children: [
													intelAcc.queueStats.queued,
													" queued / ",
													intelAcc.queueStats.active,
													" active"
												]
											}),
											" ",
											"· ok ",
											intelAcc.queueStats.completed,
											" · fail",
											" ",
											intelAcc.queueStats.nonTimeoutFailed ?? Math.max(0, intelAcc.queueStats.failed - intelAcc.queueStats.timedOut),
											" ",
											"· to ",
											intelAcc.queueStats.timedOut,
											" · rty ",
											intelAcc.queueStats.retried
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[var(--md-on-surface-variant)] tabular-nums",
										children: [
											"exec ",
											intelAcc.queueStats.avgExecMs,
											"/",
											intelAcc.queueStats.p95ExecMs,
											"ms · sock",
											" ",
											intelAcc.queueStats.activeSockets,
											" · lst ",
											intelAcc.queueStats.attachedListeners,
											intelAcc.queueStats.backlogged ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "ml-1.5 rounded border border-[#F59E0B]/45 px-1 text-[11px] text-[#92400E] dark:text-[#FBBF24]",
												children: "BACKLOG"
											}) : null
										]
									})]
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Last Connected"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface)] tabular-nums",
										children: bot.info.lastSuccessfulConnectionAtMs ?? intelAcc?.lastConnectedAtMs ? formatIndonesianDateTime(bot.info.lastSuccessfulConnectionAtMs ?? intelAcc?.lastConnectedAtMs, { includeSeconds: true }) : "Belum pernah tersambung"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Last Disconnected"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface)] tabular-nums",
											children: bot.info.lastDisconnectedAtMs ?? intelAcc?.lastDisconnectedAtMs ? formatIndonesianDateTime(bot.info.lastDisconnectedAtMs ?? intelAcc?.lastDisconnectedAtMs, { includeSeconds: true }) : "Belum ada putus koneksi"
										}),
										bot.info.lastDisconnectReason && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											title: bot.info.lastDisconnectReason,
											children: bot.info.lastDisconnectReason
										})
									]
								})]
							}),
							((bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts ?? 0) > 0 || bot.info.nextRetryAtMs || bot.info.lastRecoveredAtMs || intelAcc?.recoveryStatus && intelAcc.recoveryStatus !== "IDLE") && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
									"Recovery:",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
										className: "text-[var(--md-primary)]",
										children: bot.info.reconnectRecoveryStatus ?? intelAcc?.recoveryStatus ?? "IDLE"
									}),
									(bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts ?? 0) > 0 ? ` · Attempt #${bot.info.reconnectAttempts ?? intelAcc?.reconnectAttempts}` : "",
									bot.info.lastRecoveryCause ? ` · Cause: ${bot.info.lastRecoveryCause}` : ""
								] }), bot.info.nextRetryAtMs ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[#92400E] dark:text-[#FBBF24] tabular-nums",
									children: ["Next Retry: ", formatIndonesianTimeOnly(bot.info.nextRetryAtMs)]
								}) : bot.info.lastRecoveredAtMs ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[var(--md-primary)] tabular-nums",
									children: ["Pulih: ", formatIndonesianTimeOnly(bot.info.lastRecoveredAtMs)]
								}) : null]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setExpandedHistoryBotId(historyExpanded ? null : bot.id),
									className: "flex w-full items-center justify-between text-left text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 font-semibold",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(History, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"Riwayat Koneksi (",
											recentConns.length,
											")"
										] })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[var(--md-primary)]",
										children: historyExpanded ? "Tutup" : "Lihat Timeline"
									})]
								}), historyExpanded && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "mt-2 max-h-36 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] border-t border-black/[0.06] dark:border-white/[0.056] pt-1.5",
									children: recentConns.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "py-1 text-[var(--md-on-surface-variant)]",
										children: "Belum ada transisi koneksi tercatat."
									}) : recentConns.slice(0, 10).map((evt) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 py-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0 truncate",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[11px] text-[var(--md-primary)]",
													children: evt.state
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: evt.reason
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "shrink-0 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
											children: formatIndonesianTimeOnly(evt.timestampMs)
										})]
									}, evt.id))
								})]
							}),
							bot.info.lastError && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-1.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]",
								children: bot.info.lastError
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2 pt-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: isBusy || isSelected,
										onClick: () => void onSelectActiveBot(bot.id),
										className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-45",
										children: isSelected ? "Sedang Dikontrol" : "Pilih Bot Ini"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isBusy,
										onClick: async () => {
											await onSelectActiveBot(bot.id);
											onNavigatePairing();
										},
										className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Pairing QR/Kode" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isStartBotButtonDisabled(bot.info, isBusy || !bot.enabled),
										onClick: () => void handleBotLifecycle(bot, "start"),
										className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-primary)] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Start" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isBusy || !isRunning,
										onClick: () => void handleBotLifecycle(bot, "stop"),
										className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Square, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Stop" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isBusy || !bot.enabled,
										onClick: () => void handleBotLifecycle(bot, "reconnect"),
										className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: "h-3 w-3 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Reconnect" })]
									}),
									intelAcc?.crashLoopLocked && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isBusy || !bot.enabled,
										onClick: () => void handleBotLifecycle(bot, "override_reconnect"),
										className: "inline-flex items-center gap-1 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/15 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Reset Isolasi & Reconnect" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: isBusy,
										onClick: () => setConfirmResetSessionBot(bot),
										className: "rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 text-xs text-[#92400E] dark:text-[#FBBF24]",
										children: "Logout / Reset Sesi"
									}),
									!bot.isDefault && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isBusy,
										onClick: () => setConfirmRemoveBot(bot),
										className: "ml-auto inline-flex items-center gap-1 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2.5 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Hapus Bot" })]
									})
								]
							})
						]
					}, bot.id);
				})
			}),
			userRole === "ADMIN" && globalDraft && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: "Konfigurasi Default Global (Template Bot Baru)"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Pengaturan per-bot tetap bisa override di tab Fitur & Perintah"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSaveGlobalConfig(e),
					className: "space-y-4 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5",
						children: [[
							["autoReadStatus", "Auto Read Story"],
							["autoLikeStatus", "Auto Like Story"],
							["downloadMediaStatus", "Download Media Story"],
							["sensorNomor", "Sensor Nomor"],
							["antiTelpon", "Anti-Telpon"],
							["autoKickStory", "Auto Kick Tag Grup"],
							["viewOnce", "View Once Extractor"],
							["antiDeleteMessage", "Anti-Delete Pesan"],
							["antiEditMessage", "Anti-Edit Pesan"]
						].map(([field, label]) => /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: label }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: Boolean(globalDraft[field]),
								onChange: (e) => setGlobalDraft((prev) => prev ? {
									...prev,
									[field]: e.target.checked
								} : prev),
								className: "accent-[var(--md-primary)]"
							})]
						}, field)), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mode Akses" }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
								value: globalDraft.accessMode ?? "SELF",
								onChange: (e) => setGlobalDraft((prev) => prev ? {
									...prev,
									accessMode: e.target.value
								} : prev),
								className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "SELF",
									children: "SELF"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "PUBLIC",
									children: "PUBLIC"
								})]
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 pt-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-center gap-2 text-xs text-[#92400E] dark:text-[#FBBF24]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: applyGlobalToExisting,
								onChange: (e) => setApplyGlobalToExisting(e.target.checked),
								className: "accent-[var(--md-primary)]"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Terapkan juga ke seluruh bot yang sudah terdaftar (overwrite setting fitur per-bot)" })]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "submit",
							disabled: busyId === "__global__",
							className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
							children: "Simpan Global Config"
						})]
					})]
				})]
			}),
			confirmResetSessionBot && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-md rounded-xl border border-[#F59E0B]/50 bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 text-[#92400E] dark:text-[#FBBF24]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-5 w-5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Logout & Hapus Sesi \"",
									confirmResetSessionBot.label,
									"\"?"
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Hanya folder sesi auth untuk bot ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: confirmResetSessionBot.id }),
								" yang akan dihapus. Nomor bot lainnya tidak akan terpengaruh."
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setConfirmResetSessionBot(null),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: "Batal"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => void handleDeleteSessionConfirmed(),
								className: "rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[var(--md-surface-dim)] hover:bg-[#FBBF24]",
								children: "Ya, Logout & Hapus Sesi"
							})]
						})
					]
				})
			}),
			confirmRemoveBot && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-md rounded-xl border border-[#F43F5E]/50 bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 text-[#9F1239] dark:text-[#FB7185]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-5 w-5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Hapus Permanen \"",
									confirmRemoveBot.label,
									"\"?"
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Tindakan ini menghentikan socket WhatsApp dan menghapus seluruh workspace & sesi auth di ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: confirmRemoveBot.workspaceDir
								}),
								"."
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setConfirmRemoveBot(null),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: "Batal"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => void handleRemoveBotConfirmed(),
								className: "rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[#FB7185] hover:text-[var(--md-surface-dim)]",
								children: "Ya, Hapus Bot"
							})]
						})
					]
				})
			})
		]
	});
};
export { MultiBotView };
