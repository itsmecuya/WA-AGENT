import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { At as Send, Pt as RefreshCw, Rt as Play, Sn as Activity, Wt as Lock, an as Eye, c as formatIndonesianTimeOnly, cn as Download, ht as Wifi, jt as Search, mn as Bot, o as formatIndonesianDateTime, yt as Terminal, zt as PhoneOff } from "./index-C9LcbYVl.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as FlaskConical } from "./flask-conical-Cj-Dijvy.js";
import { t as UserX } from "./user-x-DCmJP_HF.js";
import { n as CircleAlert, t as ScanEye } from "./scan-eye-BgUGm5X-.js";
import { t as Pause } from "./pause-BYhK33e5.js";
import { t as ArrowDown } from "./arrow-down-DzbRPQKH.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
// src/core/logsViewModel.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
function getLogSeverityTextColor(severity) {
	switch (severity) {
		case "SUCCESS": return "text-[#065F46] dark:text-[#34D399]";
		case "WARN": return "text-[#92400E] dark:text-[#FBBF24]";
		case "ERROR": return "text-[#9F1239] dark:text-[#FB7185]";
		default: return "text-[#6D28D9] dark:text-[#C084FC]";
	}
}
function getLogSeverityFilterClass(sev, active) {
	if (!active) return "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]";
	switch (sev) {
		case "INFO": return "bg-[#A855F7]/15 dark:bg-[#A855F7]/20 text-[#6D28D9] dark:text-[#C084FC] border border-[#A855F7]/40 dark:border-[#A855F7]/50";
		case "SUCCESS": return "bg-[#10B981]/15 dark:bg-[#10B981]/20 text-[#065F46] dark:text-[#34D399] border border-[#10B981]/40 dark:border-[#10B981]/50";
		case "WARN": return "bg-[#F59E0B]/15 dark:bg-[#F59E0B]/20 text-[#92400E] dark:text-[#FBBF24] border border-[#F59E0B]/40 dark:border-[#F59E0B]/50";
		case "ERROR": return "bg-[#F43F5E]/15 dark:bg-[#F43F5E]/20 text-[#9F1239] dark:text-[#FB7185] border border-[#F43F5E]/40 dark:border-[#F43F5E]/50";
		default: return "bg-[#6D47F5] dark:bg-[#9333EA] text-[#F8FAFC]";
	}
}
function getLogConnectionTone(state) {
	switch (state) {
		case "CONNECTED": return "text-[#065F46] dark:text-[#34D399] border-[#10B981]/40 bg-[#10B981]/10";
		case "ERROR":
		case "LOGGED_OUT": return "text-[#9F1239] dark:text-[#FB7185] border-[#F43F5E]/40 bg-[#F43F5E]/10";
		case "NETWORK_OFFLINE":
		case "QR_REQUIRED":
		case "PAIRING_CODE_REQUIRED": return "text-[#92400E] dark:text-[#FBBF24] border-[#F59E0B]/40 bg-[#F59E0B]/10";
		case "RECONNECTING":
		case "CONNECTING": return "text-[#6D28D9] dark:text-[#C084FC] border-[#A855F7]/40 bg-[#A855F7]/10";
		default: return "text-[#52525B] dark:text-[#A1A1AA] border-black/[0.08] dark:border-white/[0.08] bg-black/[0.04] dark:bg-[#030303]";
	}
}
function getLogReliabilityBadgeTone(lifecycleState) {
	if (lifecycleState === "READY") return "border-[#10B981]/40 dark:border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]";
	if (lifecycleState === "STARTING" || lifecycleState === "RESTARTING") return "border-[#F59E0B]/40 dark:border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]";
	return "border-[#F43F5E]/40 dark:border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]";
}
function getVisibleLogWindow(entries, showAll, windowSize = 120) {
	if (showAll || entries.length <= windowSize) return {
		visibleEntries: entries,
		hiddenCount: 0,
		isWindowed: false
	};
	const visibleEntries = entries.slice(-windowSize);
	return {
		visibleEntries,
		hiddenCount: entries.length - visibleEntries.length,
		isWindowed: true
	};
}
function shouldAutoScrollLogs(params) {
	return params.autoScroll && !params.userScrolledUp;
}
function formatExportedLogsText(entries, formatDateTime) {
	return entries.map((l) => `[${formatDateTime(l.timestampMs)}] [${l.category}] [${l.severity}] ${l.message}`).join("\n");
}
// src/components/LogsBridgeView.tsx
var import_jsx_runtime = require_jsx_runtime();
var ALL_BOT_LOG_CATEGORIES = [
	"CONNECTION",
	"STORY",
	"CALL",
	"GROUP",
	"VIEW_ONCE",
	"ANTI_DELETE",
	"ANTI_EDIT",
	"PRIORITY",
	"STICKER",
	"PLUGIN",
	"COMMAND",
	"POST_STORY",
	"CONTACTS",
	"AUTOMATION",
	"SCHEDULER",
	"QR_PDF",
	"WEBHOOK",
	"SECURITY",
	"BACKUP",
	"AI",
	"STORE",
	"PAYMENT",
	"NEWSLETTER",
	"SYSTEM"
];
var LOG_CATEGORY_FILTERS = ["ALL", ...ALL_BOT_LOG_CATEGORIES];
var SEVERITY_FILTERS = [
	"ALL",
	"INFO",
	"SUCCESS",
	"WARN",
	"ERROR"
];
function formatTerminalTime(timestampMs) {
	return formatIndonesianTimeOnly(timestampMs);
}
var LogsBridgeView = ({ info, config, logs, wsConnected = false, reliabilitySnap = null, onRetryBackend, onExecuteCommand, mockController, defaultAutoScroll = true, retentionLimit = 250, onClearLogs, onRefreshState }) => {
	const lang = config.language;
	const [severityFilter, setSeverityFilter] = import_react.useState("ALL");
	const [categoryFilter, setCategoryFilter] = import_react.useState("ALL");
	const [searchQuery, setSearchQuery] = import_react.useState("");
	const [autoScroll, setAutoScroll] = import_react.useState(defaultAutoScroll);
	const [userScrolledUp, setUserScrolledUp] = import_react.useState(false);
	const [probingBackend, setProbingBackend] = import_react.useState(false);
	const [commandInput, setCommandInput] = import_react.useState("");
	const [commandBusy, setCommandBusy] = import_react.useState(false);
	const [commandResult, setCommandResult] = import_react.useState(null);
	const [commandError, setCommandError] = import_react.useState(null);
	const [showAllLogs, setShowAllLogs] = import_react.useState(false);
	const terminalRef = import_react.useRef(null);
	const pendingScrollAnchorRef = import_react.useRef(null);
	import_react.useEffect(() => {
		setAutoScroll(defaultAutoScroll);
	}, [defaultAutoScroll]);
	const activeBotName = info.botLabel?.trim() || info.botId?.trim() || "Bot Utama";
	const activeBotId = info.botId?.trim() || "default";
	const filteredLogs = import_react.useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		return logs.filter((entry) => {
			if (severityFilter !== "ALL" && entry.severity !== severityFilter) return false;
			if (categoryFilter !== "ALL" && entry.category !== categoryFilter) return false;
			if (query) {
				if (!`${entry.category} ${entry.severity} ${entry.message}`.toLowerCase().includes(query)) return false;
			}
			return true;
		});
	}, [
		logs,
		severityFilter,
		categoryFilter,
		searchQuery
	]);
	const chronologicalLogs = import_react.useMemo(() => {
		if (filteredLogs.length <= 1) return filteredLogs;
		return [...filteredLogs].sort((a, b) => a.timestampMs - b.timestampMs);
	}, [filteredLogs]);
	const logWindow = import_react.useMemo(() => getVisibleLogWindow(chronologicalLogs, showAllLogs, 120), [chronologicalLogs, showAllLogs]);
	const scrollToBottom = () => {
		const el = terminalRef.current;
		if (!el) return;
		el.scrollTop = el.scrollHeight;
	};
	import_react.useEffect(() => {
		const el = terminalRef.current;
		const anchor = pendingScrollAnchorRef.current;
		if (el && anchor) {
			const delta = el.scrollHeight - anchor.prevScrollHeight;
			el.scrollTop = Math.max(0, anchor.prevScrollTop + delta);
			pendingScrollAnchorRef.current = null;
			return;
		}
		if (shouldAutoScrollLogs({
			autoScroll,
			userScrolledUp
		})) scrollToBottom();
	}, [
		chronologicalLogs,
		showAllLogs,
		autoScroll,
		userScrolledUp
	]);
	const handleTerminalScroll = () => {
		const el = terminalRef.current;
		if (!el) return;
		const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 36;
		if (nearBottom && userScrolledUp) setUserScrolledUp(false);
		else if (!nearBottom && !userScrolledUp) setUserScrolledUp(true);
	};
	const handleToggleAutoScroll = () => {
		setAutoScroll((prev) => {
			const next = !prev;
			if (next) {
				setUserScrolledUp(false);
				requestAnimationFrame(() => scrollToBottom());
			}
			return next;
		});
	};
	const handleJumpToLatest = () => {
		setUserScrolledUp(false);
		setAutoScroll(true);
		scrollToBottom();
	};
	const handleToggleShowAllLogs = () => {
		const el = terminalRef.current;
		if (el) pendingScrollAnchorRef.current = {
			prevScrollHeight: el.scrollHeight,
			prevScrollTop: el.scrollTop
		};
		setUserScrolledUp(true);
		setShowAllLogs((prev) => !prev);
	};
	const handleExportLogs = () => {
		const content = formatExportedLogsText(chronologicalLogs, formatIndonesianDateTime);
		const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		const safeBotSlug = activeBotId.replace(/[^a-z0-9_-]/gi, "_");
		a.href = url;
		a.download = `cuyara-${safeBotSlug}-running-bot-${Date.now()}.txt`;
		a.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 1e3);
	};
	const isLiveStreaming = !info.isMock && wsConnected;
	const isSocketReconnecting = !info.isMock && !wsConnected && (info.connectionState === "RECONNECTING" || info.connectionState === "CONNECTING" || info.connectionState === "NETWORK_OFFLINE");
	const connectionTone = getLogConnectionTone(info.connectionState);
	const handleProbeAndRecover = async () => {
		if (!onRetryBackend || probingBackend) return;
		setProbingBackend(true);
		try {
			await onRetryBackend();
		} finally {
			setProbingBackend(false);
		}
	};
	const runTerminalCommand = async (rawCmd) => {
		const trimmed = rawCmd.trim();
		if (!onExecuteCommand || !trimmed || commandBusy) return;
		setCommandBusy(true);
		setCommandError(null);
		try {
			const res = await onExecuteCommand(trimmed);
			setCommandResult(res);
		} catch (err) {
			setCommandError(err instanceof Error ? err.message : lang === "id" ? "Gagal menjalankan perintah di runtime bot." : "Failed to execute bot command.");
		} finally {
			setCommandBusy(false);
		}
	};
	const reliabilityBadgeTone = getLogReliabilityBadgeTone(reliabilitySnap?.lifecycleState);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-4",
		children: [
			!info.isMock && reliabilitySnap && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Activity, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-sm font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? "Diagnostik Koneksi Backend" : "Backend Connection Diagnostics"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${reliabilityBadgeTone}`,
									children: reliabilitySnap.lifecycleState
								})
							]
						}), onRetryBackend && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: probingBackend,
							onClick: () => void handleProbeAndRecover(),
							className: "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
								className: `h-3 w-3 text-[var(--md-primary)] ${probingBackend ? "animate-spin" : ""}`,
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: probingBackend ? lang === "id" ? "Memeriksa..." : "Checking..." : lang === "id" ? "Uji & Pulihkan Koneksi" : "Probe & Recover" })]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Readiness"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: [
										reliabilitySnap.ready ? "READY" : "WAITING",
										" ·",
										" ",
										wsConnected ? "WS LIVE" : "WS IDLE"
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Startup Duration"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: typeof reliabilitySnap.startupDurationMs === "number" ? `${reliabilitySnap.startupDurationMs} ms` : "-"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Health Latency"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: typeof reliabilitySnap.lastHealthLatencyMs === "number" ? `${reliabilitySnap.lastHealthLatencyMs} ms` : "-"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Restarts / Recovery"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: [
										reliabilitySnap.restartCount,
										"x",
										reliabilitySnap.lastRecoveredAtMs ? ` · ${formatTerminalTime(reliabilitySnap.lastRecoveredAtMs)}` : ""
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[11px]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "WA Reconnect Recovery"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: [
										info.reconnectRecoveryStatus ?? "IDLE",
										" · #",
										info.reconnectAttempts ?? 0,
										info.networkState ? ` (${info.networkState})` : ""
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Handler Latency"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: [
										"avg ",
										info.latencySummary?.avgLatencyMs ?? 0,
										"ms · slow",
										" ",
										info.latencySummary?.slowHandlersCount ?? 0
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Last Reconnect Reason"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)] truncate",
									title: info.lastReconnectReason ?? void 0,
									children: info.lastReconnectReason || "-"
								})]
							})
						]
					}),
					reliabilitySnap.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-lg border border-[#F43F5E]/35 bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[11px] space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2 text-[#9F1239] dark:text-[#FB7185]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-semibold",
									children: [
										"[",
										reliabilitySnap.lastError.domain,
										"]"
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: reliabilitySnap.lastError.category }),
								reliabilitySnap.lastError.httpStatus !== null && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["HTTP ", reliabilitySnap.lastError.httpStatus] }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface-variant)]",
									children: reliabilitySnap.lastError.localTime
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[var(--md-on-surface-variant)]",
									children: ["id:", reliabilitySnap.lastError.correlationId]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[var(--md-on-surface)] break-words",
							children: [
								reliabilitySnap.lastError.endpoint,
								": ",
								reliabilitySnap.lastError.message
							]
						})]
					})
				]
			}),
			info.isMock && mockController && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#F59E0B]/40 bg-[var(--md-surface-container)] p-4 sm:p-5 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
					children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(FlaskConical, {
							className: "mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-sm sm:text-base font-semibold text-[var(--md-on-surface)]",
							children: lang === "id" ? "Simulator Event Mock Adapter (Khusus Preview UI)" : "Mock Adapter Event Simulator (UI Preview Only)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Uji alur UI tanpa koneksi WhatsApp nyata. Setiap event tetap ditandai [MOCK] dan mematuhi toggle fitur Anda." : "Test UI workflows without a live WhatsApp socket. All triggered events stay clearly labeled [MOCK] and obey your active feature flags."
						})] })]
					})
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockHandshake();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wifi, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simulasi Handshake" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockIncomingStory();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Eye, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simulasi Story Masuk" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockIncomingCall();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:border-[#F59E0B]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(PhoneOff, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simulasi Panggilan" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockGroupStoryTag();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:border-[#F43F5E]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserX, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simulasi Tag Story Grup" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockViewOnce();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ScanEye, {
								className: "h-3.5 w-3.5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simulasi View Once" })]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-low)] shadow-sm",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2.5 min-w-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Terminal, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
										className: "font-mono text-sm font-semibold text-[var(--md-on-surface)] tracking-tight",
										children: [
											"cuyara@",
											activeBotId,
											":~# tail -f runtime.log"
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bot, {
										className: "h-3 w-3 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "truncate max-w-[180px] sm:max-w-[260px]",
										children: activeBotName
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${connectionTone}`,
									children: info.connectionState
								}),
								isLiveStreaming ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#10B981]/45 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#065F46] dark:text-[#34D399]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-2 w-2 rounded-full bg-[#10B981] animate-pulse" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "LIVE" })]
								}) : info.isMock ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400E] dark:text-[#FBBF24]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-2 w-2 rounded-full bg-[#F59E0B]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "MOCK PREVIEW" })]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#9F1239] dark:text-[#FB7185]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-2 w-2 rounded-full bg-[#F43F5E]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isSocketReconnecting ? "STREAM RECONNECTING" : "STREAM OFFLINE" })]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: handleToggleAutoScroll,
									className: `inline-flex min-h-[32px] items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${autoScroll && !userScrolledUp ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
									title: lang === "id" ? "Jeda atau lanjutkan auto-scroll tail -f" : "Pause or resume tail -f auto-scroll",
									children: autoScroll && !userScrolledUp ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Pause, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Auto-Scroll: ON" })] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Auto-Scroll: PAUSED" })] })
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleExportLogs,
									disabled: chronologicalLogs.length === 0,
									className: "inline-flex min-h-[32px] items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
										className: "h-3 w-3 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Export .txt" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: onClearLogs,
									disabled: logs.length === 0,
									className: "inline-flex min-h-[32px] items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185] hover:border-[#F43F5E]/60 disabled:opacity-45",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Clear" : "Clear" })]
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2.5 md:flex-row md:items-center md:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "inline-flex flex-wrap rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] p-0.5 font-mono text-[11px]",
								children: SEVERITY_FILTERS.map((sev) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setSeverityFilter(sev),
									className: `rounded px-2 py-1 font-semibold transition-colors ${getLogSeverityFilterClass(sev, severityFilter === sev)}`,
									children: sev
								}, sev))
							}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
								"aria-label": "Filter by log category",
								value: categoryFilter,
								onChange: (e) => setCategoryFilter(e.target.value),
								className: "min-h-[30px] rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
								children: LOG_CATEGORY_FILTERS.map((cat) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: cat,
									children: cat === "ALL" ? lang === "id" ? `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})` : `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})` : cat
								}, cat))
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative flex-1 md:w-56",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
									className: "pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--md-on-surface-muted)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: searchQuery,
									onChange: (e) => setSearchQuery(e.target.value),
									placeholder: lang === "id" ? "grep log runtime..." : "grep runtime logs...",
									"aria-label": lang === "id" ? "Cari log" : "Search logs",
									className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] py-1 pl-7 pr-2.5 font-mono text-[11px] text-[var(--md-on-surface)] placeholder-[#71717A] focus:border-[var(--md-primary)] focus:outline-none"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "shrink-0 font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
								children: [
									chronologicalLogs.length,
									"/",
									logs.length,
									" (cap ",
									retentionLimit,
									")"
								]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "relative bg-[var(--md-surface)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							ref: terminalRef,
							onScroll: handleTerminalScroll,
							className: "h-[58vh] min-h-[340px] max-h-[680px] overflow-y-auto px-3 py-3 sm:px-4 font-mono text-[12px] leading-[1.6] text-[var(--md-on-surface)] selection:bg-[var(--md-primary-container)]/30",
							children: chronologicalLogs.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "py-10 text-center font-mono text-xs text-[var(--md-on-surface-muted)]",
								children: logs.length === 0 ? lang === "id" ? "[--:--:--] [SYSTEM] [INFO] Menunggu output runtime bot..." : "[--:--:--] [SYSTEM] [INFO] Waiting for bot runtime output..." : lang === "id" ? "[FILTER] Tidak ada baris log yang cocok dengan filter aktif." : "[FILTER] No log lines match the active filter."
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-0.5",
								children: [
									chronologicalLogs.length > 120 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: logWindow.isWindowed ? lang === "id" ? `Menampilkan ${logWindow.visibleEntries.length} baris terbaru dari ${chronologicalLogs.length} log (optimasi WebView).` : `Showing latest ${logWindow.visibleEntries.length} of ${chronologicalLogs.length} logs (WebView performance mode).` : lang === "id" ? `Menampilkan seluruh ${chronologicalLogs.length} baris log.` : `Showing all ${chronologicalLogs.length} log lines.` }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: handleToggleShowAllLogs,
											className: "shrink-0 font-semibold text-[var(--md-primary)] hover:text-[var(--md-on-primary-container)]",
											children: logWindow.isWindowed ? lang === "id" ? `Tampilkan Semua (${chronologicalLogs.length})` : `Show All (${chronologicalLogs.length})` : lang === "id" ? `Ringkas 120 Terbaru` : `Collapse to Latest 120`
										})]
									}),
									logWindow.visibleEntries.map((entry) => {
										const sevColor = getLogSeverityTextColor(entry.severity);
										return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-start gap-x-1.5 rounded px-1 py-0.5 hover:bg-[var(--md-surface-container)] break-words",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "shrink-0 text-[var(--md-on-surface-muted)] tabular-nums",
													children: [
														"[",
														formatTerminalTime(entry.timestampMs),
														"]"
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "shrink-0 text-[var(--md-on-surface-variant)]",
													children: [
														"[",
														entry.category,
														"]"
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: `shrink-0 font-semibold ${sevColor}`,
													children: [
														"[",
														entry.severity,
														"]"
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "min-w-0 flex-1 text-[var(--md-on-surface)] whitespace-pre-wrap break-words",
													children: entry.message
												})
											]
										}, entry.id);
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "pt-1 font-mono text-[11px] text-[var(--md-on-surface-muted)] select-none",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-primary)]",
												children: "$"
											}),
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: isLiveStreaming ? "animate-pulse text-[var(--md-on-surface-variant)]" : "",
												children: isLiveStreaming ? "█" : "_"
											})
										]
									})
								]
							})
						}), (!autoScroll || userScrolledUp) && chronologicalLogs.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handleJumpToLatest,
							className: "absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-md border border-[var(--md-primary)]/60 bg-[var(--md-surface-dim)]/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--md-primary)] shadow-lg backdrop-blur hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowDown, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Ke Baris Terbaru" : "Jump to Latest" })]
						})]
					}),
					onExecuteCommand && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-3 space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => {
									e.preventDefault();
									runTerminalCommand(commandInput);
								},
								className: "flex flex-col gap-2 sm:flex-row sm:items-center",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-1 items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-3 py-1.5 font-mono text-xs focus-within:border-[var(--md-primary)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "shrink-0 font-semibold text-[var(--md-primary)]",
										children: [
											"cuyara@",
											activeBotId,
											":~#"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: commandInput,
										onChange: (e) => setCommandInput(e.target.value),
										placeholder: lang === "id" ? "Ketik perintah (mis. #menu, #status, #ping)..." : "Enter bot command (e.g. #menu, #status, #ping)...",
										"aria-label": lang === "id" ? "Konsol eksekusi perintah bot" : "Bot command console",
										className: "w-full bg-transparent text-[var(--md-on-surface)] placeholder-[#71717A] focus:outline-none"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-1.5",
									children: [[
										"#menu",
										"#status",
										"#ping",
										"#fitur"
									].map((preset) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: commandBusy,
										onClick: () => {
											setCommandInput(preset);
											runTerminalCommand(preset);
										},
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60 disabled:opacity-45",
										children: preset
									}, preset)), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: commandBusy || !commandInput.trim(),
										className: "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Send, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: commandBusy ? lang === "id" ? "Jalan..." : "Running..." : "Run" })]
									})]
								})]
							}),
							commandError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "mt-0.5 h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: commandError })]
							}),
							commandResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] p-3 font-mono text-[11px] space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: `inline-flex items-center gap-1.5 font-semibold ${commandResult.ok ? "text-[#065F46] dark:text-[#34D399]" : "text-[#9F1239] dark:text-[#FB7185]"}`,
										children: [commandResult.ok ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: commandResult.command || commandInput })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: commandResult.ok ? "text-[#065F46] dark:text-[#34D399]" : "text-[#9F1239] dark:text-[#FB7185]",
										children: commandResult.ok ? "OK" : "REJECTED"
									})]
								}), commandResult.output && /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
									className: "max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-[var(--md-on-surface)]",
									children: commandResult.output
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
								className: "h-3 w-3 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Output disanitasi otomatis (auth credentials, key, token, dan digit sensitif disensor)." : "Output auto-sanitized (auth credentials, keys, tokens, and sensitive digits redacted)." })]
						}), info.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-[#9F1239] dark:text-[#FB7185] truncate max-w-full sm:max-w-md",
							children: ["lastError: ", info.lastError]
						})]
					})
				]
			})
		]
	});
};
export { ALL_BOT_LOG_CATEGORIES, LogsBridgeView };
