import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { At as Send, C as ConfirmActionModal, Ct as Smartphone, E as PulseStatusDot, Et as ShieldCheck, Ft as Radio, Jt as Languages, N as controlApiClient, Nt as RotateCcw, Ot as ShieldAlert, Pt as RefreshCw, R as DEFAULT_EMOJI_PRESETS, Rt as Play, Sn as Activity, St as Sparkles, Wt as Lock, Yt as KeyRound, Zt as Heart, an as Eye, cn as Download, dn as Copy, gt as Users, jt as Search, l as formatLocalIsoDateSlug, mn as Bot, mt as Workflow, o as formatIndonesianDateTime, on as EyeOff, qt as LayoutDashboard, tn as Forward, vn as BellRing, vt as Thermometer, wt as SlidersHorizontal, yn as BatteryCharging, yt as Terminal, zt as PhoneOff } from "./index-C9LcbYVl.js";
import { n as parseGroupIdentity, r as toBaileysGroupJid } from "./groupIdentity-Dbce-jhf.js";
import { t as Save } from "./save-DHvXHLz_.js";
import { n as CircleAlert, t as ScanEye } from "./scan-eye-BgUGm5X-.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as MessageSquare } from "./message-square-BvUQYQCs.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Wallet } from "./wallet-D6jGiBX4.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as Database } from "./database-BOVeN92d.js";
import { t as History } from "./history-D8kItT7e.js";
import { t as Layers } from "./layers-ArHDLAeI.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Archive } from "./archive-B7-c8q6B.js";
import { t as ChartColumn } from "./chart-column-jgL3yQdJ.js";
import { t as Clock } from "./clock-D67shP_E.js";
import { t as Shield } from "./shield-B-Hv5zUu.js";
import { t as Upload } from "./upload-vm91JJlE.js";
import { t as UserX } from "./user-x-DCmJP_HF.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FilePenLine = createLucideIcon("file-pen-line", [
	["path", {
		d: "m18 5-2.414-2.414A2 2 0 0 0 14.172 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2",
		key: "142zxg"
	}],
	["path", {
		d: "M21.378 12.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z",
		key: "2t3380"
	}],
	["path", {
		d: "M8 18h1",
		key: "13wk12"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LockOpen = createLucideIcon("lock-open", [["rect", {
	width: "18",
	height: "11",
	x: "3",
	y: "11",
	rx: "2",
	ry: "2",
	key: "1w4ew1"
}], ["path", {
	d: "M7 11V7a5 5 0 0 1 9.9-1",
	key: "1mm8w8"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var MessageSquareOff = createLucideIcon("message-square-off", [
	["path", {
		d: "M19 19H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.7.7 0 0 1 2 21.286V5a2 2 0 0 1 1.184-1.826",
		key: "1wyg69"
	}],
	["path", {
		d: "m2 2 20 20",
		key: "1ooewy"
	}],
	["path", {
		d: "M8.656 3H20a2 2 0 0 1 2 2v11.344",
		key: "mhl4k6"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Server = createLucideIcon("server", [
	["rect", {
		width: "20",
		height: "8",
		x: "2",
		y: "2",
		rx: "2",
		ry: "2",
		key: "ngkwjq"
	}],
	["rect", {
		width: "20",
		height: "8",
		x: "2",
		y: "14",
		rx: "2",
		ry: "2",
		key: "iecqi9"
	}],
	["line", {
		x1: "6",
		x2: "6.01",
		y1: "6",
		y2: "6",
		key: "16zg32"
	}],
	["line", {
		x1: "6",
		x2: "6.01",
		y1: "18",
		y2: "18",
		key: "nzw8ys"
	}]
]);
// src/components/GeminiSmartAutoReplyPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var TONE_OPTIONS = [
	{
		id: "RAMAH",
		labelId: "Ramah & Hangat",
		labelEn: "Warm & Friendly",
		descId: "Sopan, empatik, dan menyenangkan",
		descEn: "Polite, empathetic, and welcoming",
		sampleId: "Halo kak! Terima kasih sudah menghubungi 😊 Ada yang bisa dibantu?"
	},
	{
		id: "PROFESIONAL",
		labelId: "Profesional",
		labelEn: "Professional",
		descId: "Formal, rapi, cocok untuk bisnis",
		descEn: "Formal, polished, business-ready",
		sampleId: "Selamat siang. Terima kasih atas pesan Anda. Mohon informasikan keperluannya."
	},
	{
		id: "SANTAI",
		labelId: "Santai & Akrab",
		labelEn: "Casual & Chill",
		descId: "Natural seperti obrolan teman",
		descEn: "Natural conversational vibe",
		sampleId: "Siap, halo! Lagi sibuk bentar nih, nanti langsung dibales ya."
	},
	{
		id: "CS_TOKO",
		labelId: "Admin / CS Toko",
		labelEn: "Store Support",
		descId: "Sigap, solutif, bantu order",
		descEn: "Helpful store customer service",
		sampleId: "Halo kak, stok masih tersedia. Boleh info mau pesan varian apa?"
	},
	{
		id: "HUMORIS",
		labelId: "Humoris Ringan",
		labelEn: "Light & Playful",
		descId: "Ceria dan santai tapi tetap sopan",
		descEn: "Upbeat yet polite & helpful",
		sampleId: "Halo! Bot penjaga HP lagi piket nih, bosnya sebentar lagi mampir 😄"
	},
	{
		id: "SINGKAT",
		labelId: "Singkat & Jelas",
		labelEn: "Concise & Direct",
		descId: "Padat, langsung ke inti pesan",
		descEn: "Short and to the point",
		sampleId: "Baik, pesan diterima. Akan segera ditindaklanjuti."
	}
];
var GeminiSmartAutoReplyPanel = ({ lang, onOpenAiSettings }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(true);
	const [saving, setSaving] = import_react.useState(false);
	const [feedback, setFeedback] = import_react.useState(null);
	const [enabled, setEnabled] = import_react.useState(false);
	const [tone, setTone] = import_react.useState("RAMAH");
	const [scope, setScope] = import_react.useState("private");
	const [replyLang, setReplyLang] = import_react.useState("auto");
	const [cooldownSec, setCooldownSec] = import_react.useState(12);
	const [maxSentences, setMaxSentences] = import_react.useState(3);
	const [includeSenderName, setIncludeSenderName] = import_react.useState(true);
	const [skipOwner, setSkipOwner] = import_react.useState(true);
	const [excludedNumbersText, setExcludedNumbersText] = import_react.useState("");
	const [customPersona, setCustomPersona] = import_react.useState("");
	const [businessContext, setBusinessContext] = import_react.useState("");
	const [testSender, setTestSender] = import_react.useState("Budi");
	const [testMessage, setTestMessage] = import_react.useState("");
	const [testIsGroup, setTestIsGroup] = import_react.useState(false);
	const [testing, setTesting] = import_react.useState(false);
	const [testError, setTestError] = import_react.useState(null);
	const [previewTurns, setPreviewTurns] = import_react.useState([]);
	const syncForm = (data) => {
		setSnapshot(data);
		setEnabled(data.enabled);
		setTone(data.tone);
		setScope(data.scope);
		setReplyLang(data.language);
		setCooldownSec(data.cooldownSec);
		setMaxSentences(data.maxReplySentences);
		setIncludeSenderName(data.includeSenderName);
		setSkipOwner(data.skipOwner !== false);
		setExcludedNumbersText((data.excludedNumbers ?? []).join(", "));
		setCustomPersona(data.customPersona);
		setBusinessContext(data.businessContext);
	};
	import_react.useEffect(() => {
		let active = true;
		controlApiClient.getGeminiAutoReply().then((data) => {
			if (active) syncForm(data);
		}).catch((err) => {
			if (active) setFeedback({
				type: "err",
				text: err instanceof Error ? err.message : "Gagal memuat pengaturan Smart Auto-Reply AI."
			});
		}).finally(() => {
			if (active) setLoading(false);
		});
		return () => {
			active = false;
		};
	}, []);
	const handleToggleEnabled = async () => {
		const next = !enabled;
		setEnabled(next);
		setSaving(true);
		setFeedback(null);
		try {
			const updated = await controlApiClient.updateGeminiAutoReply({ enabled: next });
			syncForm(updated);
			setFeedback({
				type: "ok",
				text: next ? lang === "id" ? "Smart Auto-Reply AI diaktifkan." : "Smart Auto-Reply AI enabled." : lang === "id" ? "Smart Auto-Reply AI dinonaktifkan." : "Smart Auto-Reply AI disabled."
			});
		} catch (err) {
			setEnabled(!next);
			setFeedback({
				type: "err",
				text: err instanceof Error ? err.message : "Gagal menyimpan status AI."
			});
		} finally {
			setSaving(false);
		}
	};
	const handleSaveSettings = async (e) => {
		e.preventDefault();
		setSaving(true);
		setFeedback(null);
		try {
			const parsedExcluded = excludedNumbersText.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
			const updated = await controlApiClient.updateGeminiAutoReply({
				enabled,
				tone,
				scope,
				language: replyLang,
				cooldownSec,
				maxReplySentences: maxSentences,
				includeSenderName,
				skipOwner,
				excludedNumbers: parsedExcluded,
				customPersona,
				businessContext
			});
			syncForm(updated);
			setFeedback({
				type: "ok",
				text: lang === "id" ? "Pengaturan kepribadian & konteks Smart Auto-Reply AI tersimpan." : "Smart Auto-Reply AI persona & context saved."
			});
		} catch (err) {
			setFeedback({
				type: "err",
				text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan."
			});
		} finally {
			setSaving(false);
		}
	};
	const handleRunTest = async (e) => {
		e.preventDefault();
		const cleanMsg = testMessage.trim();
		if (!cleanMsg || testing) return;
		setTesting(true);
		setTestError(null);
		const sender = testSender.trim() || "Pelanggan";
		try {
			const res = await controlApiClient.testGeminiAutoReply({
				messageText: cleanMsg,
				senderName: sender,
				isGroup: testIsGroup,
				tone,
				customPersona,
				businessContext,
				maxReplySentences: maxSentences,
				language: replyLang,
				includeSenderName
			});
			setPreviewTurns((prev) => [
				...prev.slice(-6),
				{
					role: "user",
					sender,
					text: cleanMsg
				},
				{
					role: "bot",
					sender: "CUYARA AI",
					text: res.replyText,
					tone: res.tone
				}
			]);
			setTestMessage("");
		} catch (err) {
			setTestError(err instanceof Error ? err.message : "Gagal mendapatkan balasan dari Gemini API.");
		} finally {
			setTesting(false);
		}
	};
	const handleClearContext = async () => {
		try {
			await controlApiClient.clearGeminiAutoReplyContext();
			setPreviewTurns([]);
			setTestError(null);
			setFeedback({
				type: "ok",
				text: lang === "id" ? "Riwayat konteks percakapan AI direset." : "AI chat context cleared."
			});
		} catch {}
	};
	const activeToneMeta = TONE_OPTIONS.find((t) => t.id === tone) ?? TONE_OPTIONS[0];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "bg-[var(--md-surface-container)] border border-[var(--md-primary)]/25 rounded-2xl p-4 sm:p-5 space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "w-10 h-10 rounded-xl bg-[var(--md-secondary-container)] flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "w-5 h-5 text-[var(--md-primary)]" })
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "text-sm sm:text-base font-bold text-[var(--md-on-surface)]",
							children: "Smart Auto-Reply AI (Gemini)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: `text-[11px] font-semibold px-2 py-0.5 rounded-md border ${enabled ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" : "bg-black/[0.05] dark:bg-zinc-800/80 text-[var(--md-on-surface-variant)] border-black/[0.08] dark:border-zinc-700"}`,
							children: enabled ? lang === "id" ? "AKTIF" : "ACTIVE" : lang === "id" ? "NONAKTIF" : "OFF"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-zinc-400 mt-0.5 leading-relaxed",
						children: lang === "id" ? "Balas pesan WhatsApp secara kontekstual dan natural menggunakan Gemini API dengan pilihan gaya bahasa / kepribadian bot." : "Reply to incoming WhatsApp messages contextually using Gemini API with customizable tone & persona."
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					disabled: loading || saving,
					onClick: () => void handleToggleEnabled(),
					"aria-pressed": enabled,
					className: `self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border shrink-0 ${enabled ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] border-[var(--md-primary)] hover:brightness-110" : "bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] border-black/[0.08] dark:border-white/[0.08] hover:border-[var(--md-primary)]/60"} disabled:opacity-50`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `w-2 h-2 rounded-full ${enabled ? "bg-[#F8FAFC] animate-pulse" : "bg-zinc-500"}` }), enabled ? lang === "id" ? "Matikan AI Reply" : "Disable AI Reply" : lang === "id" ? "Aktifkan AI Reply" : "Enable AI Reply"]
				})]
			}),
			feedback && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${feedback.type === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"}`,
				children: [feedback.type === "ok" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: feedback.text })]
			}),
			snapshot && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] px-3 py-2 rounded-xl bg-[var(--md-surface-dim)] border border-zinc-800",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[var(--md-on-surface-variant)]",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: `px-2 py-0.5 rounded border text-[11px] font-semibold ${snapshot.apiConfigured && snapshot.apiStatus !== "invalid_key" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"}`,
							children: snapshot.apiStatus === "invalid_key" ? "API Key Invalid" : snapshot.apiStatus === "quota_exceeded" ? "Kuota Penuh" : snapshot.apiStatus === "unavailable" ? "Layanan Sibuk" : snapshot.apiStatus === "disabled" ? "AI Global Nonaktif" : snapshot.apiConfigured ? "Gemini Global Siap" : "API Key Belum Diset"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Model: ", snapshot.model] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"Sumber:",
							" ",
							snapshot.keySource === "encrypted_store" ? "Pengaturan AI (Terenkripsi)" : snapshot.keySource === "env" ? "Environment Server" : "Belum diset"
						] }),
						snapshot.maskedKey && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Key: ", snapshot.maskedKey] }),
						typeof snapshot.lastLatencyMs === "number" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"Latency: ",
							snapshot.lastLatencyMs,
							" ms"
						] }),
						snapshot.lastStage && snapshot.lastStage !== "idle" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Stage: ", snapshot.lastStage] })
					]
				}), onOpenAiSettings && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onOpenAiSettings,
					className: "self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary)]/10 text-[var(--md-primary)] hover:bg-[var(--md-primary)]/20 font-semibold cursor-pointer shrink-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-3 h-3" }), lang === "id" ? "Atur Gemini API Key" : "Configure Gemini Key"]
				})]
			}),
			snapshot && (!snapshot.apiConfigured || snapshot.lastError) && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: `flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-xs px-3 py-2.5 rounded-xl border ${snapshot.apiStatus === "invalid_key" || snapshot.lastStage === "failed" ? "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200" : "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"}`,
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "w-4 h-4 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: snapshot.lastError ? snapshot.lastError : lang === "id" ? "Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI CUYARA Core (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI termasuk Smart Auto-Reply aktif otomatis." : "Gemini API key is not configured yet. Add it once in CUYARA Core AI Settings (QR/PDF/AI Tools > AI Assistant) to enable all AI features automatically." })]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
				onSubmit: (e) => void handleSaveSettings(e),
				className: "space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "text-xs font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, { className: "w-3.5 h-3.5 text-[var(--md-primary)]" }), lang === "id" ? "Tone / Kepribadian Balasan Bot" : "Bot Reply Tone / Personality"]
								}), snapshot && snapshot.replyCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[11px] text-zinc-400",
									children: [
										snapshot.replyCount,
										" ",
										lang === "id" ? "balasan terkirim" : "replies sent"
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5",
								children: TONE_OPTIONS.map((opt) => {
									const selected = tone === opt.id;
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setTone(opt.id),
										className: `text-left p-3 rounded-xl border transition-all cursor-pointer ${selected ? "bg-[var(--md-primary-container)]/15 border-[var(--md-primary)] text-[var(--md-on-surface)] shadow-[0_0_16px_rgba(147,51,234,0.18)]" : "bg-[var(--md-surface-dim)] border-zinc-800 text-[var(--md-on-surface-variant)] hover:border-zinc-700"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-xs font-bold",
												children: lang === "id" ? opt.labelId : opt.labelEn
											}), selected && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[11px] font-semibold text-[var(--md-primary)]",
												children: lang === "id" ? "Dipilih" : "Active"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] text-zinc-400 mt-0.5",
											children: lang === "id" ? opt.descId : opt.descEn
										})]
									}, opt.id);
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[11px] text-zinc-500 italic px-1",
								children: [
									lang === "id" ? "Contoh gaya:" : "Style example:",
									" “",
									activeToneMeta.sampleId,
									"”"
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-medium text-zinc-400",
									children: lang === "id" ? "Cakupan Chat" : "Chat Scope"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: scope,
									onChange: (e) => setScope(e.target.value),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "private",
											children: lang === "id" ? "Chat Pribadi" : "Private Only"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "all",
											children: lang === "id" ? "Semua Chat" : "All Chats"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "group",
											children: lang === "id" ? "Grup Saja" : "Groups Only"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-medium text-zinc-400",
									children: lang === "id" ? "Bahasa Balasan" : "Reply Language"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: replyLang,
									onChange: (e) => setReplyLang(e.target.value),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "auto",
											children: lang === "id" ? "Otomatis" : "Auto Detect"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "id",
											children: "Indonesia"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "en",
											children: "English"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-medium text-zinc-400",
									children: lang === "id" ? "Cooldown (detik)" : "Cooldown (sec)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 0,
									max: 3600,
									value: cooldownSec,
									onChange: (e) => setCooldownSec(Math.max(0, Number(e.target.value) || 0)),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-medium text-zinc-400",
									children: lang === "id" ? "Maks. Kalimat" : "Max Sentences"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 1,
									max: 6,
									value: maxSentences,
									onChange: (e) => setMaxSentences(Math.max(1, Math.min(6, Number(e.target.value) || 3))),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 lg:grid-cols-2 gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[11px] font-medium text-zinc-400",
								children: lang === "id" ? "Instruksi Kepribadian Khusus (Opsional)" : "Custom Persona Instructions (Optional)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 2,
								maxLength: 600,
								value: customPersona,
								onChange: (e) => setCustomPersona(e.target.value),
								placeholder: lang === "id" ? "Contoh: Panggil pengguna dengan \"Kak\", gunakan sapaan khas toko kami, hindari istilah teknis." : "Example: Always greet politely and keep answers easy to understand.",
								className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)] resize-y"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[11px] font-medium text-zinc-400",
								children: lang === "id" ? "Konteks Bisnis / Info Acuan Bot (Opsional)" : "Business / Knowledge Context (Optional)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 2,
								maxLength: 1200,
								value: businessContext,
								onChange: (e) => setBusinessContext(e.target.value),
								placeholder: lang === "id" ? "Contoh: Jam buka 08:00–21:00 WIB. Pengiriman via JNE/GoSend. Promo minggu ini gratis ongkir min. Rp100rb." : "Example: Open 09:00–18:00. Support inquiries are answered within 1 hour.",
								className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)] resize-y"
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
						className: "block space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-[11px] font-medium text-zinc-400",
							children: lang === "id" ? "Nomor Dikecualikan (Opsional, pisahkan dengan koma / spasi — mis: 62812xxx, 0813xxx)" : "Excluded Numbers (Optional, comma/space separated)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: excludedNumbersText,
							onChange: (e) => setExcludedNumbersText(e.target.value),
							placeholder: "6281234567890, 085712345678",
							className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)] cursor-pointer select-none",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: includeSenderName,
									onChange: (e) => setIncludeSenderName(e.target.checked),
									className: "accent-[var(--md-primary)] w-4 h-4 rounded"
								}), lang === "id" ? "Izinkan AI menyapa nama pengirim" : "Allow AI to greet sender by name"]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)] cursor-pointer select-none",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: skipOwner,
									onChange: (e) => setSkipOwner(e.target.checked),
									className: "accent-[var(--md-primary)] w-4 h-4 rounded"
								}), lang === "id" ? "Abaikan pesan Owner" : "Skip Owner messages"]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => void handleClearContext(),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:border-black/[0.14] dark:hover:border-zinc-700 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "w-3.5 h-3.5" }), lang === "id" ? "Reset Konteks" : "Clear Context"]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "submit",
								disabled: saving || loading,
								className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50 cursor-pointer",
								children: [saving ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "w-3.5 h-3.5" }), lang === "id" ? "Simpan Pengaturan AI" : "Save AI Settings"]
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "border-t border-zinc-800/80 pt-4 space-y-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-xs font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(MessageSquare, { className: "w-3.5 h-3.5 text-[var(--md-primary)]" }), lang === "id" ? "Simulasi Balasan Kontekstual Gemini" : "Test Gemini Contextual Reply"]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: testIsGroup,
								onChange: (e) => setTestIsGroup(e.target.checked),
								className: "accent-[var(--md-primary)]"
							}), lang === "id" ? "Simulasi Grup" : "Group Chat"]
						})]
					}),
					previewTurns.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "bg-[var(--md-surface-dim)] border border-zinc-800/80 rounded-xl p-3 space-y-2 max-h-56 overflow-y-auto",
						children: previewTurns.map((turn, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `flex flex-col ${turn.role === "bot" ? "items-end" : "items-start"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "text-[11px] text-zinc-500 mb-0.5 px-1",
								children: [turn.sender, turn.tone ? ` · ${turn.tone}` : ""]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: `max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${turn.role === "bot" ? "bg-[var(--md-primary-container)]/20 border border-[var(--md-primary)]/40 text-[var(--md-on-surface)]" : "bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface)]"}`,
								children: turn.text
							})]
						}, idx))
					}),
					testError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2 text-xs px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "w-4 h-4 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: testError })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleRunTest(e),
						className: "flex flex-col sm:flex-row gap-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: testSender,
								onChange: (e) => setTestSender(e.target.value),
								placeholder: lang === "id" ? "Nama pengirim" : "Sender name",
								className: "sm:w-36 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: testMessage,
								onChange: (e) => setTestMessage(e.target.value),
								placeholder: lang === "id" ? "Ketik contoh pesan masuk (mis: Halo kak, masih buka hari ini?)" : "Type sample incoming message...",
								className: "flex-1 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "submit",
								disabled: testing || !testMessage.trim(),
								className: "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer shrink-0",
								children: [testing ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Send, { className: "w-3.5 h-3.5" }), lang === "id" ? "Tes Balasan" : "Test Reply"]
							})
						]
					})
				]
			})
		]
	});
};
// src/components/OpsToolkitPanel.tsx
function formatRp(amount) {
	const rounded = Math.round(Number(amount) || 0);
	return `${rounded < 0 ? "-" : ""}Rp${Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
var OpsToolkitPanel = ({ lang }) => {
	const [subTab, setSubTab] = import_react.useState("cash");
	const [snap, setSnap] = import_react.useState(null);
	const [notice, setNotice] = import_react.useState(null);
	const [cashType, setCashType] = import_react.useState("IN");
	const [cashAmount, setCashAmount] = import_react.useState("");
	const [cashCategory, setCashCategory] = import_react.useState("Order");
	const [cashNote, setCashNote] = import_react.useState("");
	const [remTitle, setRemTitle] = import_react.useState("");
	const [remKind, setRemKind] = import_react.useState("ATTENDANCE");
	const [remTarget, setRemTarget] = import_react.useState("");
	const [remDate, setRemDate] = import_react.useState(() => formatLocalIsoDateSlug());
	const [remTime, setRemTime] = import_react.useState("08:00");
	const [remRepeat, setRemRepeat] = import_react.useState("ONCE");
	const [remMsg, setRemMsg] = import_react.useState("");
	const [healthEnabled, setHealthEnabled] = import_react.useState(false);
	const [minBatt, setMinBatt] = import_react.useState(20);
	const [maxTemp, setMaxTemp] = import_react.useState(42);
	const [cooldownMin, setCooldownMin] = import_react.useState(30);
	const [spikeAlert, setSpikeAlert] = import_react.useState(true);
	const [confirmDelete, setConfirmDelete] = import_react.useState(null);
	const [deleting, setDeleting] = import_react.useState(false);
	const load = async () => {
		try {
			const data = await controlApiClient.getOpsToolkit();
			setSnap(data);
			setHealthEnabled(data.deviceHealthSettings.enabled);
			setMinBatt(data.deviceHealthSettings.minBatteryPercent);
			setMaxTemp(data.deviceHealthSettings.maxTemperatureC);
			setCooldownMin(data.deviceHealthSettings.cooldownMinutes);
			setSpikeAlert(data.deviceHealthSettings.notifyOnDisconnectSpike);
		} catch {}
	};
	import_react.useEffect(() => {
		load();
	}, []);
	const handleAddCash = async (e) => {
		e.preventDefault();
		const num = Number(cashAmount.replace(/[^\d]/g, ""));
		if (!num || num <= 0) return;
		try {
			await controlApiClient.addCashEntry({
				type: cashType,
				amount: num,
				category: cashCategory,
				note: cashNote
			});
			setCashAmount("");
			setCashNote("");
			setNotice({
				ok: true,
				text: "Transaksi kas berhasil dicatat."
			});
			await load();
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Gagal mencatat kas."
			});
		}
	};
	const handleExportCsv = async () => {
		try {
			const csv = await controlApiClient.downloadCashCsv();
			const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `cuyara-kas-${formatLocalIsoDateSlug()}.csv`;
			a.click();
			URL.revokeObjectURL(url);
			setNotice({
				ok: true,
				text: "CSV kas berhasil diunduh."
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Gagal export CSV."
			});
		}
	};
	const handleAddReminder = async (e) => {
		e.preventDefault();
		if (!remTitle.trim() || !remTarget.trim() || !remMsg.trim()) return;
		try {
			await controlApiClient.upsertReminder({
				title: remTitle,
				kind: remKind,
				targetJid: remTarget,
				scheduleDate: remDate,
				scheduleTime: remTime,
				repeat: remRepeat,
				messageText: remMsg,
				confirmKeywords: remKind === "BILL" ? ["lunas", "sudah bayar"] : remKind === "ATTENDANCE" ? ["hadir"] : []
			});
			setRemTitle("");
			setRemMsg("");
			setNotice({
				ok: true,
				text: "Reminder interaktif tersimpan."
			});
			await load();
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Gagal menyimpan reminder."
			});
		}
	};
	const handleSaveHealth = async () => {
		try {
			await controlApiClient.updateDeviceHealthSettings({
				enabled: healthEnabled,
				minBatteryPercent: minBatt,
				maxTemperatureC: maxTemp,
				cooldownMinutes: cooldownMin,
				notifyOnDisconnectSpike: spikeAlert
			});
			setNotice({
				ok: true,
				text: "Pengaturan notifikasi kesehatan HP tersimpan."
			});
			await load();
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Gagal menyimpan."
			});
		}
	};
	const handleTestHealth = async () => {
		try {
			const res = await controlApiClient.reportDeviceHealth({
				batteryPercent: Math.max(5, minBatt - 5),
				isCharging: false,
				temperatureC: maxTemp + 1,
				source: "MANUAL_TEST"
			});
			setNotice({
				ok: true,
				text: res.sentToOwner ? "Peringatan uji coba terkirim ke WhatsApp Owner." : "Evaluasi berhasil. Hubungkan WhatsApp untuk menerima pesan uji coba."
			});
			await load();
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Gagal uji coba."
			});
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "bg-[var(--md-surface-container)] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "text-sm sm:text-base font-bold text-[var(--md-on-surface)]",
					children: lang === "id" ? "Kas, Reminder Interaktif & Kesehatan HP" : "Cashbook, Reminders & Device Health"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-zinc-400 mt-0.5",
					children: lang === "id" ? "Catat order (#catat/#rekap), absen/tagihan balas Hadir/Lunas (#absen), & pantau baterai/suhu HP." : "Track orders (#catat/#rekap), interactive attendance/bills (#absen), and monitor phone battery/temp."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex flex-wrap gap-1.5 bg-[var(--md-surface-dim)] p-1 rounded-xl border border-zinc-800",
					children: [
						{
							id: "cash",
							label: "Kas & Order",
							icon: Wallet
						},
						{
							id: "reminders",
							label: "Reminder & Absen",
							icon: BellRing
						},
						{
							id: "health",
							label: "Baterai & Suhu",
							icon: BatteryCharging
						}
					].map((t) => {
						const Icon = t.icon;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => setSubTab(t.id),
							className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${subTab === t.id ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-zinc-400 hover:text-zinc-100"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "w-3.5 h-3.5" }), t.label]
						}, t.id);
					})
				})]
			}),
			notice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${notice.ok ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"}`,
				children: [notice.ok ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: notice.text })]
			}),
			subTab === "cash" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-[11px] text-zinc-400",
										children: "Saldo Hari Ini"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-base font-bold text-[var(--md-on-surface)] mt-0.5",
										children: formatRp(snap?.cashSummaryToday.balance ?? 0)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "text-[11px] text-zinc-500 mt-0.5",
										children: [
											"+",
											formatRp(snap?.cashSummaryToday.totalIn ?? 0),
											" / -",
											formatRp(snap?.cashSummaryToday.totalOut ?? 0)
										]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-[11px] text-zinc-400",
										children: "Saldo Bulan Ini"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-base font-bold text-emerald-700 dark:text-emerald-300 mt-0.5",
										children: formatRp(snap?.cashSummaryMonth.balance ?? 0)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "text-[11px] text-zinc-500 mt-0.5",
										children: [snap?.cashSummaryMonth.count ?? 0, " transaksi"]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-[11px] text-zinc-400",
									children: "Total Semua"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-base font-bold text-[var(--md-primary)] mt-0.5",
									children: formatRp(snap?.cashSummaryAll.balance ?? 0)
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => void handleExportCsv(),
									className: "inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-[var(--md-surface-container-high)] border border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface)] hover:border-[var(--md-primary)] cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "CSV"]
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleAddCash(e),
						className: "grid grid-cols-1 sm:grid-cols-5 gap-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
								value: cashType,
								onChange: (e) => setCashType(e.target.value),
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "IN",
									children: "Pemasukan (+)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "OUT",
									children: "Pengeluaran (-)"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								inputMode: "numeric",
								value: cashAmount,
								onChange: (e) => setCashAmount(e.target.value),
								placeholder: "Nominal (cth: 50000)",
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: cashCategory,
								onChange: (e) => setCashCategory(e.target.value),
								placeholder: "Kategori",
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: cashNote,
								onChange: (e) => setCashNote(e.target.value),
								placeholder: "Catatan order...",
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "submit",
								className: "inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-3.5 h-3.5" }), "Catat"]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "space-y-1.5 max-h-56 overflow-y-auto",
						children: (snap?.cashEntries ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-zinc-500 text-center py-4",
							children: [
								"Belum ada catatan kas. Kirim ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "text-[var(--md-primary)]",
									children: "#catat masuk 50000 order"
								}),
								" di WhatsApp atau tambah di atas."
							]
						}) : (snap?.cashEntries ?? []).slice(0, 30).map((entry) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-2 bg-[var(--md-surface-dim)] border border-black/[0.08] dark:border-white/[0.08] rounded-xl px-3 py-2 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: `font-bold ${entry.type === "IN" ? "text-emerald-400" : "text-rose-400"}`,
											children: [entry.type === "IN" ? "+" : "-", formatRp(entry.amount)]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[11px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-zinc-800 text-[var(--md-on-surface-variant)]",
											children: entry.category
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[11px] text-zinc-500",
											children: entry.source
										})
									]
								}), entry.note && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-zinc-400 truncate mt-0.5",
									children: entry.note
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setConfirmDelete({
									kind: "cash",
									id: entry.id,
									label: `${entry.type === "IN" ? "+" : "-"}${formatRp(entry.amount)} (${entry.category})`
								}),
								className: "p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0",
								title: "Hapus",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
							})]
						}, entry.id))
					})
				]
			}),
			subTab === "reminders" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleAddReminder(e),
					className: "grid grid-cols-1 sm:grid-cols-3 gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: remTitle,
							onChange: (e) => setRemTitle(e.target.value),
							placeholder: "Judul (cth: Absen Piket / Tagihan WiFi)",
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
							value: remKind,
							onChange: (e) => setRemKind(e.target.value),
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "ATTENDANCE",
									children: "Absen Grup (balas Hadir)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "BILL",
									children: "Tagihan (balas Lunas)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "BIRTHDAY",
									children: "Ulang Tahun / Pengingat"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: remTarget,
							onChange: (e) => setRemTarget(e.target.value),
							placeholder: "Nomor WA / JID Grup (@g.us)",
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "date",
							value: remDate,
							onChange: (e) => setRemDate(e.target.value),
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "time",
							value: remTime,
							onChange: (e) => setRemTime(e.target.value),
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
							value: remRepeat,
							onChange: (e) => setRemRepeat(e.target.value),
							className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "ONCE",
									children: "Sekali"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "DAILY",
									children: "Harian"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "MONTHLY",
									children: "Bulanan"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "YEARLY",
									children: "Tahunan"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: remMsg,
							onChange: (e) => setRemMsg(e.target.value),
							placeholder: "Isi pesan pengingat...",
							className: "sm:col-span-2 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							className: "inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-3.5 h-3.5" }), "Simpan Reminder"]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "space-y-2 max-h-56 overflow-y-auto",
					children: (snap?.reminders ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-xs text-zinc-500 text-center py-4",
						children: [
							"Belum ada reminder. Bisa juga ketik ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "text-[var(--md-primary)]",
								children: "#absen Rapat Malam"
							}),
							" langsung di grup WA."
						]
					}) : (snap?.reminders ?? []).map((rem) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-bold text-[var(--md-on-surface)]",
											children: rem.title
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-[11px] px-1.5 py-0.5 rounded bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]",
											children: [
												rem.kind,
												" · ",
												rem.repeat
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-[11px] text-zinc-400",
											children: [
												rem.scheduleDate,
												" ",
												rem.scheduleTime
											]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-zinc-400 truncate mt-0.5",
									children: rem.targetJid
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[11px] text-emerald-400 mt-0.5",
									children: [
										"Terkonfirmasi: ",
										rem.confirmations.length,
										" orang",
										rem.confirmations.length > 0 ? ` (${rem.confirmations.slice(0, 3).map((c) => c.senderName).join(", ")})` : ""
									]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1.5 shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: async () => {
									await controlApiClient.clearReminderConfirmations(rem.id);
									await load();
								},
								className: "p-1.5 rounded-lg bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer",
								title: "Reset konfirmasi",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "w-3.5 h-3.5" })
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setConfirmDelete({
									kind: "reminder",
									id: rem.id,
									label: rem.title
								}),
								className: "p-1.5 rounded-lg bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer",
								title: "Hapus",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
							})]
						})]
					}, rem.id))
				})]
			}),
			subTab === "health" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4",
				children: [
					snap?.lastDeviceHealth && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(BatteryCharging, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-[11px] text-zinc-400",
									children: "Baterai Terakhir"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "font-bold text-[var(--md-on-surface)]",
									children: [
										snap.lastDeviceHealth.batteryPercent,
										"% ",
										snap.lastDeviceHealth.isCharging ? "⚡" : ""
									]
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3 flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Thermometer, { className: "w-4 h-4 text-amber-400 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-[11px] text-zinc-400",
									children: "Suhu HP"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "font-bold text-[var(--md-on-surface)]",
									children: [snap.lastDeviceHealth.temperatureC, "°C"]
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-[11px] text-zinc-400",
									children: "Status Termal"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "font-bold text-[var(--md-on-surface)]",
									children: [snap.lastDeviceHealth.thermalState ?? "NORMAL", snap.lastDeviceHealth.thermalStatus && snap.lastDeviceHealth.thermalStatus !== "UNKNOWN" ? ` · OS:${snap.lastDeviceHealth.thermalStatus}` : ""]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "text-[11px] text-zinc-400",
									children: "Putus Koneksi (Jendela Aktif)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "font-bold text-[var(--md-on-surface)]",
									children: [snap.recentDisconnectCount, "x"]
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-zinc-400",
									children: "Batas Baterai Rendah (%)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 5,
									max: 80,
									value: minBatt,
									onChange: (e) => setMinBatt(Number(e.target.value) || 20),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-zinc-400",
									children: "Batas Suhu Panas (°C)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 30,
									max: 65,
									value: maxTemp,
									onChange: (e) => setMaxTemp(Number(e.target.value) || 42),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-zinc-400",
									children: "Cooldown Notifikasi (menit)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 5,
									max: 360,
									value: cooldownMin,
									onChange: (e) => setCooldownMin(Number(e.target.value) || 30),
									className: "w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-[var(--md-on-surface)]"
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-4 text-xs text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "inline-flex items-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: healthEnabled,
								onChange: (e) => setHealthEnabled(e.target.checked),
								className: "accent-[var(--md-primary)] w-4 h-4"
							}), "Aktifkan peringatan baterai & suhu ke WA Owner"]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "inline-flex items-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: spikeAlert,
								onChange: (e) => setSpikeAlert(e.target.checked),
								className: "accent-[var(--md-primary)] w-4 h-4"
							}), "Peringatan lonjakan disconnect (≥3x / 15 mnt)"]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => void handleSaveHealth(),
							className: "px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer",
							children: "Simpan Pengaturan"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => void handleTestHealth(),
							className: "px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-surface-container-high)] border border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface)] hover:border-[var(--md-primary)] cursor-pointer",
							children: "Uji Kirim Alert ke WA"
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(confirmDelete),
				title: confirmDelete?.kind === "cash" ? "Hapus Catatan Kas?" : "Hapus Reminder Interaktif?",
				description: confirmDelete ? `Data "${confirmDelete.label}" akan dihapus permanen dari penyimpanan bot.` : "",
				confirmLabel: "Ya, Hapus",
				busy: deleting,
				onCancel: () => setConfirmDelete(null),
				onConfirm: () => {
					if (!confirmDelete) return;
					(async () => {
						setDeleting(true);
						try {
							if (confirmDelete.kind === "cash") await controlApiClient.deleteCashEntry(confirmDelete.id);
							else await controlApiClient.deleteReminder(confirmDelete.id);
							await load();
							setConfirmDelete(null);
						} catch (err) {
							setNotice({
								ok: false,
								text: err instanceof Error ? err.message : "Gagal menghapus data."
							});
						} finally {
							setDeleting(false);
						}
					})();
				}
			})
		]
	});
};
// src/core/groupFeatureRegistry.ts
var CUYARA_FEATURE_REGISTRY = [
	{
		id: "group.tagall",
		category: "GROUP_MANAGEMENT",
		nameId: "TagAll (Mention Semua Anggota)",
		nameEn: "TagAll (Mention All Members)",
		descriptionId: "Memanggil semua anggota grup dengan menyebut daftar anggota secara bertahap (chunking aman untuk grup besar).",
		descriptionEn: "Mentions all group members using safe participant chunking for large groups.",
		commands: ["tagall"],
		example: "!tagall Rapat dimulai 10 menit lagi.",
		defaultEnabled: true,
		defaultCooldownSec: 30,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: true,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Didukung Baileys lewat daftar mentions metadata grup. Untuk auto-hapus pesan pengirim lain setelah selesai, bot harus berstatus Admin Grup.",
		capabilityNoteEn: "Supported via Baileys group metadata mentions. Deleting another sender command automatically requires bot Group Admin.",
		permissionLabelId: "Admin Grup / Pemilik Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / Group Owner / App Owner",
		commonErrorCauseId: "Cooldown masih aktif, metadata grup gagal dimuat, atau bot bukan anggota grup.",
		commonErrorCauseEn: "Cooldown active, group metadata unavailable, or bot not in group.",
		uiSection: "GROUP_TOOLS"
	},
	{
		id: "group.hidetag",
		category: "GROUP_MANAGEMENT",
		nameId: "HideTag (Mention Tanpa Daftar @)",
		nameEn: "HideTag (Clean Mention)",
		descriptionId: "Mengirim pengumuman ke grup sambil menandai seluruh anggota tanpa menuliskan deretan @nomor panjang di isi teks.",
		descriptionEn: "Sends a group message mentioning all participants without listing visible @numbers in the body.",
		commands: ["hidetag"],
		example: "!hidetag Mohon cek pengumuman terbaru.",
		defaultEnabled: true,
		defaultCooldownSec: 30,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: true,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Catatan jujur WhatsApp: teks tidak menampilkan @nomor, namun aplikasi WhatsApp penerima tetap memunculkan notifikasi mention sesuai aturan klien WhatsApp.",
		capabilityNoteEn: "Honest WhatsApp note: text omits @numbers, though WhatsApp clients still trigger standard mention alerts.",
		permissionLabelId: "Admin Grup / Pemilik Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / Group Owner / App Owner",
		commonErrorCauseId: "Grup sangat besar melebihi batas chunk mention atau cooldown sedang aktif.",
		commonErrorCauseEn: "Very large group or active cooldown.",
		uiSection: "GROUP_TOOLS"
	},
	{
		id: "group.autodelete_command",
		category: "GROUP_MANAGEMENT",
		nameId: "Auto-Hapus Pesan Perintah",
		nameEn: "Auto-Delete Command Message",
		descriptionId: "Menghapus pesan command pemicu (misalnya !tagall / !hidetag) untuk semua orang secara selektif hanya setelah balasan bot sukses terkirim.",
		descriptionEn: "Selectively revokes trigger command messages for everyone only after the bot reply succeeds.",
		commands: ["autodelcmd"],
		example: "!autodelcmd on",
		defaultEnabled: true,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Menggunakan Delete for Everyone (protocolMessage REVOKE). Jika pengirim bukan akun bot dan bot bukan Admin Grup, WhatsApp akan menolak revoke dan kegagalan dicatat tanpa membatalkan hasil utama.",
		capabilityNoteEn: "Uses Delete for Everyone (REVOKE). Deleting another member command requires Bot Group Admin.",
		permissionLabelId: "Bot wajib Admin Grup (untuk hapus command anggota lain)",
		permissionLabelEn: "Bot must be Group Admin for other users commands",
		commonErrorCauseId: "Bot bukan Admin Grup atau pesan sudah lebih dulu dihapus.",
		commonErrorCauseEn: "Bot is not Group Admin or message was already deleted.",
		uiSection: "GROUP_TOOLS"
	},
	{
		id: "group.tagadmin",
		category: "GROUP_MANAGEMENT",
		nameId: "TagAdmin (Panggil Semua Admin)",
		nameEn: "TagAdmin (Mention Admins)",
		descriptionId: "Menyebut seluruh admin dan pemilik grup berdasarkan metadata grup terkini.",
		descriptionEn: "Mentions all group admins and the group owner from live group metadata.",
		commands: ["tagadmin", "adminlist"],
		example: "!tagadmin Mohon bantu cek laporan anggota.",
		defaultEnabled: true,
		defaultCooldownSec: 20,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_MEMBER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Mengambil daftar peserta dengan peran admin atau superadmin dari metadata grup.",
		capabilityNoteEn: "Reads participants with admin or superadmin roles from live group metadata.",
		permissionLabelId: "Semua Anggota Grup (dapat dibatasi ke Admin di pengaturan)",
		permissionLabelEn: "Group Members (configurable)",
		commonErrorCauseId: "Metadata grup tidak tersedia atau cooldown sedang aktif.",
		commonErrorCauseEn: "Group metadata unavailable or cooldown active.",
		uiSection: "GROUP_TOOLS"
	},
	{
		id: "group.info",
		category: "GROUP_MANAGEMENT",
		nameId: "GroupInfo (Informasi Lengkap Grup)",
		nameEn: "GroupInfo (Group Summary)",
		descriptionId: "Menampilkan nama, deskripsi, jumlah anggota, daftar admin, status pengaturan grup, serta status hak admin bot.",
		descriptionEn: "Shows group name, description, member count, admin list, readable settings, and bot admin status.",
		commands: ["groupinfo", "infogrup"],
		example: "!groupinfo",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_MEMBER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan socket groupMetadata aktual.",
		capabilityNoteEn: "Reads live Baileys groupMetadata.",
		permissionLabelId: "Anggota Grup",
		permissionLabelEn: "Group Member",
		commonErrorCauseId: "Command dijalankan di luar grup atau metadata belum tersinkron.",
		commonErrorCauseEn: "Run outside a group or metadata unavailable.",
		uiSection: "GROUP_IDENTITY"
	},
	{
		id: "group.promote",
		category: "GROUP_MANAGEMENT",
		nameId: "Promote Admin Grup",
		nameEn: "Promote Group Admin",
		descriptionId: "Menaikkan anggota terpilih menjadi Admin Grup.",
		descriptionEn: "Promotes a selected group member to Group Admin.",
		commands: ["promote"],
		example: "!promote @anggota",
		defaultEnabled: true,
		defaultCooldownSec: 3,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Membutuhkan bot berstatus Admin Grup.",
		capabilityNoteEn: "Requires Bot to be Group Admin.",
		permissionLabelId: "Admin Grup / Pemilik Grup (+ Bot Admin)",
		permissionLabelEn: "Group Admin / Owner (+ Bot Admin)",
		commonErrorCauseId: "Bot bukan Admin Grup, target belum disebut/reply, atau target sudah admin.",
		commonErrorCauseEn: "Bot is not Group Admin, missing target, or target already admin.",
		uiSection: "GROUP_IDENTITY"
	},
	{
		id: "group.demote",
		category: "GROUP_MANAGEMENT",
		nameId: "Demote Admin Grup",
		nameEn: "Demote Group Admin",
		descriptionId: "Mencabut status Admin Grup anggota dengan proteksi agar pembuat grup (superadmin) dan akun bot tidak diturunkan sembarangan.",
		descriptionEn: "Removes admin role with protection for group creator and bot account.",
		commands: ["demote"],
		example: "!demote @admin",
		defaultEnabled: true,
		defaultCooldownSec: 3,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Dilengkapi proteksi target terhadap Group Owner (superadmin) dan bot sendiri.",
		capabilityNoteEn: "Includes safety checks preventing demoting superadmin or self.",
		permissionLabelId: "Admin Grup / Pemilik Grup (+ Bot Admin)",
		permissionLabelEn: "Group Admin / Owner (+ Bot Admin)",
		commonErrorCauseId: "Target adalah pemilik utama grup (superadmin) atau bot bukan admin.",
		commonErrorCauseEn: "Target is group owner or bot lacks admin rights.",
		uiSection: "GROUP_IDENTITY",
		destructiveAction: true
	},
	{
		id: "group.resetlink",
		category: "GROUP_MANAGEMENT",
		nameId: "ResetLink Undangan Grup",
		nameEn: "Reset Group Invite Link",
		descriptionId: "Mencabut tautan undangan grup lama dan membuat tautan undangan baru dari WhatsApp.",
		descriptionEn: "Revokes the current group invite link and generates a new invite URL.",
		commands: ["resetlink", "linkgrup"],
		example: "!resetlink",
		defaultEnabled: true,
		defaultCooldownSec: 10,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Memanggil groupRevokeInvite(). Tautan undangan lama otomatis tidak berlaku setelah dikonfirmasi WhatsApp.",
		capabilityNoteEn: "Calls groupRevokeInvite(); old invite URL is invalidated by WhatsApp.",
		permissionLabelId: "Admin Grup / Pemilik Grup (+ Bot Admin)",
		permissionLabelEn: "Group Admin / Owner (+ Bot Admin)",
		commonErrorCauseId: "Bot bukan Admin Grup.",
		commonErrorCauseEn: "Bot is not Group Admin.",
		uiSection: "GROUP_IDENTITY",
		destructiveAction: true
	},
	{
		id: "group.setname",
		category: "GROUP_MANAGEMENT",
		nameId: "SetName (Ubah Nama Grup)",
		nameEn: "Set Group Name",
		descriptionId: "Mengubah subjek/nama grup dengan validasi panjang 1–100 karakter.",
		descriptionEn: "Updates the group subject with 1–100 character validation.",
		commands: ["setname"],
		example: "!setname Komunitas CUYARA Resmi",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Memerlukan hak Admin Grup jika grup membatasi edit info (restrict).",
		capabilityNoteEn: "Requires Bot Admin when group info editing is restricted to admins.",
		permissionLabelId: "Admin Grup / Pemilik Grup (+ Bot Admin jika dibatasi)",
		permissionLabelEn: "Group Admin / Owner (+ Bot Admin if restricted)",
		commonErrorCauseId: "Nama terlalu panjang (>100 karakter) atau bot bukan admin saat info grup terkunci.",
		commonErrorCauseEn: "Name too long or bot lacks admin permission.",
		uiSection: "GROUP_IDENTITY"
	},
	{
		id: "group.setdesc",
		category: "GROUP_MANAGEMENT",
		nameId: "SetDesc (Ubah Deskripsi Grup)",
		nameEn: "Set Group Description",
		descriptionId: "Mengubah deskripsi grup dengan validasi panjang hingga 2.048 karakter.",
		descriptionEn: "Updates the group description (up to 2,048 characters).",
		commands: ["setdesc"],
		example: "!setdesc Grup diskusi resmi anggota.",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Memerlukan hak Admin Grup saat pengaturan edit info grup terkunci.",
		capabilityNoteEn: "Requires Bot Admin when info editing is restricted.",
		permissionLabelId: "Admin Grup / Pemilik Grup (+ Bot Admin jika dibatasi)",
		permissionLabelEn: "Group Admin / Owner (+ Bot Admin if restricted)",
		commonErrorCauseId: "Deskripsi melebihi 2.048 karakter atau bot bukan admin.",
		commonErrorCauseEn: "Description exceeds 2,048 chars or bot lacks admin rights.",
		uiSection: "GROUP_IDENTITY"
	},
	{
		id: "group.rules",
		category: "GROUP_MANAGEMENT",
		nameId: "GroupRules (Aturan per Grup)",
		nameEn: "Group Rules",
		descriptionId: "Menyimpan, menampilkan, dan mengedit aturan khusus untuk tiap grup.",
		descriptionEn: "Stores, displays, and edits separate group rules per group.",
		commands: ["rules", "aturan"],
		example: "!rules set 1. Dilarang spam | 2. Gunakan bahasa sopan",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_MEMBER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Dibaca dan disimpan langsung di konfigurasi terpusat per grup.",
		capabilityNoteEn: "Persisted per group in central configuration.",
		permissionLabelId: "Lihat: Semua Anggota · Ubah: Admin Grup / Pemilik",
		permissionLabelEn: "View: Members · Edit: Group Admin / Owner",
		commonErrorCauseId: "Aturan grup belum diisi oleh admin.",
		commonErrorCauseEn: "Group rules not set yet.",
		uiSection: "GROUP_IDENTITY"
	},
	{
		id: "group.welcome",
		category: "GROUP_MANAGEMENT",
		nameId: "Welcome & Goodbye Anggota",
		nameEn: "Welcome & Goodbye Messages",
		descriptionId: "Mengirim sambutan otomatis saat anggota masuk atau berpisah saat keluar dengan placeholder aman ({user}, {group}, {count}).",
		descriptionEn: "Sends automated sanitized greeting/farewell messages on group participant join/leave.",
		commands: ["welcome", "goodbye"],
		example: "!welcome on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Dipicu oleh event group-participants.update (add/remove) dari WhatsApp.",
		capabilityNoteEn: "Triggered by Baileys group-participants.update add/remove events.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Event peserta tidak dikirim oleh WhatsApp pada grup komunitas tertentu.",
		commonErrorCauseEn: "Participant events may not arrive in certain announcement communities.",
		uiSection: "GROUP_ENGAGEMENT"
	},
	{
		id: "group.tagnewmember",
		category: "GROUP_MANAGEMENT",
		nameId: "TagNewMember (Mention Anggota Baru)",
		nameEn: "Tag New Member",
		descriptionId: "Otomatis menandai (@mention) anggota baru segera setelah event bergabung diterima dan terverifikasi.",
		descriptionEn: "Automatically mentions newly joined participants upon verified join event.",
		commands: ["tagnewmember"],
		example: "!tagnewmember on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan daftar mentions ke JID anggota yang benar-benar bergabung.",
		capabilityNoteEn: "Mentions verified joined JIDs from participant add events.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Grup menutup izin kirim pesan untuk bot (announce mode tanpa admin).",
		commonErrorCauseEn: "Group is in announcement-only mode and bot is not admin.",
		uiSection: "GROUP_ENGAGEMENT"
	},
	{
		id: "group.poll",
		category: "GROUP_MANAGEMENT",
		nameId: "Poll WhatsApp Resmi",
		nameEn: "WhatsApp Poll",
		descriptionId: "Membuat polling resmi WhatsApp dengan 2–12 pilihan jawaban.",
		descriptionEn: "Creates native WhatsApp polls with 2–12 selectable options.",
		commands: ["poll", "polling"],
		example: "!poll Jadwal kumpul? | Sabtu | Minggu | Online",
		defaultEnabled: true,
		defaultCooldownSec: 15,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Didukung penuh melalui payload Baileys { poll: { name, values, selectableCount } }.",
		capabilityNoteEn: "Supported via native Baileys poll payload.",
		permissionLabelId: "Admin Grup (atau Anggota bila diizinkan)",
		permissionLabelEn: "Group Admin (or Members if allowed)",
		commonErrorCauseId: "Format salah (butuh tanda \"|\" minimal 2 opsi) atau opsi melebihi 12.",
		commonErrorCauseEn: "Missing \"|\" separator, fewer than 2 options, or over 12 options.",
		uiSection: "GROUP_ENGAGEMENT"
	},
	{
		id: "group.pin",
		category: "GROUP_MANAGEMENT",
		nameId: "Pin / Unpin Pesan Grup",
		nameEn: "Pin / Unpin Group Message",
		descriptionId: "Menyematkan atau melepas sematan pesan yang di-reply dalam grup (durasi 24 jam, 7 hari, atau 30 hari).",
		descriptionEn: "Pins or unpins a replied message in the group (24h, 7d, or 30d).",
		commands: ["pin", "unpin"],
		example: "!pin 7d (reply pesan target)",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Mengirim PinInChat via Baileys 7.0.2. Keberhasilan tergantung dukungan grup & status Admin Bot bila pengaturan grup membatasi anggota.",
		capabilityNoteEn: "Uses Baileys 7.0.2 PinInChat protocol; requires group support and Bot Admin when restricted.",
		permissionLabelId: "Admin Grup (+ Bot Admin bila grup dibatasi)",
		permissionLabelEn: "Group Admin (+ Bot Admin when restricted)",
		commonErrorCauseId: "Tidak me-reply pesan target, bot bukan admin, atau WhatsApp menolak PinInChat.",
		commonErrorCauseEn: "No quoted target message, bot lacks admin, or WhatsApp rejected PinInChat.",
		uiSection: "GROUP_ENGAGEMENT"
	},
	{
		id: "mod.antilink",
		category: "MODERATION",
		nameId: "AntiLink + Whitelist Domain",
		nameEn: "AntiLink + Domain Whitelist",
		descriptionId: "Mendeteksi tautan di grup dengan daftar domain diizinkan (whitelist), pengecualian admin, dan mode monitor/hapus/peringatan.",
		descriptionEn: "Detects group links with domain whitelist exceptions, admin exemption, and monitor/delete/warn modes.",
		commands: ["antilink"],
		example: "!antilink on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Mode DELETE dan KICK memerlukan bot berstatus Admin Grup. URL pada whitelist tidak diblokir.",
		capabilityNoteEn: "DELETE and KICK modes require Bot Group Admin. Whitelisted domains are allowed.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi (Hapus pesan butuh Bot Admin)",
		permissionLabelEn: "Group Admin / App Owner (Delete needs Bot Admin)",
		commonErrorCauseId: "Mode DELETE dipilih tetapi bot belum dijadikan Admin Grup.",
		commonErrorCauseEn: "DELETE mode active while bot is not Group Admin.",
		uiSection: "MODERATION"
	},
	{
		id: "mod.antispam",
		category: "MODERATION",
		nameId: "AntiSpam (Flood, Duplikat & Command)",
		nameEn: "AntiSpam (Sliding Window)",
		descriptionId: "Mendeteksi flood pesan beruntun, teks berulang, serta spam command dengan jendela waktu & cooldown notifikasi.",
		descriptionEn: "Detects message floods, repeated messages, and repeated commands using configurable sliding windows.",
		commands: ["antispam"],
		example: "!antispam on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan sliding-window dalam memori & cooldown agar balasan bot tidak ikut spam.",
		capabilityNoteEn: "Uses sliding window tracking and response cooldown to avoid bot spam.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Ambang pesan per jendela waktu terlalu rendah sehingga anggota aktif ikut terdeteksi.",
		commonErrorCauseEn: "Threshold set too low for active chat.",
		uiSection: "MODERATION"
	},
	{
		id: "mod.antitoxic",
		category: "MODERATION",
		nameId: "AntiToxic (Filter Kata Berbasis Aturan)",
		nameEn: "AntiToxic (Rule-Based Word Filter)",
		descriptionId: "Filter kata terlarang dengan daftar whitelist pengecualian serta tingkat sensitivitas (Rendah/Sedang/Tinggi) — murni pencocokan kata.",
		descriptionEn: "Rule-based blocked words filter with whitelist exceptions and sensitivity levels (not AI).",
		commands: ["antitoxic"],
		example: "!antitoxic on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan pencocokan kata berbasis aturan + whitelist (bukan AI) untuk menekan salah deteksi.",
		capabilityNoteEn: "Rule-based lexical matching with whitelist (no AI claims).",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Daftar kata terlarang kosong atau kata pengecualian belum ditambahkan.",
		commonErrorCauseEn: "Blocked word list is empty.",
		uiSection: "MODERATION"
	},
	{
		id: "mod.warning",
		category: "MODERATION",
		nameId: "Sistem Peringatan (Warning)",
		nameEn: "Warning System",
		descriptionId: "Mencatat poin pelanggaran per anggota per grup dengan masa berlaku otomatis, batas maksimal, dan riwayat di Dashboard.",
		descriptionEn: "Tracks member warnings per group with automatic TTL expiry, thresholds, and Dashboard audit history.",
		commands: [
			"warn",
			"warnings",
			"resetwarn"
		],
		example: "!warnings @anggota",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Pencatatan & masa berlaku berjalan penuh; tindakan keluarkan otomatis (auto-kick) hanya jalan bila diaktifkan & bot Admin Grup.",
		capabilityNoteEn: "Tracking and expiry always work; auto-kick requires explicit opt-in and Bot Group Admin.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Bot bukan Admin Grup saat batas warning mencapai auto-kick.",
		commonErrorCauseEn: "Bot is not Group Admin when auto-kick limit is reached.",
		uiSection: "MODERATION",
		destructiveAction: true
	},
	{
		id: "mod.antifloodmention",
		category: "MODERATION",
		nameId: "AntiFloodMention (Mention Massal)",
		nameEn: "AntiFloodMention",
		descriptionId: "Mendeteksi pesan dengan terlalu banyak @mention anggota sekaligus dan mengambil tindakan sesuai pengaturan grup.",
		descriptionEn: "Detects messages with excessive mentions and enforces configured group actions.",
		commands: ["antifloodmention"],
		example: "!antifloodmention on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Menghitung mention terstruktur dan pola @nomor; menghapus pesan butuh Bot Admin.",
		capabilityNoteEn: "Counts JID mentions; message deletion requires Bot Admin.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Admin grup tidak dikecualikan atau batas mention terlalu kecil.",
		commonErrorCauseEn: "Threshold too small or admin exemption disabled.",
		uiSection: "MODERATION"
	},
	{
		id: "mod.grouplock",
		category: "MODERATION",
		nameId: "Kunci / Buka Grup (Lock & Unlock)",
		nameEn: "Group Lock / Unlock",
		descriptionId: "Mengatur apakah hanya admin atau semua anggota yang boleh mengirim pesan, serta menyimpan kondisi sebelumnya untuk pemulihan.",
		descriptionEn: "Toggles announcement mode (admin-only messaging) only when Bot is Admin, storing previous state.",
		commands: [
			"lock",
			"unlock",
			"tutupgrup",
			"bukagrup"
		],
		example: "!tutupgrup | !bukagrup",
		defaultEnabled: true,
		defaultCooldownSec: 3,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: true,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Memeriksa hak Admin Bot terlebih dahulu dan menyimpan status sebelumnya sebelum mengubah.",
		capabilityNoteEn: "Verifies Bot Admin first and records previous announcement state.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi (+ Bot Admin)",
		permissionLabelEn: "Group Admin / App Owner (+ Bot Admin)",
		commonErrorCauseId: "Bot bukan Admin Grup.",
		commonErrorCauseEn: "Bot is not Group Admin.",
		uiSection: "MODERATION",
		destructiveAction: true
	},
	{
		id: "mod.antidelete",
		category: "MODERATION",
		nameId: "AntiDelete Pesan (Cache Sesi)",
		nameEn: "AntiDelete (Session Cache)",
		descriptionId: "Mencatat dan melaporkan pesan yang ditarik pengirim sepanjang pesan tersebut sudah diterima saat runtime aktif.",
		descriptionEn: "Detects and logs revoked messages that were received and cached while the bot runtime was active.",
		commands: ["antidelete"],
		example: "!antidelete on",
		defaultEnabled: true,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "PARTIAL",
		capabilityNoteId: "Batasan jujur: pesan yang dihapus sebelum bot aktif atau sebelum sempat di-cache tidak dapat dipulihkan isinya. Akses riwayat dibatasi untuk pemilik.",
		capabilityNoteEn: "Honest limit: messages deleted before bot startup or caching cannot be recovered; history is owner-restricted.",
		permissionLabelId: "Pemilik Aplikasi (Grup dapat menonaktifkan per grup)",
		permissionLabelEn: "App Owner (per-group opt-out supported)",
		commonErrorCauseId: "Pesan sudah dihapus saat bot offline atau belum ter-cache.",
		commonErrorCauseEn: "Message deleted while bot was offline or uncached.",
		uiSection: "MODERATION"
	},
	{
		id: "auto.reply_group",
		category: "SMART_AUTOMATION",
		nameId: "AutoReply per Grup",
		nameEn: "Per-Group AutoReply",
		descriptionId: "Balasan otomatis berbasis kata kunci khusus tiap grup lengkap dengan prioritas, cooldown, dan pencegah loop balasan.",
		descriptionEn: "Keyword rule-based auto-replies per group with priority sorting, cooldown, and loop protection.",
		commands: ["autoreply"],
		example: "!autoreply add jadwal | Kelas dimulai pukul 08:00 WIB.",
		defaultEnabled: true,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Mengabaikan pesan dari bot sendiri dan ID pesan terkirim untuk mencegah reply loop.",
		capabilityNoteEn: "Ignores self and bot-sent IDs to prevent reply loops.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Cooldown per chat masih berjalan atau bentrok dengan perintah ber-prefix.",
		commonErrorCauseEn: "Cooldown active or rule disabled.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.react",
		category: "SMART_AUTOMATION",
		nameId: "AutoReact Emoji Otomatis",
		nameEn: "AutoReact Emoji",
		descriptionId: "Memberi reaksi emoji otomatis saat pesan grup mengandung kata kunci tertentu.",
		descriptionEn: "Sends emoji reactions to incoming messages matching configured keyword rules.",
		commands: ["autoreact"],
		example: "!autoreact add mantap | 🔥",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan reaksi Baileys standar tanpa mengganggu alur pesan lain.",
		capabilityNoteEn: "Uses standard Baileys react payload cleanly.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Emoji tidak valid atau aturan sedang dalam cooldown.",
		commonErrorCauseEn: "Invalid emoji or rule cooldown active.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.afk",
		category: "SMART_AUTOMATION",
		nameId: "Mode AFK (Chat & Mention Grup)",
		nameEn: "AFK Mode",
		descriptionId: "Membalas otomatis dengan alasan opsional ketika pemilik disebut (@mention) di grup atau dikirimi chat pribadi, dengan cooldown anti-spam.",
		descriptionEn: "Auto-replies with optional reason when owner is mentioned in a group or messaged privately.",
		commands: ["afk"],
		example: "!afk Sedang rapat hingga jam 15.00",
		defaultEnabled: false,
		defaultCooldownSec: 300,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Mendukung mention di grup & chat pribadi, serta auto-nonaktif bila pemilik mengirim pesan lain.",
		capabilityNoteEn: "Supports group mentions and private chats with configurable auto-disable.",
		permissionLabelId: "Pemilik Aplikasi",
		permissionLabelEn: "App Owner",
		commonErrorCauseId: "Auto-disable langsung mematikan AFK saat pemilik mengirim pesan non-AFK.",
		commonErrorCauseEn: "Auto-disabled when owner sends another message.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.read",
		category: "SMART_AUTOMATION",
		nameId: "AutoRead Pesan Masuk",
		nameEn: "AutoRead Incoming",
		descriptionId: "Menandai pesan masuk sebagai terbaca secara selektif dengan memperhatikan pengaturan privasi Read Receipts akun.",
		descriptionEn: "Selectively sends read receipts while honoring account Read Receipts privacy.",
		commands: ["autoreadchat"],
		example: "!autoreadchat on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Memanggil readMessages([key]). Jika Privasi Read Receipts disetel \"none\", centang biru tidak tampil di lawan bicara.",
		capabilityNoteEn: "Calls readMessages; blue ticks depend on account Read Receipts privacy.",
		permissionLabelId: "Pemilik Aplikasi",
		permissionLabelEn: "App Owner",
		commonErrorCauseId: "Privasi Read Receipts akun sedang disetel nonaktif.",
		commonErrorCauseEn: "Account Read Receipts privacy is disabled.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.typing",
		category: "SMART_AUTOMATION",
		nameId: "AutoTyping Saat Memproses",
		nameEn: "AutoTyping During Processing",
		descriptionId: "Menampilkan indikator \"sedang mengetik\" hanya ketika bot benar-benar sedang memproses balasan/command, dengan batas timeout aman.",
		descriptionEn: "Shows typing presence strictly while processing a real reply/command, with timeout cleanup.",
		commands: ["autotyping"],
		example: "!autotyping on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Selalu mengirim status paused setelah selesai atau melewati batas 4 detik.",
		capabilityNoteEn: "Always clears presence to paused after reply or timeout.",
		permissionLabelId: "Pemilik Aplikasi",
		permissionLabelEn: "App Owner",
		commonErrorCauseId: "Koneksi WebSocket sedang reconnect saat mengirim presence.",
		commonErrorCauseEn: "Socket reconnecting during presence update.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.recording",
		category: "SMART_AUTOMATION",
		nameId: "AutoRecording Saat Proses Audio",
		nameEn: "AutoRecording During Audio Tasks",
		descriptionId: "Menampilkan indikator \"merekam audio\" hanya ketika bot benar-benar memproses perintah media/audio yang didukung.",
		descriptionEn: "Shows recording presence only while actively processing audio commands, with timeout cleanup.",
		commands: ["autorecording"],
		example: "!autorecording on",
		defaultEnabled: false,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Aktif hanya saat proses audio nyata (#sa / #stickeraudio) dan otomatis berhenti setelah selesai.",
		capabilityNoteEn: "Active strictly during genuine audio processing tasks.",
		permissionLabelId: "Pemilik Aplikasi",
		permissionLabelEn: "App Owner",
		commonErrorCauseId: "Tidak aktif untuk chat teks biasa agar tidak menyesatkan pengguna.",
		commonErrorCauseEn: "Intentionally inactive on plain text messages.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.schedule_group",
		category: "SMART_AUTOMATION",
		nameId: "ScheduleMessage per Grup",
		nameEn: "Group Scheduled Messages",
		descriptionId: "Menjadwalkan pesan otomatis ke grup sesuai zona waktu, mendukung jeda/lanjut/batal, anti-duplikat, serta tahan restart.",
		descriptionEn: "Schedules group messages with timezone support, pause/resume/cancel, dedup, and restart persistence.",
		commands: ["jadwal"],
		example: "!jadwal 08:00 Selamat pagi semua!",
		defaultEnabled: true,
		defaultCooldownSec: 0,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Terhubung ke PluginManager scheduler persisten; tugas one-time yang sudah terkirim tidak dikirim ulang.",
		capabilityNoteEn: "Backed by persistent PluginManager scheduler with executed-occurrence dedup.",
		permissionLabelId: "Pemilik Aplikasi / Admin Grup",
		permissionLabelEn: "App Owner / Group Admin",
		commonErrorCauseId: "Format waktu salah atau bot sedang terputus saat jam kirim.",
		commonErrorCauseEn: "Invalid time format or bot disconnected at scheduled time.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "auto.anticall",
		category: "SMART_AUTOMATION",
		nameId: "AntiCall (Tolak Panggilan Masuk)",
		nameEn: "AntiCall",
		descriptionId: "Menolak penawaran panggilan WhatsApp standar secara otomatis saat bot terhubung.",
		descriptionEn: "Rejects standard incoming WhatsApp call offers while connected.",
		commands: ["anticall"],
		example: "!anticall on",
		defaultEnabled: false,
		defaultCooldownSec: 60,
		autoDeleteEligible: false,
		defaultAutoDeleteCommand: false,
		scope: "ACCOUNT",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "PARTIAL",
		capabilityNoteId: "Batasan jujur WhatsApp/Baileys: rejectCall bekerja pada penawaran panggilan 1-on-1 saat bot online; panggilan grup atau saat offline tetap mengikuti perilaku aplikasi WhatsApp di ponsel.",
		capabilityNoteEn: "Honest limit: rejectCall applies to live 1:1 call offers; group calls or offline rings follow device behavior.",
		permissionLabelId: "Pemilik Aplikasi",
		permissionLabelEn: "App Owner",
		commonErrorCauseId: "Panggilan grup atau perangkat utama merespons sebelum event offer selesai diproses.",
		commonErrorCauseEn: "Group calls or primary device answered before offer rejection.",
		uiSection: "SMART_AUTOMATION"
	},
	{
		id: "util.groupstats",
		category: "ANALYTICS_UTILITY",
		nameId: "GroupStats (Statistik Nyata Grup)",
		nameEn: "GroupStats",
		descriptionId: "Menampilkan statistik pesan, media, command, moderasi, dan partisipasi anggota yang benar-benar tercatat sejak bot aktif.",
		descriptionEn: "Shows real observed message, media, command, and moderation counts per group.",
		commands: ["groupstats", "statgrup"],
		example: "!groupstats",
		defaultEnabled: true,
		defaultCooldownSec: 10,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_MEMBER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Hanya menghitung aktivitas yang benar-benar diterima oleh runtime bot.",
		capabilityNoteEn: "Counts strictly real observed runtime events.",
		permissionLabelId: "Anggota Grup / Admin Grup",
		permissionLabelEn: "Group Member / Group Admin",
		commonErrorCauseId: "Angka masih 0 jika bot baru saja diaktifkan di grup ini.",
		commonErrorCauseEn: "Counts start at 0 until bot observes live events.",
		uiSection: "ANALYTICS_BACKUP"
	},
	{
		id: "util.groupactivity",
		category: "ANALYTICS_UTILITY",
		nameId: "GroupActivity (Ringkasan Aktivitas)",
		nameEn: "GroupActivity",
		descriptionId: "Menampilkan linimasa kejadian terbaru di grup (anggota masuk/keluar, perubahan pengaturan, moderasi, dan command).",
		descriptionEn: "Shows recent timeline events observed in the group.",
		commands: ["groupactivity", "aktivitasgrup"],
		example: "!groupactivity",
		defaultEnabled: true,
		defaultCooldownSec: 10,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Mencatat maksimal 120 kejadian terbaru per grup secara lokal.",
		capabilityNoteEn: "Keeps up to 120 latest local timeline events per group.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Belum ada aktivitas tercatat di grup ini.",
		commonErrorCauseEn: "No activity recorded yet.",
		uiSection: "ANALYTICS_BACKUP"
	},
	{
		id: "util.chatbackup",
		category: "ANALYTICS_UTILITY",
		nameId: "ChatBackup Lokal & Terproteksi",
		nameEn: "Protected Local ChatBackup",
		descriptionId: "Mengekspor metadata grup, aturan, statistik, dan buffer pesan yang sempat ditangkap runtime bot ke file lokal (JSON/TXT atau terenkripsi AES-256-GCM) tanpa mengirim ke server luar.",
		descriptionEn: "Exports local group metadata, rules, stats, and runtime-observed message buffer with consent & optional AES-256-GCM encryption.",
		commands: ["chatbackup"],
		example: "!chatbackup",
		defaultEnabled: true,
		defaultCooldownSec: 30,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "APP_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "CONDITIONAL",
		capabilityNoteId: "Hanya mengekspor data yang sah diakses & terekam selama bot aktif (bukan riwayat lama di server WhatsApp sebelum bot menyala). File tetap lokal.",
		capabilityNoteEn: "Exports strictly locally observed messages and metadata since bot runtime activation; never uploads externally.",
		permissionLabelId: "Pemilik Aplikasi (dengan persetujuan eksplisit)",
		permissionLabelEn: "App Owner (explicit user consent required)",
		commonErrorCauseId: "Belum menyetujui konfirmasi privasi atau jumlah pesan tersimpan masih kosong.",
		commonErrorCauseEn: "User consent not confirmed or zero buffered messages.",
		uiSection: "ANALYTICS_BACKUP"
	},
	{
		id: "util.groupconfig",
		category: "ANALYTICS_UTILITY",
		nameId: "Manajer Konfigurasi Grup",
		nameEn: "Group Configuration Manager",
		descriptionId: "Kelola daftar grup, override konfigurasi per grup, status izin bot, serta reset konfigurasi grup dengan aman.",
		descriptionEn: "Manages joined groups, per-group config overrides, bot permissions, and safe config reset.",
		commands: ["grupconfig"],
		example: "!grupconfig status",
		defaultEnabled: true,
		defaultCooldownSec: 5,
		autoDeleteEligible: true,
		defaultAutoDeleteCommand: false,
		scope: "GROUP",
		requiredRole: "GROUP_ADMIN_OR_OWNER",
		requiresBotAdmin: false,
		runtimeCapability: "SUPPORTED",
		capabilityNoteId: "Menggunakan prioritas Safe Defaults < Global < Account < Group Override < Feature Settings.",
		capabilityNoteEn: "Resolves Safe Defaults < Global < Account < Group Override < Feature Settings.",
		permissionLabelId: "Admin Grup / Pemilik Aplikasi",
		permissionLabelEn: "Group Admin / App Owner",
		commonErrorCauseId: "Grup belum dimuat dari WhatsApp karena bot belum terhubung.",
		commonErrorCauseEn: "Groups unavailable because bot is disconnected.",
		uiSection: "ANALYTICS_BACKUP",
		destructiveAction: true
	}
];
// src/components/GroupIntelligencePanels.tsx
var TRIGGER_LABELS = {
	MEMBER_JOIN: "Anggota Baru Masuk Grup",
	MESSAGE_LINK: "Pesan Mengandung Tautan",
	MESSAGE_KEYWORD: "Pesan Cocok Kata Kunci",
	AFK_ACTIVE: "Mode AFK Sedang Aktif",
	SCHEDULE_TICK: "Jadwal Berkala (Tahan Restart)"
};
var CONDITION_LABELS = {
	EQUALS: "Teks Sama Persis",
	CONTAINS: "Teks Mengandung",
	NOT_CONTAINS: "Teks Tidak Mengandung",
	MIN_MEMBER_COUNT: "Minimal Jumlah Anggota Grup",
	BOT_IS_ADMIN: "Bot Wajib Admin Grup",
	KEYWORD_MATCH: "Salah Satu Kata Kunci (Koma)"
};
var ACTION_OPTIONS = [
	{
		type: "SEND_GROUP_MESSAGE",
		label: "Kirim Pesan ke Grup",
		registryFeatureId: "group.welcome",
		needsAdmin: false
	},
	{
		type: "SEND_WELCOME_DM",
		label: "Kirim Sambutan Singkat Anggota",
		registryFeatureId: "group.tagnewmember",
		needsAdmin: false
	},
	{
		type: "APPLY_WARNING",
		label: "Catat Peringatan Anggota (Warn)",
		registryFeatureId: "mod.warning",
		needsAdmin: false
	},
	{
		type: "DELETE_MESSAGE",
		label: "Hapus Pesan Pelanggar (Butuh Admin)",
		registryFeatureId: "group.autodelete_command",
		needsAdmin: true
	},
	{
		type: "LOCK_GROUP",
		label: "Kunci Grup Admin-Saja (Butuh Admin)",
		registryFeatureId: "mod.grouplock",
		needsAdmin: true
	},
	{
		type: "UNLOCK_GROUP",
		label: "Buka Kunci Grup (Butuh Admin)",
		registryFeatureId: "mod.grouplock",
		needsAdmin: true
	},
	{
		type: "LOG_SECURITY_NOTE",
		label: "Catat Log Keamanan Lokal",
		registryFeatureId: "analytics.stats",
		needsAdmin: false
	}
];
var VisualWorkflowBuilderPanel = ({ snapshot, busy, onBusyChange, onSnapshotUpdate, onFeedback, requestConfirm }) => {
	const [templates, setTemplates] = import_react.useState([]);
	const [editingId, setEditingId] = import_react.useState(void 0);
	const [name, setName] = import_react.useState("Sambutan & Panduan Grup");
	const [description, setDescription] = import_react.useState("");
	const [groupJid, setGroupJid] = import_react.useState("ALL_GROUPS");
	const [trigger, setTrigger] = import_react.useState("MESSAGE_KEYWORD");
	const [triggerValue, setTriggerValue] = import_react.useState("info,aturan");
	const [scheduleMinutes, setScheduleMinutes] = import_react.useState(120);
	const [conditions, setConditions] = import_react.useState([{
		type: "NOT_CONTAINS",
		value: "abaikan"
	}]);
	const [actions, setActions] = import_react.useState([{
		type: "SEND_GROUP_MESSAGE",
		registryFeatureId: "auto.reply_group",
		messageTemplate: "Halo {user}, silakan cek aturan resmi *{group}* di deskripsi.",
		requireBotAdmin: false
	}]);
	const [priority, setPriority] = import_react.useState(50);
	const [cooldownSec, setCooldownSec] = import_react.useState(30);
	const [enabled, setEnabled] = import_react.useState(true);
	const [drySampleText, setDrySampleText] = import_react.useState("Mohon info aturan grup ini");
	const [dryMemberCount, setDryMemberCount] = import_react.useState(25);
	const [dryBotIsAdmin, setDryBotIsAdmin] = import_react.useState(true);
	const [dryAfkActive, setDryAfkActive] = import_react.useState(false);
	const [dryResult, setDryResult] = import_react.useState(null);
	import_react.useEffect(() => {
		let active = true;
		controlApiClient.getGroupWorkflowTemplates().then((res) => {
			if (active && Array.isArray(res.templates)) setTemplates(res.templates);
		}).catch(() => void 0);
		return () => {
			active = false;
		};
	}, []);
	const loadTemplate = (tplId) => {
		const tpl = templates.find((t) => t.templateId === tplId);
		if (!tpl) return;
		setEditingId(void 0);
		setName(tpl.name);
		setDescription(tpl.description);
		setTrigger(tpl.trigger);
		setTriggerValue(tpl.triggerValue ?? "");
		setScheduleMinutes(tpl.scheduleIntervalMinutes ?? 120);
		setConditions(tpl.conditions.map((c) => ({
			type: c.type,
			value: c.value
		})));
		setActions(tpl.actions.map((a) => ({
			type: a.type,
			registryFeatureId: a.registryFeatureId,
			messageTemplate: a.messageTemplate ?? "",
			requireBotAdmin: Boolean(a.requireBotAdmin)
		})));
		setPriority(tpl.priority);
		setCooldownSec(tpl.cooldownSec);
		setEnabled(true);
		setDryResult(null);
		onFeedback({
			tone: "ok",
			text: `Template "${tpl.name}" dimuat ke builder. Tinjau lalu simpan.`
		});
	};
	const loadWorkflowIntoEditor = (wf) => {
		setEditingId(wf.id);
		setName(wf.name);
		setDescription(wf.description ?? "");
		setGroupJid(wf.groupJid);
		setTrigger(wf.trigger);
		setTriggerValue(wf.triggerValue ?? "");
		setScheduleMinutes(wf.scheduleIntervalMinutes ?? 120);
		setConditions(wf.conditions.map((c) => ({
			type: c.type,
			value: c.value
		})));
		setActions(wf.actions.map((a) => ({
			type: a.type,
			registryFeatureId: a.registryFeatureId,
			messageTemplate: a.messageTemplate ?? "",
			requireBotAdmin: Boolean(a.requireBotAdmin)
		})));
		setPriority(wf.priority);
		setCooldownSec(wf.cooldownSec);
		setEnabled(wf.enabled);
		setDryResult(null);
	};
	const handleSaveWorkflow = async () => {
		onBusyChange(true);
		try {
			const res = await controlApiClient.upsertGroupVisualWorkflow({
				id: editingId,
				name: name.trim(),
				description: description.trim() || void 0,
				groupJid,
				enabled,
				trigger,
				triggerValue: triggerValue.trim() || void 0,
				scheduleIntervalMinutes: trigger === "SCHEDULE_TICK" ? scheduleMinutes : void 0,
				conditions,
				actions,
				priority,
				cooldownSec
			});
			setEditingId(res.workflow.id);
			onSnapshotUpdate(res.snapshot, `Workflow visual "${res.workflow.name}" berhasil disimpan.`);
		} catch (err) {
			onFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal menyimpan workflow."
			});
		} finally {
			onBusyChange(false);
		}
	};
	const handleRunDryRun = async () => {
		onBusyChange(true);
		try {
			const result = await controlApiClient.dryRunGroupVisualWorkflow({
				workflowDraft: {
					name: name.trim() || "Simulasi Workflow",
					groupJid,
					trigger,
					triggerValue: triggerValue.trim() || void 0,
					conditions,
					actions,
					priority,
					cooldownSec
				},
				groupJid: groupJid !== "ALL_GROUPS" ? groupJid : snapshot?.groups[0]?.groupJid,
				sampleText: drySampleText,
				memberCount: dryMemberCount,
				botIsAdmin: dryBotIsAdmin,
				afkActive: dryAfkActive
			});
			setDryResult(result);
		} catch (err) {
			onFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal menjalankan simulasi workflow."
			});
		} finally {
			onBusyChange(false);
		}
	};
	const workflows = snapshot?.workflows ?? [];
	const executions = snapshot?.workflowExecutions ?? [];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5 text-xs",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Workflow, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), "Pembuat Otomasi Visual Tanpa Kode (5 Template Siap Pakai)"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Semua aksi wajib terdaftar di Feature Registry & mematuhi izin admin serta anti-loop cooldown."
					})] }), editingId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setEditingId(void 0),
						className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
						children: "+ Buat Workflow Baru"
					})]
				}), templates.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3",
					children: templates.map((tpl) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold text-[var(--md-on-surface)]",
							children: tpl.name
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed",
							children: tpl.description
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between pt-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[11px] text-[var(--md-primary)]",
								children: tpl.trigger
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: busy,
								onClick: () => loadTemplate(tpl.templateId),
								className: "rounded border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/30 cursor-pointer",
								children: "Pakai Template"
							})]
						})]
					}, tpl.templateId))
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-4 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
							className: "text-xs font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]",
							children: editingId ? "Edit Workflow Visual" : "Rangkai Aturan Visual Baru"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-2.5 sm:grid-cols-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Nama Workflow"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: name,
									onChange: (e) => setName(e.target.value),
									placeholder: "Contoh: Sambut Member Baru",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[var(--md-on-surface)]"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Target Grup"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: groupJid,
									onChange: (e) => setGroupJid(e.target.value),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "ALL_GROUPS",
										children: "Semua Grup yang Aktif"
									}), snapshot?.groups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: g.groupJid,
										children: [
											g.subject,
											" (",
											g.size,
											" anggota)"
										]
									}, g.groupJid))]
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: "1. Pemicu Kejadian (Trigger)"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-2 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("select", {
									value: trigger,
									onChange: (e) => setTrigger(e.target.value),
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
									children: Object.entries(TRIGGER_LABELS).map(([k, label]) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: k,
										children: label
									}, k))
								}), trigger === "MESSAGE_KEYWORD" ? /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: triggerValue,
									onChange: (e) => setTriggerValue(e.target.value),
									placeholder: "Kata kunci pemicu (pisah koma)",
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
								}) : trigger === "SCHEDULE_TICK" ? /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
									children: ["Interval (menit):", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 5,
										max: 10080,
										value: scheduleMinutes,
										onChange: (e) => setScheduleMinutes(Math.max(5, Number(e.target.value) || 60)),
										className: "w-24 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
									})]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "self-center text-[11px] text-[var(--md-on-surface-variant)]",
									children: ["Otomatis memantau event ", trigger]
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: "2. Kondisi Pengaman (Opsional, AND)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: conditions.length >= 6,
									onClick: () => setConditions((prev) => [...prev, {
										type: "CONTAINS",
										value: ""
									}]),
									className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-45 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), "Kondisi"]
								})]
							}), conditions.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Tanpa kondisi tambahan — langsung cocok saat pemicu terjadi."
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-2",
								children: conditions.map((c, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: c.type,
											onChange: (e) => setConditions((prev) => prev.map((item, i) => i === idx ? {
												...item,
												type: e.target.value
											} : item)),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]",
											children: Object.entries(CONDITION_LABELS).map(([k, lbl]) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: k,
												children: lbl
											}, k))
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: c.value,
											onChange: (e) => setConditions((prev) => prev.map((item, i) => i === idx ? {
												...item,
												value: e.target.value
											} : item)),
											placeholder: c.type === "BOT_IS_ADMIN" ? "true" : c.type === "MIN_MEMBER_COUNT" ? "Contoh: 5" : "Nilai kondisi...",
											className: "min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setConditions((prev) => prev.filter((_, i) => i !== idx)),
											className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer",
											"aria-label": "Hapus kondisi",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											})
										})
									]
								}, idx))
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: "3. Aksi Aman Terdaftar (Registry)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: actions.length >= 4,
									onClick: () => setActions((prev) => [...prev, {
										type: "LOG_SECURITY_NOTE",
										registryFeatureId: "analytics.stats",
										messageTemplate: "Catatan kejadian otomatis.",
										requireBotAdmin: false
									}]),
									className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-45 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), "Aksi"]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-2",
								children: actions.map((act, idx) => {
									const meta = ACTION_OPTIONS.find((o) => o.type === act.type);
									return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("select", {
													value: act.type,
													onChange: (e) => {
														const nextType = e.target.value;
														const nextMeta = ACTION_OPTIONS.find((o) => o.type === nextType);
														setActions((prev) => prev.map((item, i) => i === idx ? {
															...item,
															type: nextType,
															registryFeatureId: nextMeta?.registryFeatureId ?? item.registryFeatureId,
															requireBotAdmin: Boolean(nextMeta?.needsAdmin)
														} : item));
													},
													className: "flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]",
													children: ACTION_OPTIONS.map((opt) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: opt.type,
														children: opt.label
													}, opt.type))
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: meta?.registryFeatureId
												}),
												actions.length > 1 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setActions((prev) => prev.filter((_, i) => i !== idx)),
													className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer",
													"aria-label": "Hapus aksi",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
														className: "h-3.5 w-3.5",
														"aria-hidden": "true"
													})
												})
											]
										}), (act.type === "SEND_GROUP_MESSAGE" || act.type === "SEND_WELCOME_DM" || act.type === "APPLY_WARNING" || act.type === "LOG_SECURITY_NOTE") && /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: act.messageTemplate,
											onChange: (e) => setActions((prev) => prev.map((item, i) => i === idx ? {
												...item,
												messageTemplate: e.target.value
											} : item)),
											placeholder: "Template pesan (variabel aman: {user}, {group}, {count}, {afk_reason})",
											className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface)]"
										})]
									}, idx);
								})
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: ["Prioritas:", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: 1,
											max: 100,
											value: priority,
											onChange: (e) => setPriority(Number(e.target.value) || 50),
											className: "ml-1.5 w-14 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: ["Cooldown (dtk):", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: 0,
											max: 86400,
											value: cooldownSec,
											onChange: (e) => setCooldownSec(Math.max(0, Number(e.target.value) || 0)),
											className: "ml-1.5 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "checkbox",
											checked: enabled,
											onChange: (e) => setEnabled(e.target.checked),
											className: "accent-[var(--md-primary)]"
										}), "Aktif"]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy,
									onClick: () => void handleRunDryRun(),
									className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), "Uji Dry-Run"]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busy || !name.trim(),
									onClick: () => void handleSaveWorkflow(),
									className: "rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
									children: editingId ? "Simpan Perubahan" : "Simpan Workflow"
								})]
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-5 space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
								className: "text-xs font-bold text-[var(--md-on-surface)]",
								children: "Simulasi Uji Workflow (Tanpa Efek Nyata)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: drySampleText,
								onChange: (e) => setDrySampleText(e.target.value),
								placeholder: "Contoh teks pesan untuk pengujian...",
								className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-3 text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", { children: ["Anggota:", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 1,
										value: dryMemberCount,
										onChange: (e) => setDryMemberCount(Math.max(1, Number(e.target.value) || 1)),
										className: "ml-1.5 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[var(--md-on-surface)] tabular-nums"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "inline-flex items-center gap-1 text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "checkbox",
											checked: dryBotIsAdmin,
											onChange: (e) => setDryBotIsAdmin(e.target.checked),
											className: "accent-[var(--md-primary)]"
										}), "Bot Admin"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "inline-flex items-center gap-1 text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "checkbox",
											checked: dryAfkActive,
											onChange: (e) => setDryAfkActive(e.target.checked),
											className: "accent-[var(--md-primary)]"
										}), "AFK Aktif"]
									})
								]
							}),
							dryResult ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-1.5 text-[11px]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: [
											"Status Simulasi:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: dryResult.matchedTrigger && dryResult.matchedConditions ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]",
												children: dryResult.matchedTrigger && dryResult.matchedConditions ? "COCOK — Aksi Terjadwal" : "TIDAK COCOK / TERBLOKIR"
											})
										]
									}),
									dryResult.plannedActions.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[var(--md-primary)]",
										children: [
											"Aksi siap jalan:",
											" ",
											dryResult.plannedActions.map((a) => `${a.actionType} (${a.executable ? "Siap" : a.reason})`).join(", ")
										]
									}),
									dryResult.blockedReasons.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[#9F1239] dark:text-[#FB7185]",
										children: ["Diblokir oleh: ", dryResult.blockedReasons.join(" | ")]
									})
								]
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Klik \"Uji Dry-Run\" untuk memverifikasi kondisi, izin Bot Admin, dan aksi sebelum mengaktifkan workflow."
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
							className: "text-xs font-bold text-[var(--md-on-surface)]",
							children: [
								"Workflow Tersimpan (",
								workflows.length,
								")"
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-60 overflow-y-auto space-y-2",
							children: workflows.length ? workflows.map((wf) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => loadWorkflowIntoEditor(wf),
										className: "text-left min-w-0 cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)] truncate hover:text-[var(--md-primary)]",
											children: wf.name
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												wf.trigger,
												" · P",
												wf.priority,
												" · CD ",
												wf.cooldownSec,
												"s · Jalan ",
												wf.runCount,
												"x"
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy,
										onClick: () => void controlApiClient.toggleGroupVisualWorkflow(wf.id, !wf.enabled).then((res) => onSnapshotUpdate(res.snapshot, `Workflow "${wf.name}" ${!wf.enabled ? "diaktifkan" : "dinonaktifkan"}.`)).catch((err) => onFeedback({
											tone: "err",
											text: err instanceof Error ? err.message : "Gagal mengubah status."
										})),
										className: `shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${wf.enabled ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
										children: wf.enabled ? "ON" : "OFF"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-end gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: () => void controlApiClient.duplicateGroupVisualWorkflow(wf.id).then((res) => onSnapshotUpdate(res.snapshot, `Salinan "${res.workflow.name}" dibuat.`)).catch((err) => onFeedback({
											tone: "err",
											text: err instanceof Error ? err.message : "Gagal menduplikasi workflow."
										})),
										className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), "Duplikasi"]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: () => requestConfirm({
											title: "Hapus Workflow Otomasi?",
											description: `Workflow "${wf.name}" akan dihapus permanen. Aksi yang sudah dijalankan sebelumnya tetap tercatat di riwayat eksekusi.`,
											confirmLabel: "Ya, Hapus",
											onRun: async () => {
												const res = await controlApiClient.deleteGroupVisualWorkflow(wf.id);
												if (editingId === wf.id) setEditingId(void 0);
												onSnapshotUpdate(res.snapshot, "Workflow dihapus.");
											}
										}),
										className: "inline-flex items-center gap-1 rounded border border-[#FB7185]/40 px-2 py-0.5 text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10 cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), "Hapus"]
									})]
								})]
							}, wf.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Belum ada workflow tersimpan. Pilih salah satu template di atas untuk memulai dalam 1 klik."
							})
						})]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
					className: "text-xs font-bold text-[var(--md-on-surface)]",
					children: [
						"Riwayat Eksekusi Workflow (",
						executions.length,
						")"
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-48 overflow-y-auto space-y-1.5",
					children: executions.length ? executions.slice(0, 25).map((ex) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[11px]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: [
									ex.dryRun ? "[DRY-RUN] " : "",
									ex.workflowName,
									" · ",
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[var(--md-primary)]",
										children: ex.trigger
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[var(--md-on-surface-variant)] truncate",
								children: ex.reason
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-right shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `font-mono text-[11px] font-semibold ${ex.status === "SUCCESS" ? "text-[var(--md-primary)]" : ex.status === "BLOCKED" || ex.status === "PARTIAL" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[#9F1239] dark:text-[#FB7185]"}`,
								children: ex.status
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: formatIndonesianDateTime(ex.timestampMs)
							})]
						})]
					}, ex.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Belum ada eksekusi workflow tercatat pada runtime ini."
					})
				})]
			})
		]
	});
};
var AuditRecoveryPanel = ({ snapshot, busy, onSnapshotUpdate, onFeedback, requestConfirm }) => {
	const [sourceFilter, setSourceFilter] = import_react.useState("ALL");
	const [statusFilter, setStatusFilter] = import_react.useState("ALL");
	const [expandedAuditId, setExpandedAuditId] = import_react.useState(null);
	const [rollbackPreview, setRollbackPreview] = import_react.useState(null);
	const [loadingPreview, setLoadingPreview] = import_react.useState(false);
	const [filteredEntries, setFilteredEntries] = import_react.useState(null);
	const loadFilteredLogs = import_react.useCallback(async () => {
		try {
			const res = await controlApiClient.getGroupAuditLogs({
				source: sourceFilter === "ALL" ? void 0 : sourceFilter,
				status: statusFilter === "ALL" ? void 0 : statusFilter,
				limit: 120
			});
			setFilteredEntries(res.entries);
		} catch {
			setFilteredEntries(null);
		}
	}, [sourceFilter, statusFilter]);
	import_react.useEffect(() => {
		loadFilteredLogs();
	}, [loadFilteredLogs, snapshot?.updatedAtMs]);
	const auditEntries = import_react.useMemo(() => {
		return (filteredEntries ?? snapshot?.auditLogs ?? []).filter((entry) => {
			if (sourceFilter !== "ALL" && entry.source !== sourceFilter) return false;
			if (statusFilter !== "ALL" && entry.status !== statusFilter) return false;
			return true;
		});
	}, [
		filteredEntries,
		snapshot?.auditLogs,
		sourceFilter,
		statusFilter
	]);
	const versions = snapshot?.configVersions ?? [];
	const handleOpenPreview = async (versionId) => {
		setLoadingPreview(true);
		try {
			const prev = await controlApiClient.previewGroupConfigRollback(versionId);
			setRollbackPreview(prev);
		} catch (err) {
			onFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal memuat pratinjau rollback."
			});
		} finally {
			setLoadingPreview(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5 text-xs",
		children: [rollbackPreview && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "rounded-xl border border-[#FBBF24]/55 bg-[var(--md-surface-container)] p-4 space-y-3",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
						className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-4 w-4 text-[#92400E] dark:text-[#FBBF24]",
								"aria-hidden": "true"
							}),
							"Pratinjau Rollback (",
							rollbackPreview.reason,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: rollbackPreview.honestWhatsAppNotice
					})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setRollbackPreview(null),
						className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer",
						children: "Tutup Pratinjau"
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-52 overflow-y-auto space-y-1.5",
					children: rollbackPreview.changes.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-primary)]",
						children: "Tidak ada perbedaan pengaturan dibandingkan versi saat ini."
					}) : rollbackPreview.changes.map((d, i) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: d.path
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[#9F1239] dark:text-[#FB7185] truncate",
								children: ["- Sekarang: ", JSON.stringify(d.currentValue)]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[var(--md-primary)] truncate",
								children: ["+ Akan menjadi: ", JSON.stringify(d.targetValue)]
							})
						]
					}, `${d.path}-${i}`))
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex justify-end gap-2",
					children: /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						disabled: busy || !rollbackPreview.compatible,
						onClick: () => requestConfirm({
							title: `Konfirmasi Rollback (${rollbackPreview.reason})?`,
							description: `${rollbackPreview.honestWhatsAppNotice} Snapshot kondisi sebelum rollback akan disimpan otomatis terlebih dahulu.`,
							confirmLabel: "Ya, Terapkan Rollback",
							onRun: async () => {
								const res = await controlApiClient.applyGroupConfigRollback(rollbackPreview.versionId);
								setRollbackPreview(null);
								onSnapshotUpdate(res.snapshot, `Konfigurasi berhasil di-rollback ke "${res.preview.reason}".`);
							}
						}),
						className: "rounded-lg bg-[#FBBF24] px-3.5 py-1.5 font-semibold text-[var(--md-surface-dim)] hover:bg-[#F59E0B] disabled:opacity-45 cursor-pointer",
						children: "Terapkan Rollback Versi Ini"
					})
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "grid gap-4 lg:grid-cols-12",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "lg:col-span-7 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(History, {
								className: "h-4 w-4 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}),
							"Audit Log Konfigurasi & Perubahan (",
							auditEntries.length,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Semua nilai token/kredensial/rahasia disensor otomatis sebagai [REDACTED]."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
							value: sourceFilter,
							onChange: (e) => setSourceFilter(e.target.value),
							className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "ALL",
									children: "Semua Sumber"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "DASHBOARD",
									children: "DASHBOARD"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "WHATSAPP_COMMAND",
									children: "WHATSAPP_COMMAND"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "SCHEDULER",
									children: "SCHEDULER"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "AUTOMATION",
									children: "AUTOMATION"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "SYSTEM",
									children: "SYSTEM"
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
							value: statusFilter,
							onChange: (e) => setStatusFilter(e.target.value),
							className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "ALL",
									children: "Semua Status"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "SUCCESS",
									children: "SUCCESS"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "BLOCKED",
									children: "BLOCKED"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "FAILED",
									children: "FAILED"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "PARTIAL",
									children: "PARTIAL"
								})
							]
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-80 overflow-y-auto space-y-2",
					children: auditEntries.length ? auditEntries.map((entry) => {
						const expanded = expandedAuditId === entry.id;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono text-[11px] text-[var(--md-primary)]",
													children: [
														"[",
														entry.source,
														"]"
													]
												}),
												" ",
												entry.summary
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)] font-mono",
											children: [
												"Aktor: ",
												entry.actor,
												" · Scope: ",
												entry.scope,
												" · ",
												formatIndonesianDateTime(entry.timestampMs)
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "shrink-0 text-right space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `inline-block rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${entry.status === "SUCCESS" ? "border-[var(--md-primary)]/45 text-[var(--md-primary)]" : entry.status === "BLOCKED" || entry.status === "PARTIAL" ? "border-[#FBBF24]/45 text-[#92400E] dark:text-[#FBBF24]" : "border-[#FB7185]/45 text-[#9F1239] dark:text-[#FB7185]"}`,
											children: entry.status
										}), (Object.keys(entry.beforePreview ?? {}).length > 0 || Object.keys(entry.afterPreview ?? {}).length > 0) && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setExpandedAuditId(expanded ? null : entry.id),
											className: "block w-full text-[11px] text-[var(--md-primary)] hover:underline cursor-pointer",
											children: expanded ? "Tutup Diff" : "Lihat Diff"
										})]
									})]
								}),
								entry.errorCode && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[11px] font-mono text-[#9F1239] dark:text-[#FB7185]",
									children: ["Error: ", entry.errorCode]
								}),
								expanded && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid gap-2 sm:grid-cols-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2 font-mono text-[11px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)] mb-1",
										children: "Sebelum:"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
										className: "max-h-28 overflow-auto whitespace-pre-wrap text-[#9F1239] dark:text-[#FB7185]",
										children: JSON.stringify(entry.beforePreview ?? {}, null, 2)
									})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)] mb-1",
										children: "Sesudah:"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
										className: "max-h-28 overflow-auto whitespace-pre-wrap text-[var(--md-primary)]",
										children: JSON.stringify(entry.afterPreview ?? {}, null, 2)
									})] })]
								})
							]
						}, entry.id);
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Belum ada catatan audit konfigurasi yang cocok dengan filter ini."
					})
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "lg:col-span-5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
					className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx(Database, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}),
						"Snapshot Versi & Rollback (",
						versions.length,
						")"
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-[11px] text-[var(--md-on-surface-variant)]",
					children: "Snapshot otomatis tersimpan sebelum perubahan konfigurasi, import, atau workflow."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-80 overflow-y-auto space-y-2",
					children: versions.length ? versions.map((v, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-[var(--md-primary)]",
										children: ["v", versions.length - idx]
									}),
									" · ",
									v.reason
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									v.source,
									" (",
									v.actor,
									") · ",
									formatIndonesianDateTime(v.createdAtMs)
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							disabled: busy || loadingPreview,
							onClick: () => void handleOpenPreview(v.id),
							className: "shrink-0 rounded border border-[#FBBF24]/50 bg-[#FBBF24]/10 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FBBF24]/20 cursor-pointer",
							children: "Pratinjau Rollback"
						})]
					}, v.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: "Snapshot versi otomatis akan muncul setelah Anda menyimpan perubahan pengaturan grup atau workflow."
					})
				})]
			})]
		})]
	});
};
var MultiAccountManagerPanel = ({ busy, onBusyChange, onFeedback, onSnapshotRefresh, requestConfirm }) => {
	const [overview, setOverview] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(true);
	const [error, setError] = import_react.useState(null);
	const [selectedBotId, setSelectedBotId] = import_react.useState("");
	const [isoPolicy, setIsoPolicy] = import_react.useState("WARN");
	const [isoSimMode, setIsoSimMode] = import_react.useState(false);
	const [isoWelcome, setIsoWelcome] = import_react.useState(true);
	const [isoAntiLink, setIsoAntiLink] = import_react.useState(false);
	const loadOverview = import_react.useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await controlApiClient.getMultiAccountAutomationOverview();
			setOverview(data);
			if (!selectedBotId && data.accounts.length > 0) setSelectedBotId(data.activeBotId || data.accounts[0].botId);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal memuat ringkasan multi-akun.");
		} finally {
			setLoading(false);
		}
	}, [selectedBotId]);
	import_react.useEffect(() => {
		loadOverview();
	}, [loadOverview]);
	import_react.useEffect(() => {
		if (!overview || !selectedBotId) return;
		const acc = overview.accounts.find((a) => a.botId === selectedBotId);
		if (acc?.effectivePolicy) {
			setIsoPolicy(acc.effectivePolicy.moderationIntelPolicy);
			setIsoSimMode(acc.effectivePolicy.moderationSimulationMode);
			setIsoWelcome(acc.effectivePolicy.welcomeEnabled);
			setIsoAntiLink(acc.effectivePolicy.antiLinkEnabled);
		}
	}, [overview, selectedBotId]);
	const statusBadgeStyle = (state) => {
		if (state === "CONNECTED") return "border-[#10B981]/50 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]";
		if (state === "ERROR") return "border-[#FB7185]/50 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]";
		if (state === "PAIRING" || state === "CONNECTING" || state === "RECOVERING") return "border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]";
		return "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]";
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-4 text-xs",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
					className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Layers, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), "Manajer Otomasi Multi-Akun Terisolasi"]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-[11px] text-[var(--md-on-surface-variant)]",
					children: "Setiap akun WhatsApp memiliki sesi, aturan moderasi, workflow, dan status grup terpisah. Tidak ada akun yang bercampur."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2",
					children: [overview && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
						children: ["Diperbarui: ", formatIndonesianDateTime(overview.updatedAtMs)]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						disabled: loading || busy,
						onClick: () => void loadOverview(),
						className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
							className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`,
							"aria-hidden": "true"
						}), "Muat Ulang Akun"]
					})]
				})]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-[#9F1239] dark:text-[#FB7185]",
				children: error
			}),
			overview && overview.accounts.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-6 text-center text-[var(--md-on-surface-variant)]",
				children: "Belum ada akun bot terdaftar pada tenant ini."
			}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "grid gap-3 md:grid-cols-2",
				children: overview?.accounts.map((acc) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: `rounded-xl border p-4 space-y-3 ${acc.botId === selectedBotId ? "border-[var(--md-primary)]/65 bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]"}`,
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-bold text-sm text-[var(--md-on-surface)] truncate",
									children: [
										acc.label,
										" ",
										acc.isDefault && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "ml-1 font-mono text-[11px] text-[var(--md-primary)]",
											children: "[DEFAULT]"
										}),
										acc.isActive && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "ml-1 font-mono text-[11px] text-[var(--md-primary)]",
											children: "[AKTIF]"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: [
										"ID: ",
										acc.botId,
										" · ",
										acc.phoneMasked
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeStyle(acc.normalizedState)}`,
								children: acc.normalizedState
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-3 gap-2 text-[11px] tabular-nums",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Grup"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-bold text-[var(--md-on-surface)]",
										children: acc.groupsCount !== null ? acc.groupsCount : "Offline"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Fitur / WF"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-bold text-[var(--md-on-surface)]",
										children: [
											acc.activeFeaturesCount,
											"/",
											acc.totalRegistryFeatures,
											" · ",
											acc.activeWorkflowsCount,
											" WF"
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Warn / Mod"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-bold text-[#92400E] dark:text-[#FBBF24]",
										children: [
											acc.warningsCount,
											" / ",
											acc.moderationTriggersCount
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								"Scheduler: ",
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)]",
									children: acc.schedulerEnabled ? "AKTIF" : "NONAKTIF"
								}),
								" ·",
								" ",
								"Enabled: ",
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)]",
									children: acc.enabled ? "Ya" : "Tidak"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: acc.isolationScopeNote
						}),
						acc.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "rounded border border-[#FB7185]/40 bg-[#FB7185]/10 px-2.5 py-1.5 text-[11px] text-[#9F1239] dark:text-[#FB7185]",
							children: ["Kendala terakhir: ", acc.lastError]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap gap-2 pt-1",
							children: [
								!acc.isDefault && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busy,
									onClick: () => void (async () => {
										onBusyChange(true);
										try {
											const res = await controlApiClient.setMultiAccountDefaultBot(acc.botId);
											setOverview(res.overview);
											onFeedback({
												tone: "ok",
												text: `Bot "${acc.label}" dijadikan akun default.`
											});
										} catch (err) {
											onFeedback({
												tone: "err",
												text: err instanceof Error ? err.message : "Gagal mengubah default bot."
											});
										} finally {
											onBusyChange(false);
										}
									})(),
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
									children: "Jadikan Default"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busy,
									onClick: () => {
										if (acc.enabled) requestConfirm({
											title: `Nonaktifkan Akun "${acc.label}"?`,
											description: "Menonaktifkan akun akan menghentikan koneksi & otomasi pada akun ini tanpa menghapus sesi QR/Pairing Code.",
											confirmLabel: "Ya, Nonaktifkan",
											onRun: async () => {
												const res = await controlApiClient.toggleMultiAccountBotEnabled(acc.botId, false);
												setOverview(res.overview);
												onFeedback({
													tone: "ok",
													text: `Akun "${acc.label}" dinonaktifkan.`
												});
											}
										});
										else (async () => {
											onBusyChange(true);
											try {
												const res = await controlApiClient.toggleMultiAccountBotEnabled(acc.botId, true);
												setOverview(res.overview);
												onFeedback({
													tone: "ok",
													text: `Akun "${acc.label}" diaktifkan.`
												});
											} catch (err) {
												onFeedback({
													tone: "err",
													text: err instanceof Error ? err.message : "Gagal mengaktifkan akun."
												});
											} finally {
												onBusyChange(false);
											}
										})();
									},
									className: `rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${acc.enabled ? "border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
									children: acc.enabled ? "Nonaktifkan Akun" : "Aktifkan Akun"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setSelectedBotId(acc.botId),
									className: "rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/25 cursor-pointer",
									children: "Atur Kebijakan Akun Ini"
								})
							]
						})
					]
				}, acc.botId))
			}),
			overview && overview.accounts.length > 0 && selectedBotId && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
						className: "text-xs font-bold text-[var(--md-on-surface)]",
						children: ["Konfigurasi Terisolasi Khusus Akun: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-mono text-[var(--md-primary)]",
							children: selectedBotId
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-3 sm:grid-cols-2 lg:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1 text-[11px] text-[var(--md-on-surface-variant)]",
								children: ["Kebijakan Moderasi Cerdas", /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: isoPolicy,
									onChange: (e) => setIsoPolicy(e.target.value),
									className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "OBSERVE_ONLY",
											children: "OBSERVE_ONLY (Simulasi Aman)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WARN",
											children: "WARN (Catat Peringatan)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DELETE",
											children: "DELETE (Hapus Pesan)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ESCALATE",
											children: "ESCALATE (Warn + Auto-Kick Ambang)"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mode Simulasi Moderasi" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: isoSimMode,
									onChange: (e) => setIsoSimMode(e.target.checked),
									className: "accent-[var(--md-primary)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Sambutan Welcome" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: isoWelcome,
									onChange: (e) => setIsoWelcome(e.target.checked),
									className: "accent-[var(--md-primary)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiLink Otomatis" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: isoAntiLink,
									onChange: (e) => setIsoAntiLink(e.target.checked),
									className: "accent-[var(--md-primary)]"
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						disabled: busy,
						onClick: () => void (async () => {
							onBusyChange(true);
							try {
								const res = await controlApiClient.updateMultiAccountGroupConfig(selectedBotId, {
									moderationIntelPolicy: isoPolicy,
									moderationSimulationMode: isoSimMode,
									welcomeEnabled: isoWelcome,
									antiLinkEnabled: isoAntiLink
								});
								setOverview(res.overview);
								await onSnapshotRefresh();
								onFeedback({
									tone: "ok",
									text: `Kebijakan terisolasi akun "${selectedBotId}" diperbarui tanpa memengaruhi akun lain.`
								});
							} catch (err) {
								onFeedback({
									tone: "err",
									text: err instanceof Error ? err.message : "Gagal menyimpan kebijakan akun."
								});
							} finally {
								onBusyChange(false);
							}
						})(),
						className: "rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
						children: "Simpan Kebijakan Terisolasi"
					})
				]
			})
		]
	});
};
var ReliabilityCapabilityPanel = ({ busy }) => {
	const [report, setReport] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(true);
	const [error, setError] = import_react.useState(null);
	const [capSearch, setCapSearch] = import_react.useState("");
	const [capLevelFilter, setCapLevelFilter] = import_react.useState("ALL");
	const loadReport = import_react.useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const res = await controlApiClient.getGroupReliabilityReport();
			setReport(res);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal memuat laporan keandalan sistem.");
		} finally {
			setLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		loadReport();
	}, [loadReport]);
	const filteredCaps = import_react.useMemo(() => {
		if (!report) return [];
		const q = capSearch.trim().toLowerCase();
		return report.capabilities.filter((c) => {
			if (capLevelFilter !== "ALL") {
				if (capLevelFilter === "ACTIVE" && !c.configuredEnabled) return false;
				if (capLevelFilter === "DISABLED" && c.configuredEnabled) return false;
				if (capLevelFilter !== "ACTIVE" && capLevelFilter !== "DISABLED" && c.level !== capLevelFilter) return false;
			}
			if (!q) return true;
			return c.name.toLowerCase().includes(q) || c.featureId.toLowerCase().includes(q) || c.statusSummary.toLowerCase().includes(q);
		});
	}, [
		report,
		capSearch,
		capLevelFilter
	]);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-4 text-xs",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
					className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), "Pusat Keandalan Runtime & Kapabilitas 34 Fitur"]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-[11px] text-[var(--md-on-surface-variant)]",
					children: "Evaluasi langsung terhadap socket Baileys aktif, izin admin grup, dan kesiapan penyimpanan lokal."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					disabled: loading || busy,
					onClick: () => void loadReport(),
					className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
						className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`,
						"aria-hidden": "true"
					}), "Evaluasi Ulang"]
				})]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-[#9F1239] dark:text-[#FB7185]",
				children: error
			}),
			report && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid gap-4 lg:grid-cols-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(Server, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}),
									"Kesehatan Runtime & Antrean (",
									report.botLabel,
									")"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2 tabular-nums",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Lifecycle / Koneksi"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono font-bold text-[var(--md-on-surface)]",
											children: [
												report.runtime.lifecycleState,
												" · ",
												report.runtime.connectionState
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Reconnect / Backoff"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono font-bold text-[var(--md-on-surface)]",
											children: [
												report.runtime.reconnectAttempts,
												"x · ",
												report.runtime.backoffDelayMs,
												" ms"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Memori Node / Versi"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono font-bold text-[var(--md-on-surface)]",
											children: [
												report.runtime.memoryRssMb,
												" MB (",
												report.runtime.nodeVersion,
												")"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Antrean Aktif"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono font-bold text-[var(--md-on-surface)]",
											children: [
												"S:",
												report.runtime.queuePending.story,
												" M:",
												report.runtime.queuePending.media,
												" BG:",
												report.runtime.queuePending.background,
												" AI:",
												report.runtime.queuePending.ai
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: ["Heartbeat terakhir: ", formatIndonesianDateTime(report.runtime.lastHeartbeatAtMs)]
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Database, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), "Kesiapan Storage & Sesi Lokal"]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2 tabular-nums",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Direktori Sesi WA"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-bold text-[var(--md-on-surface)]",
											children: report.storage.sessionDirPresent ? `Tersedia (${report.storage.sessionFilesCount} file)` : "Belum dibuat"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Snapshot Rollback"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-bold text-[var(--md-on-surface)]",
											children: [report.storage.versionsCount, " versi"]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Audit & Workflow Store"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-bold text-[var(--md-primary)]",
											children: report.storage.auditFileReady && report.storage.workflowsFileReady ? "Terinisialisasi" : "Siap Menulis"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Scheduler Tahan Restart"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-bold text-[var(--md-on-surface)]",
											children: report.storage.schedulerStatePersisted ? "Persisted" : "Siaga"
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: ["Evaluasi keandalan: ", formatIndonesianDateTime(report.evaluatedAtMs)]
							})
						]
					})]
				}),
				report.diagnostics.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-[#FBBF24]/45 bg-[var(--md-surface-container)] p-4 space-y-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
						className: "font-bold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							}),
							"Diagnostik & Rekomendasi Nyata (",
							report.diagnostics.length,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "space-y-2",
						children: report.diagnostics.map((d) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-0.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: `font-mono text-[11px] mr-1.5 ${d.severity === "ERROR" ? "text-[#9F1239] dark:text-[#FB7185]" : d.severity === "WARN" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
										children: [
											"[",
											d.severity,
											"]"
										]
									}), d.title]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: d.detail
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[11px] text-[var(--md-primary)]",
									children: ["Saran: ", d.recommendation]
								})
							]
						}, d.id))
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
							className: "font-bold text-[var(--md-on-surface)]",
							children: "Status Kapabilitas 34 Fitur Registry"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								"Total: ",
								report.summaryCounts.totalFeatures,
								" · Socket Didukung: ",
								report.summaryCounts.socketSupported,
								" · Aktif Konfigurasi:",
								" ",
								report.summaryCounts.configuredActive,
								" · Siap Izin Admin Grup: ",
								report.summaryCounts.permissionGrantedInAnyGroup
							]
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
									className: "pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: capSearch,
									onChange: (e) => setCapSearch(e.target.value),
									placeholder: "Cari fitur...",
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1 text-[var(--md-on-surface)]"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
								value: capLevelFilter,
								onChange: (e) => setCapLevelFilter(e.target.value),
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: "ALL",
										children: [
											"Semua Level (",
											report.capabilities.length,
											")"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "ACTIVE",
										children: "Konfigurasi: Aktif"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "DISABLED",
										children: "Konfigurasi: Nonaktif"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "PERMISSION_GRANTED",
										children: "Level: PERMISSION_GRANTED"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "CONFIGURED",
										children: "Level: CONFIGURED"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "AVAILABLE",
										children: "Level: AVAILABLE"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "SUPPORTED",
										children: "Level: SUPPORTED"
									})
								]
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid gap-2 sm:grid-cols-2 max-h-80 overflow-y-auto pr-1",
						children: filteredCaps.map((cap) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)] truncate",
											children: cap.name
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: cap.featureId
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${cap.level === "PERMISSION_GRANTED" ? "border-[var(--md-primary)]/50 text-[var(--md-primary)]" : cap.level === "CONFIGURED" ? "border-[#FBBF24]/50 text-[#92400E] dark:text-[#FBBF24]" : "border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
										children: cap.level
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: cap.statusSummary
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-[11px] text-[var(--md-primary)]",
									children: [
										cap.configuredEnabled ? "Enabled" : "Disabled",
										" · ",
										cap.botAdminReadySummary
									]
								})
							]
						}, cap.featureId))
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-1.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
						className: "font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), "Batasan Jujur & Perangkat Fisik Android"]
					}), report.honestDisclaimers.map((line, i) => /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-[11px] text-[var(--md-on-surface-variant)]",
						children: ["· ", line]
					}, i))]
				})
			] })
		]
	});
};
// src/components/GroupManagementCenterPanel.tsx
var ACTION_MODES = [
	{
		value: "MONITOR_ONLY",
		label: "Monitor Saja (Catat Audit)"
	},
	{
		value: "WARN",
		label: "Beri Peringatan (Warn)"
	},
	{
		value: "DELETE",
		label: "Hapus Pesan (Butuh Bot Admin)"
	},
	{
		value: "DELETE_AND_WARN",
		label: "Hapus & Warn (Butuh Bot Admin)"
	},
	{
		value: "KICK_ON_MAX_WARN",
		label: "Hapus, Warn & Kick Saat Maks"
	}
];
var DEFAULT_SUITE_DRAFT = {
	featureOverrides: {},
	authorizedUsers: [],
	tagAllChunkSize: 25,
	tagAllDelayMs: 600,
	autoDeleteCommandDefault: true,
	rulesText: "",
	welcomeEnabled: true,
	goodbyeEnabled: false,
	tagNewMemberEnabled: false,
	welcomeTemplate: "Selamat datang {user} di *{group}*! Saat ini ada {count} anggota.{rules}",
	goodbyeTemplate: "Sampai jumpa {user} dari *{group}*.",
	antiLinkEnabled: false,
	antiLinkMode: "DELETE_AND_WARN",
	antiLinkWhitelist: [
		"youtube.com",
		"youtu.be",
		"github.com"
	],
	antiLinkBlockedDomains: ["bit.ly", "tinyurl.com"],
	antiSpamEnabled: false,
	antiSpamMaxMessages: 6,
	antiSpamWindowSec: 10,
	antiSpamRepeatMax: 3,
	antiSpamCmdRepeatMax: 4,
	antiSpamCooldownSec: 20,
	antiSpamMode: "WARN",
	antiToxicEnabled: false,
	antiToxicSensitivity: "MEDIUM",
	antiToxicBlockedWords: [
		"anjing",
		"babi",
		"bangsat",
		"kontol",
		"memek",
		"tolol",
		"goblok"
	],
	antiToxicWhitelist: ["anjir", "babi panggang"],
	antiToxicMode: "DELETE_AND_WARN",
	warningEnabled: true,
	warningMaxCount: 3,
	warningExpiryHours: 24,
	warningAutoKick: true,
	antiFloodMentionEnabled: false,
	antiFloodMentionMax: 5,
	antiFloodMentionMode: "DELETE_AND_WARN",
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
	moderationIntelPolicy: "WARN",
	moderationSimulationMode: false,
	moderationMemberWhitelist: [],
	moderationDuplicateWindowSec: 8,
	moderationRiskWeights: {
		antiLink: 40,
		antiSpam: 30,
		antiToxic: 35,
		antiFloodMention: 30
	},
	moderationThresholdWarn: 25,
	moderationThresholdDelete: 50,
	moderationThresholdEscalate: 80
};
function splitCsvInput(raw) {
	return raw.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
}
function downloadBlobFile(fileName, mimeType, content) {
	const blob = new Blob([content], { type: mimeType });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = fileName;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
var GroupManagementCenterPanel = ({ lang = "id", compactSummaryOnly = false, onOpenFullTab }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(true);
	const [busy, setBusy] = import_react.useState(false);
	const [feedback, setFeedback] = import_react.useState(null);
	const [subTab, setSubTab] = import_react.useState("dashboard");
	const [selectedScope, setSelectedScope] = import_react.useState("ACCOUNT");
	const [draft, setDraft] = import_react.useState(DEFAULT_SUITE_DRAFT);
	const [autoRefresh, setAutoRefresh] = import_react.useState(false);
	const [loadError, setLoadError] = import_react.useState(null);
	const [groupSearch, setGroupSearch] = import_react.useState("");
	const [groupFilterMode, setGroupFilterMode] = import_react.useState("ALL");
	const [featureStatusFilter, setFeatureStatusFilter] = import_react.useState("ALL");
	const [actionNote, setActionNote] = import_react.useState("");
	const [groupNameInput, setGroupNameInput] = import_react.useState("");
	const [groupDescInput, setGroupDescInput] = import_react.useState("");
	const [memberTargetInput, setMemberTargetInput] = import_react.useState("");
	const [pollQuestion, setPollQuestion] = import_react.useState("");
	const [pollOptionsText, setPollOptionsText] = import_react.useState("Setuju\nTidak Setuju");
	const [pollMultiSelect, setPollMultiSelect] = import_react.useState(false);
	const [actionOutput, setActionOutput] = import_react.useState(null);
	const [warnTargetInput, setWarnTargetInput] = import_react.useState("");
	const [warnReasonInput, setWarnReasonInput] = import_react.useState("");
	const [whitelistInput, setWhitelistInput] = import_react.useState("");
	const [blockedDomainInput, setBlockedDomainInput] = import_react.useState("");
	const [toxicWordsInput, setToxicWordsInput] = import_react.useState("");
	const [toxicWhitelistInput, setToxicWhitelistInput] = import_react.useState("");
	const [memberWhitelistInput, setMemberWhitelistInput] = import_react.useState("");
	const [modDryText, setModDryText] = import_react.useState("Cek promo klik https://bit.ly/demo-test");
	const [modDrySenderAdmin, setModDrySenderAdmin] = import_react.useState(false);
	const [modDryBotAdmin, setModDryBotAdmin] = import_react.useState(true);
	const [modDryResult, setModDryResult] = import_react.useState(null);
	const [arName, setArName] = import_react.useState("");
	const [arKeywords, setArKeywords] = import_react.useState("");
	const [arMatchMode, setArMatchMode] = import_react.useState("contains");
	const [arReplyText, setArReplyText] = import_react.useState("");
	const [arCooldown, setArCooldown] = import_react.useState(30);
	const [reactKeywords, setReactKeywords] = import_react.useState("");
	const [reactEmoji, setReactEmoji] = import_react.useState("🔥");
	const [reactCooldown, setReactCooldown] = import_react.useState(15);
	const [chatBackupConsent, setChatBackupConsent] = import_react.useState(false);
	const [chatBackupFormat, setChatBackupFormat] = import_react.useState("json");
	const [chatBackupPassphrase, setChatBackupPassphrase] = import_react.useState("");
	const [registrySearch, setRegistrySearch] = import_react.useState("");
	const [registryCategory, setRegistryCategory] = import_react.useState("ALL");
	const [confirmState, setConfirmState] = import_react.useState(null);
	const selectedGroupEntry = import_react.useMemo(() => snapshot?.groups.find((g) => g.groupJid === selectedScope || g.groupId === selectedScope) ?? null, [snapshot, selectedScope]);
	const activeGroupJid = selectedGroupEntry?.groupJid ?? snapshot?.groups[0]?.groupJid ?? "";
	const syncDraftFromSnapshot = import_react.useCallback((snap, scope) => {
		let base = {
			...DEFAULT_SUITE_DRAFT,
			...snap.globalConfig
		};
		if (scope === "ACCOUNT") base = {
			...base,
			...snap.accountConfig
		};
		else if (scope !== "GLOBAL") {
			const grp = snap.groups.find((g) => g.groupJid === scope || g.groupId === scope);
			if (grp) base = {
				...DEFAULT_SUITE_DRAFT,
				...grp.effectiveConfig
			};
		}
		setDraft(base);
		setWhitelistInput((base.antiLinkWhitelist ?? []).join(", "));
		setBlockedDomainInput((base.antiLinkBlockedDomains ?? []).join(", "));
		setToxicWordsInput((base.antiToxicBlockedWords ?? []).join(", "));
		setToxicWhitelistInput((base.antiToxicWhitelist ?? []).join(", "));
		setMemberWhitelistInput((base.moderationMemberWhitelist ?? []).join(", "));
	}, []);
	const loadSnapshot = import_react.useCallback(async () => {
		setLoading(true);
		setLoadError(null);
		try {
			const snap = await controlApiClient.getGroupAutomationSnapshot();
			setSnapshot(snap);
			syncDraftFromSnapshot(snap, selectedScope);
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Gagal memuat snapshot Pusat Manajemen Grup.";
			setLoadError(msg);
			setFeedback({
				tone: "err",
				text: msg
			});
		} finally {
			setLoading(false);
		}
	}, [selectedScope, syncDraftFromSnapshot]);
	import_react.useEffect(() => {
		loadSnapshot();
	}, [loadSnapshot]);
	import_react.useEffect(() => {
		if (!autoRefresh || compactSummaryOnly) return;
		let timer = null;
		const schedule = () => {
			if (timer !== null) {
				window.clearInterval(timer);
				timer = null;
			}
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			timer = window.setInterval(() => {
				loadSnapshot();
			}, 3e4);
		};
		schedule();
		const onVis = () => schedule();
		if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
		return () => {
			if (timer !== null) window.clearInterval(timer);
			if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
		};
	}, [
		autoRefresh,
		compactSummaryOnly,
		loadSnapshot
	]);
	const applyNewSnapshot = (snap, msg) => {
		setSnapshot(snap);
		syncDraftFromSnapshot(snap, selectedScope);
		if (msg) setFeedback({
			tone: "ok",
			text: msg
		});
	};
	const handleSaveConfigPatch = async (patch, label) => {
		setBusy(true);
		setFeedback(null);
		try {
			const scopeType = selectedScope === "GLOBAL" ? "GLOBAL" : selectedScope === "ACCOUNT" ? "ACCOUNT" : "GROUP";
			const snap = await controlApiClient.updateGroupAutomationConfig({
				scope: scopeType,
				groupJid: scopeType === "GROUP" ? selectedScope : void 0,
				patch
			});
			applyNewSnapshot(snap, `${label} berhasil disimpan.`);
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan."
			});
		} finally {
			setBusy(false);
		}
	};
	const handleToggleFeature = async (featureId, enabled) => {
		setBusy(true);
		setFeedback(null);
		try {
			const scopeType = selectedScope === "GLOBAL" ? "GLOBAL" : selectedScope === "ACCOUNT" ? "ACCOUNT" : "GROUP";
			const snap = await controlApiClient.toggleGroupAutomationFeature({
				featureId,
				enabled,
				scope: scopeType,
				groupJid: scopeType === "GROUP" ? selectedScope : void 0
			});
			applyNewSnapshot(snap, `Fitur ${featureId} diatur ke ${enabled ? "AKTIF" : "NONAKTIF"}.`);
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal mengubah status fitur."
			});
		} finally {
			setBusy(false);
		}
	};
	const runGroupAction = async (payload) => {
		if (!payload.groupJid) {
			setFeedback({
				tone: "err",
				text: "Pilih grup WhatsApp terlebih dahulu."
			});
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
				tone: "err",
				text: err instanceof Error ? err.message : "Gagal mengeksekusi aksi grup."
			});
		} finally {
			setBusy(false);
		}
	};
	const filteredGroups = import_react.useMemo(() => {
		if (!snapshot) return [];
		const q = groupSearch.trim().toLowerCase();
		return snapshot.groups.filter((g) => {
			if (groupFilterMode === "BOT_ADMIN" && !g.botIsAdmin) return false;
			if (groupFilterMode === "NOT_ADMIN" && g.botIsAdmin) return false;
			if (groupFilterMode === "CUSTOM_OVERRIDE" && !g.hasCustomOverride) return false;
			if (!q) return true;
			return g.subject.toLowerCase().includes(q) || g.groupJid.toLowerCase().includes(q);
		});
	}, [
		snapshot,
		groupSearch,
		groupFilterMode
	]);
	const filteredRegistry = import_react.useMemo(() => {
		const q = registrySearch.trim().toLowerCase();
		return CUYARA_FEATURE_REGISTRY.filter((f) => {
			if (registryCategory !== "ALL" && f.category !== registryCategory) return false;
			const ov = draft.featureOverrides?.[f.id];
			const enabled = typeof ov?.enabled === "boolean" ? ov.enabled : f.defaultEnabled;
			if (featureStatusFilter === "ACTIVE" && !enabled) return false;
			if (featureStatusFilter === "DISABLED" && enabled) return false;
			if (featureStatusFilter === "NEEDS_ADMIN" && !f.requiresBotAdmin) return false;
			if (featureStatusFilter === "CONDITIONAL" && f.runtimeCapability !== "CONDITIONAL") return false;
			if (!q) return true;
			return f.nameId.toLowerCase().includes(q) || f.nameEn.toLowerCase().includes(q) || f.descriptionId.toLowerCase().includes(q) || f.id.toLowerCase().includes(q) || f.commands.some((c) => c.includes(q));
		});
	}, [
		registryCategory,
		registrySearch,
		featureStatusFilter,
		draft.featureOverrides
	]);
	const dashboardMetrics = import_react.useMemo(() => {
		const groups = snapshot?.groups ?? [];
		const totalMembersObserved = groups.reduce((acc, g) => acc + (g.size || 0), 0);
		const totalCommands = groups.reduce((acc, g) => acc + g.stats.commandsExecuted, 0);
		const totalJoins = groups.reduce((acc, g) => acc + g.stats.joinsCount, 0);
		const totalMod = groups.reduce((acc, g) => acc + g.stats.moderationTriggers, 0);
		const activeAutoReplies = (snapshot?.autoReplyRules ?? []).filter((r) => r.enabled).length;
		const activeAutoReacts = (snapshot?.autoReactRules ?? []).filter((r) => r.enabled).length;
		const activeFeatures = CUYARA_FEATURE_REGISTRY.filter((f) => {
			const ov = draft.featureOverrides?.[f.id];
			return typeof ov?.enabled === "boolean" ? ov.enabled : f.defaultEnabled;
		}).length;
		const activeWorkflows = (snapshot?.workflows ?? []).filter((w) => w.enabled).length;
		const isStale = Boolean(snapshot?.dataFreshness && Date.now() - snapshot.dataFreshness.capturedAtMs > snapshot.dataFreshness.staleAfterSec * 1e3);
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
			isStale
		};
	}, [snapshot, draft.featureOverrides]);
	if (compactSummaryOnly) return /* @__PURE__ */ import_jsx_runtime.jsx("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-center justify-between gap-3",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
				className: "font-display text-base font-bold text-[var(--md-on-surface)] flex items-center gap-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
					className: "h-4 w-4 text-[var(--md-primary)]",
					"aria-hidden": "true"
				}), lang === "id" ? `Pusat Manajemen Grup & Otomasi (${CUYARA_FEATURE_REGISTRY.length} Fitur)` : `Group Management & Automation Center (${CUYARA_FEATURE_REGISTRY.length} Features)`]
			}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "mt-0.5 text-xs text-[var(--md-on-surface-variant)]",
				children: snapshot ? `${snapshot.groups.length} grup · ${snapshot.warnings.length} warn · ${dashboardMetrics.activeWorkflows} workflow aktif · ${dashboardMetrics.activeFeatures}/${CUYARA_FEATURE_REGISTRY.length} fitur aktif.` : "Dasbor grup, Smart Moderation, Visual Workflow Builder, Audit & Rollback, Multi-Akun & Keandalan."
			})] }), onOpenFullTab && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
				type: "button",
				onClick: onOpenFullTab,
				className: "rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 cursor-pointer",
				children: lang === "id" ? "Buka Tab Grup & Intelligence" : "Open Groups & Intelligence"
			})]
		})
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
					className: "font-display text-lg font-bold text-[var(--md-on-surface)] flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
						className: "h-5 w-5 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), lang === "id" ? "Pusat Manajemen Grup & Otomasi Lengkap" : "Group Management & Automation Center"]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
					children: lang === "id" ? "Prioritas konfigurasi: Safe Defaults < Global < Akun Bot < Override Per-Grup < Pengaturan Per-Fitur. Sinkron langsung dengan perintah WhatsApp." : "Resolution hierarchy: Safe Defaults < Global < Bot Account < Per-Group Override < Per-Feature Settings."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
							"aria-label": "Scope Konfigurasi Grup",
							value: selectedScope,
							onChange: (e) => {
								const next = e.target.value;
								setSelectedScope(next);
								if (snapshot) syncDraftFromSnapshot(snapshot, next);
							},
							className: "min-h-[36px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs text-[var(--md-on-surface)] max-w-[260px]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
									value: "ACCOUNT",
									children: [
										"Akun Bot (",
										snapshot?.botLabel || "Aktif",
										")"
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "GLOBAL",
									children: "Global (Semua Akun)"
								}),
								snapshot?.groups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
									value: g.groupJid,
									children: [
										"Grup: ",
										g.subject,
										" (",
										g.size,
										" anggota)",
										g.hasCustomOverride ? " ★" : ""
									]
								}, g.groupJid))
							]
						}),
						selectedGroupEntry?.hasCustomOverride && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: busy,
							onClick: () => setConfirmState({
								title: "Reset Override Grup?",
								description: `Pengaturan khusus untuk "${selectedGroupEntry.subject}" akan dihapus dan kembali mewarisi konfigurasi Akun/Global.`,
								confirmLabel: "Ya, Reset Grup",
								onRun: async () => {
									const snap = await controlApiClient.resetGroupAutomationOverride(selectedGroupEntry.groupJid);
									applyNewSnapshot(snap, "Override grup berhasil direset.");
								}
							}),
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FBBF24]/20 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), "Reset Override"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: loading || busy,
							onClick: () => void loadSnapshot(),
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
								className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`,
								"aria-hidden": "true"
							}), "Muat Ulang"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] text-[var(--md-on-surface-variant)] cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: autoRefresh,
								onChange: (e) => setAutoRefresh(e.target.checked),
								className: "accent-[var(--md-primary)]"
							}), "Auto 30d"]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2 text-[11px]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2 text-[var(--md-on-surface-variant)]",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx(Clock, {
							className: "h-3.5 w-3.5 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"Terakhir diperbarui:",
							" ",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[var(--md-on-surface)]",
								children: snapshot ? formatIndonesianDateTime(snapshot.updatedAtMs) : "Memuat..."
							})
						] }),
						snapshot?.dataFreshness && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "font-mono text-[11px]",
							children: [
								"· Sumber:",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: snapshot.dataFreshness.snapshotSource === "LIVE_SOCKET_AND_LOCAL" ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]",
									children: snapshot.dataFreshness.snapshotSource === "LIVE_SOCKET_AND_LOCAL" ? "Live Socket + Cache Lokal" : "Cache Lokal (Socket Offline)"
								})
							]
						}),
						dashboardMetrics.isStale && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "rounded border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
							children: "STALE (>45d) — Klik Muat Ulang"
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
					className: "text-[11px] text-[var(--md-on-surface-variant)]",
					children: "Statistik dihitung murni dari event runtime nyata"
				})]
			}),
			loadError && !snapshot && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-xs text-[#9F1239] dark:text-[#FB7185]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Gagal memuat Pusat Manajemen Grup: ", loadError] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => void loadSnapshot(),
					className: "rounded border border-[#FB7185]/50 px-2.5 py-1 text-[11px] font-semibold hover:bg-[#FB7185]/20 cursor-pointer",
					children: "Coba Lagi"
				})]
			}),
			selectedGroupEntry ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "font-semibold text-[var(--md-on-surface)]",
						children: selectedGroupEntry.subject
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${selectedGroupEntry.botIsAdmin ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
						children: selectedGroupEntry.botIsAdmin ? "Bot Admin" : "Bot Bukan Admin (Hapus/Kick/Promote Nonaktif)"
					}),
					selectedGroupEntry.isAnnounceLocked !== null && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]",
						children: selectedGroupEntry.isAnnounceLocked ? "🔒 Terkunci (Admin saja)" : "🔓 Terbuka"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "text-[var(--md-on-surface-variant)] tabular-nums",
						children: [
							"· ",
							selectedGroupEntry.size,
							" anggota · ",
							selectedGroupEntry.warningsCount,
							" warn aktif"
						]
					})
				]
			}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]",
				children: snapshot && snapshot.groups.length === 0 ? "Belum ada grup WhatsApp terdeteksi (bot belum terhubung atau belum tergabung ke grup). Anda tetap dapat mengatur konfigurasi Global / Akun Bot, membangun Workflow Visual, dan meninjau kapabilitas." : `Mengedit profil ${selectedScope === "GLOBAL" ? "Global Semua Akun" : `Akun Bot (${snapshot?.botLabel || "default"})`}. Pilih grup di dropdown atas atau di kartu Dasbor Grup untuk override per-grup.`
			}),
			feedback && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${feedback.tone === "ok" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
				children: [feedback.tone === "ok" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
					className: "h-4 w-4 shrink-0",
					"aria-hidden": "true"
				}) : /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
					className: "h-4 w-4 shrink-0",
					"aria-hidden": "true"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: feedback.text })]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "flex flex-wrap gap-1.5",
				children: [
					{
						id: "dashboard",
						label: "Dasbor Grup",
						icon: LayoutDashboard
					},
					{
						id: "actions",
						label: "Aksi & Welcome",
						icon: Users
					},
					{
						id: "moderation",
						label: "Smart Moderasi",
						icon: ShieldAlert
					},
					{
						id: "workflows",
						label: "Visual Builder",
						icon: Workflow
					},
					{
						id: "smart",
						label: "AutoReply & React",
						icon: Sparkles
					},
					{
						id: "audit",
						label: "Audit & Rollback",
						icon: History
					},
					{
						id: "multiaccount",
						label: "Multi-Akun",
						icon: Layers
					},
					{
						id: "reliability",
						label: "Keandalan & Izin",
						icon: ShieldCheck
					},
					{
						id: "analytics",
						label: "Analitik & Backup",
						icon: ChartColumn
					}
				].map((item) => {
					const Icon = item.icon;
					const active = subTab === item.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => setSubTab(item.id),
						className: `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${active ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						}), item.label]
					}, item.id);
				})
			}),
			subTab === "dashboard" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4 text-xs",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Grup & Anggota Terdeteksi"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-lg font-bold text-[var(--md-on-surface)]",
										children: [dashboardMetrics.totalGroups, " grup"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: snapshot?.dataFreshness?.groupsMetadataLive ? `${dashboardMetrics.totalMembersObserved} total anggota teramati` : "Metadata anggota menunggu koneksi"
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Status 34 Fitur Registry"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-lg font-bold text-[var(--md-primary)]",
										children: [
											dashboardMetrics.activeFeatures,
											" / ",
											CUYARA_FEATURE_REGISTRY.length,
											" Aktif"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: [dashboardMetrics.activeWorkflows, " workflow visual aktif"]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Aktivitas & Otomasi Grup"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-lg font-bold text-[var(--md-on-surface)]",
										children: [dashboardMetrics.totalCommands + dashboardMetrics.totalJoins, " event"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											"Cmd ",
											dashboardMetrics.totalCommands,
											" · Join ",
											dashboardMetrics.totalJoins,
											" · Reply ",
											dashboardMetrics.activeAutoReplies,
											" · React ",
											dashboardMetrics.activeAutoReacts
										]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Moderasi & Peringatan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-lg font-bold text-[#92400E] dark:text-[#FBBF24]",
										children: [
											snapshot?.warnings.length ?? 0,
											" warn · ",
											dashboardMetrics.totalMod,
											" moderasi"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											"Policy: ",
											draft.moderationIntelPolicy ?? "WARN",
											draft.moderationSimulationMode ? " (SIMULASI)" : ""
										]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "text-sm font-bold text-[var(--md-on-surface)]",
								children: "Daftar Grup Terpantau"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Klik kartu grup untuk melihat konfigurasi efektif dan mengelola aturan khusus grup tersebut."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "relative",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
										className: "pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: groupSearch,
										onChange: (e) => setGroupSearch(e.target.value),
										placeholder: "Cari nama atau JID grup...",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1 text-[var(--md-on-surface)]"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: groupFilterMode,
									onChange: (e) => setGroupFilterMode(e.target.value),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: "ALL",
											children: [
												"Semua Grup (",
												snapshot?.groups.length ?? 0,
												")"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "BOT_ADMIN",
											children: "Bot Sebagai Admin"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "NOT_ADMIN",
											children: "Bot Bukan Admin"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "CUSTOM_OVERRIDE",
											children: "Punya Override Khusus"
										})
									]
								})]
							})]
						}), loading && !snapshot ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "py-4 text-center text-[var(--md-on-surface-variant)]",
							children: "Memuat daftar grup dan statistik..."
						}) : filteredGroups.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 text-center text-[var(--md-on-surface-variant)]",
							children: snapshot?.groups.length ? "Tidak ada grup yang cocok dengan filter pencarian saat ini." : "Belum ada grup WhatsApp terhubung pada sesi bot ini."
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid gap-2.5 md:grid-cols-2 max-h-72 overflow-y-auto pr-1",
							children: filteredGroups.map((g) => {
								const isSel = selectedScope === g.groupJid;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => {
										setSelectedScope(g.groupJid);
										if (snapshot) syncDraftFromSnapshot(snapshot, g.groupJid);
									},
									className: `rounded-lg border p-3 text-left transition-colors cursor-pointer ${isSel ? "border-[var(--md-primary)] bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/70 hover:border-[var(--md-primary)]/50"}`,
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-start justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-semibold text-[var(--md-on-surface)] truncate",
												children: g.subject
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `shrink-0 font-mono text-[11px] font-semibold ${g.botIsAdmin ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
												children: g.botIsAdmin ? "ADMIN" : "MEMBER"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
											children: [
												g.size,
												" anggota · Pesan: ",
												g.stats.messagesTotal,
												" · Mod: ",
												g.stats.moderationTriggers,
												" · Warn:",
												" ",
												g.warningsCount
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
											children: [
												"Command: ",
												g.stats.commandsExecuted,
												" · Join: +",
												g.stats.joinsCount,
												" / -",
												g.stats.leavesCount,
												g.hasCustomOverride ? " · ★ Override Aktif" : ""
											]
										})
									]
								}, g.groupJid);
							})
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Status 34 Fitur Registry (",
									filteredRegistry.length,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Menampilkan status aktif/nonaktif efektif & prasyarat izin Bot Admin per fitur."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: registrySearch,
									onChange: (e) => setRegistrySearch(e.target.value),
									placeholder: "Cari fitur atau #perintah...",
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: featureStatusFilter,
									onChange: (e) => setFeatureStatusFilter(e.target.value),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: "ALL",
											children: [
												"Semua Status (",
												CUYARA_FEATURE_REGISTRY.length,
												")"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ACTIVE",
											children: "Hanya Aktif"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DISABLED",
											children: "Hanya Nonaktif"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "NEEDS_ADMIN",
											children: "Butuh Bot Admin"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "CONDITIONAL",
											children: "Conditional / Terbatas"
										})
									]
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto pr-1",
							children: filteredRegistry.map((f) => {
								const ov = draft.featureOverrides?.[f.id];
								const enabled = typeof ov?.enabled === "boolean" ? ov.enabled : f.defaultEnabled;
								const needsAdminNow = f.requiresBotAdmin && selectedGroupEntry && !selectedGroupEntry.botIsAdmin;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)] truncate",
											children: lang === "id" ? f.nameId : f.nameEn
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] truncate",
											children: [
												needsAdminNow ? "Butuh Admin Grup" : f.runtimeCapability,
												" · ",
												f.commands[0] ? `#${f.commands[0]}` : f.id
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleToggleFeature(f.id, !enabled),
										className: `shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${enabled ? needsAdminNow ? "border-[#FBBF24]/50 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
										children: enabled ? needsAdminNow ? "IZIN" : "ON" : "OFF"
									})]
								}, f.id);
							})
						})]
					})
				]
			}),
			subTab === "actions" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "text-sm font-bold text-[var(--md-on-surface)]",
								children: "Eksekusi Aksi Grup Langsung"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: ["Target grup aktif: ", selectedGroupEntry?.subject || activeGroupJid || "Belum ada grup dipilih"]
							})] }), !activeGroupJid && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-2 py-0.5 text-[11px] text-[#92400E] dark:text-[#FBBF24]",
								children: "Hubungkan WhatsApp & pilih grup untuk menjalankan aksi langsung"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-3 md:grid-cols-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Pesan Pengumuman / Catatan Tag"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: actionNote,
										onChange: (e) => setActionNote(e.target.value),
										placeholder: "Contoh: Rapat dimulai pukul 19.00 WIB",
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap gap-1.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => void runGroupAction({
													action: "TAGALL",
													groupJid: activeGroupJid,
													text: actionNote
												}),
												className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer",
												children: "TagAll"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => void runGroupAction({
													action: "HIDETAG",
													groupJid: activeGroupJid,
													text: actionNote
												}),
												className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer",
												children: "HideTag"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => void runGroupAction({
													action: "TAGADMIN",
													groupJid: activeGroupJid,
													text: actionNote
												}),
												className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer",
												children: "TagAdmin"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => void runGroupAction({
													action: "GROUPINFO",
													groupJid: activeGroupJid
												}),
												className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45 cursor-pointer",
												children: "GroupInfo"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => void runGroupAction({
													action: "UNLOCK",
													groupJid: activeGroupJid
												}),
												className: "inline-flex items-center gap-1 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1.5 text-xs font-semibold text-[var(--md-primary)] disabled:opacity-45 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(LockOpen, {
													className: "h-3 w-3",
													"aria-hidden": "true"
												}), "Buka Grup"]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => setConfirmState({
													title: "Kunci Grup (Mode Admin)?",
													description: "Anggota biasa tidak akan dapat mengirim pesan di grup ini sampai dibuka kembali.",
													confirmLabel: "Ya, Kunci Grup",
													onRun: () => runGroupAction({
														action: "LOCK",
														groupJid: activeGroupJid
													})
												}),
												className: "inline-flex items-center gap-1 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-2.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] disabled:opacity-45 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
													className: "h-3 w-3",
													"aria-hidden": "true"
												}), "Tutup Grup"]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy || !activeGroupJid,
												onClick: () => setConfirmState({
													title: "Reset Link Undangan Grup?",
													description: "Link undangan grup lama akan hangus dan digantikan link baru oleh WhatsApp.",
													confirmLabel: "Ya, Reset Link",
													onRun: () => runGroupAction({
														action: "RESETLINK",
														groupJid: activeGroupJid
													})
												}),
												className: "rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer",
												children: "Reset Link"
											})
										]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-semibold text-[var(--md-on-surface)]",
										children: "Buat Native Poll WhatsApp (#poll)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: pollQuestion,
										onChange: (e) => setPollQuestion(e.target.value),
										placeholder: "Pertanyaan polling...",
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
										rows: 2,
										value: pollOptionsText,
										onChange: (e) => setPollOptionsText(e.target.value),
										placeholder: "Opsi per baris (minimal 2, maks 12)",
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: pollMultiSelect,
												onChange: (e) => setPollMultiSelect(e.target.checked),
												className: "accent-[var(--md-primary)]"
											}), "Boleh pilih lebih dari 1 opsi"]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy || !activeGroupJid || !pollQuestion.trim(),
											onClick: () => void runGroupAction({
												action: "POLL",
												groupJid: activeGroupJid,
												pollQuestion: pollQuestion.trim(),
												pollOptions: pollOptionsText.split("\n").map((s) => s.trim()).filter(Boolean),
												multiSelect: pollMultiSelect
											}),
											className: "inline-flex items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Send, {
												className: "h-3 w-3",
												"aria-hidden": "true"
											}), "Kirim Poll"]
										})]
									})
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-3 md:grid-cols-3 pt-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: groupNameInput,
										onChange: (e) => setGroupNameInput(e.target.value),
										placeholder: "Nama grup baru (#setname)",
										className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy || !activeGroupJid || !groupNameInput.trim(),
										onClick: () => void runGroupAction({
											action: "SETNAME",
											groupJid: activeGroupJid,
											text: groupNameInput
										}),
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] disabled:opacity-45 cursor-pointer",
										children: "SetNama"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: groupDescInput,
										onChange: (e) => setGroupDescInput(e.target.value),
										placeholder: "Deskripsi grup baru (#setdesc)",
										className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy || !activeGroupJid,
										onClick: () => void runGroupAction({
											action: "SETDESC",
											groupJid: activeGroupJid,
											text: groupDescInput
										}),
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] disabled:opacity-45 cursor-pointer",
										children: "SetDesc"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex gap-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: memberTargetInput,
											onChange: (e) => setMemberTargetInput(e.target.value),
											placeholder: "Nomor/JID target (628xxx)",
											className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy || !activeGroupJid || !memberTargetInput.trim(),
											onClick: () => void runGroupAction({
												action: "PROMOTE",
												groupJid: activeGroupJid,
												targetJids: splitCsvInput(memberTargetInput)
											}),
											className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45 cursor-pointer",
											children: "Promote"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy || !activeGroupJid || !memberTargetInput.trim(),
											onClick: () => setConfirmState({
												title: "Demote Admin Grup?",
												description: `Target "${memberTargetInput}" akan diturunkan dari status admin grup.`,
												confirmLabel: "Ya, Demote",
												onRun: () => runGroupAction({
													action: "DEMOTE",
													groupJid: activeGroupJid,
													targetJids: splitCsvInput(memberTargetInput)
												})
											}),
											className: "rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-2 py-1.5 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer",
											children: "Demote"
										})
									]
								})
							]
						}),
						actionOutput && /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
							className: "whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 font-mono text-[11px] text-[var(--md-on-surface)]",
							children: actionOutput
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "text-sm font-bold text-[var(--md-on-surface)]",
							children: "Welcome, TagNewMember, Aturan Grup (#rules) & Auto-Hapus Command"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-2.5 sm:grid-cols-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Welcome Member Baru" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: draft.welcomeEnabled,
										onChange: (e) => setDraft((p) => ({
											...p,
											welcomeEnabled: e.target.checked
										})),
										className: "accent-[var(--md-primary)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "TagNewMember + Aturan (#tagnewmember)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: draft.tagNewMemberEnabled,
										onChange: (e) => setDraft((p) => ({
											...p,
											tagNewMemberEnabled: e.target.checked
										})),
										className: "accent-[var(--md-primary)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Goodbye Member Keluar" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: draft.goodbyeEnabled,
										onChange: (e) => setDraft((p) => ({
											...p,
											goodbyeEnabled: e.target.checked
										})),
										className: "accent-[var(--md-primary)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Auto-Hapus Command Sukses (#autodelcmd)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: draft.autoDeleteCommandDefault,
										onChange: (e) => setDraft((p) => ({
											...p,
											autoDeleteCommandDefault: e.target.checked
										})),
										className: "accent-[var(--md-primary)]"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-3 md:grid-cols-2 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "mb-1 block text-[var(--md-on-surface-variant)]",
									children: "Aturan Grup (#rules)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 3,
									value: draft.rulesText,
									onChange: (e) => setDraft((p) => ({
										...p,
										rulesText: e.target.value
									})),
									placeholder: "1. Dilarang spam & kirim link tanpa izin...",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "mb-1 block text-[var(--md-on-surface-variant)]",
									children: [
										"Template Welcome & TagNewMember (",
										"{user}",
										", ",
										"{group}",
										", ",
										"{count}",
										", ",
										"{rules}",
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 2,
									value: draft.welcomeTemplate,
									onChange: (e) => setDraft((p) => ({
										...p,
										welcomeTemplate: e.target.value
									})),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "mb-1 block text-[var(--md-on-surface-variant)]",
									children: "Template Goodbye"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: draft.goodbyeTemplate,
									onChange: (e) => setDraft((p) => ({
										...p,
										goodbyeTemplate: e.target.value
									})),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
								})] })
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							disabled: busy,
							onClick: () => void handleSaveConfigPatch({
								welcomeEnabled: draft.welcomeEnabled,
								tagNewMemberEnabled: draft.tagNewMemberEnabled,
								goodbyeEnabled: draft.goodbyeEnabled,
								autoDeleteCommandDefault: draft.autoDeleteCommandDefault,
								rulesText: draft.rulesText,
								welcomeTemplate: draft.welcomeTemplate,
								goodbyeTemplate: draft.goodbyeTemplate
							}, "Pengaturan Onboarding & Aturan Grup"),
							className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
							children: "Simpan Pengaturan Grup"
						})
					]
				})]
			}),
			subTab === "moderation" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "text-sm font-bold text-[var(--md-on-surface)]",
									children: "Moderasi Grup Terpadu (AntiLink, AntiSpam, AntiToxic Aturan, AntiFloodMention & AntiDelete)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Filter kata berbasis aturan lokal + whitelist (tanpa klaim AI)"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-3 md:grid-cols-2 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "flex items-center justify-between font-semibold text-[var(--md-on-surface)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiLink (Whitelist Domain)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: draft.antiLinkEnabled,
													onChange: (e) => setDraft((p) => ({
														...p,
														antiLinkEnabled: e.target.checked
													})),
													className: "accent-[var(--md-primary)]"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("select", {
												value: draft.antiLinkMode,
												onChange: (e) => setDraft((p) => ({
													...p,
													antiLinkMode: e.target.value
												})),
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
												children: ACTION_MODES.map((m) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: m.value,
													children: m.label
												}, m.value))
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: whitelistInput,
												onChange: (e) => setWhitelistInput(e.target.value),
												placeholder: "Whitelist domain (pisah koma): youtube.com, github.com",
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: blockedDomainInput,
												onChange: (e) => setBlockedDomainInput(e.target.value),
												placeholder: "Domain wajib blokir: bit.ly, tinyurl.com",
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "flex items-center justify-between font-semibold text-[var(--md-on-surface)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiSpam (Sliding Window + Flood Command)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: draft.antiSpamEnabled,
													onChange: (e) => setDraft((p) => ({
														...p,
														antiSpamEnabled: e.target.checked
													})),
													className: "accent-[var(--md-primary)]"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("select", {
												value: draft.antiSpamMode,
												onChange: (e) => setDraft((p) => ({
													...p,
													antiSpamMode: e.target.value
												})),
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
												children: ACTION_MODES.map((m) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: m.value,
													children: m.label
												}, m.value))
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-3 gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["Maks Pesan", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 2,
															max: 60,
															value: draft.antiSpamMaxMessages,
															onChange: (e) => setDraft((p) => ({
																...p,
																antiSpamMaxMessages: Number(e.target.value) || 6
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["Window (dtk)", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 3,
															max: 120,
															value: draft.antiSpamWindowSec,
															onChange: (e) => setDraft((p) => ({
																...p,
																antiSpamWindowSec: Number(e.target.value) || 10
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["Cooldown (dtk)", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 5,
															max: 300,
															value: draft.antiSpamCooldownSec,
															onChange: (e) => setDraft((p) => ({
																...p,
																antiSpamCooldownSec: Number(e.target.value) || 20
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													})
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "flex items-center justify-between font-semibold text-[var(--md-on-surface)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiToxic (Aturan Leksikal & Whitelist)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: draft.antiToxicEnabled,
													onChange: (e) => setDraft((p) => ({
														...p,
														antiToxicEnabled: e.target.checked
													})),
													className: "accent-[var(--md-primary)]"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-2 gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("select", {
													value: draft.antiToxicMode,
													onChange: (e) => setDraft((p) => ({
														...p,
														antiToxicMode: e.target.value
													})),
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[var(--md-on-surface)]",
													children: ACTION_MODES.map((m) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: m.value,
														children: m.label
													}, m.value))
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
													value: draft.antiToxicSensitivity,
													onChange: (e) => setDraft((p) => ({
														...p,
														antiToxicSensitivity: e.target.value
													})),
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[var(--md-on-surface)]",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "LOW",
															children: "Sensitivitas: LOW (Kata Utuh)"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "MEDIUM",
															children: "Sensitivitas: MEDIUM"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "HIGH",
															children: "Sensitivitas: HIGH (Normalisasi Leet)"
														})
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: toxicWordsInput,
												onChange: (e) => setToxicWordsInput(e.target.value),
												placeholder: "Kata terlarang (pisah koma)",
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: toxicWhitelistInput,
												onChange: (e) => setToxicWhitelistInput(e.target.value),
												placeholder: "Whitelist aman (mencegah false positive)",
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-2 gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "flex items-center justify-between font-semibold text-[var(--md-on-surface)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiFloodMention" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "checkbox",
														checked: draft.antiFloodMentionEnabled,
														onChange: (e) => setDraft((p) => ({
															...p,
															antiFloodMentionEnabled: e.target.checked
														})),
														className: "accent-[var(--md-primary)]"
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "flex items-center justify-between font-semibold text-[var(--md-on-surface)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "AntiDelete Grup" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "checkbox",
														checked: draft.antiDeleteEnabledInGroup,
														onChange: (e) => setDraft((p) => ({
															...p,
															antiDeleteEnabledInGroup: e.target.checked
														})),
														className: "accent-[var(--md-primary)]"
													})]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-3 gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["Maks Mention", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 2,
															max: 50,
															value: draft.antiFloodMentionMax,
															onChange: (e) => setDraft((p) => ({
																...p,
																antiFloodMentionMax: Number(e.target.value) || 5
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["Maks Warn", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 1,
															max: 20,
															value: draft.warningMaxCount,
															onChange: (e) => setDraft((p) => ({
																...p,
																warningMaxCount: Number(e.target.value) || 3
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "text-[11px] text-[var(--md-on-surface-variant)]",
														children: ["TTL Warn (Jam)", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "number",
															min: 0,
															max: 720,
															value: draft.warningExpiryHours,
															onChange: (e) => setDraft((p) => ({
																...p,
																warningExpiryHours: Math.max(0, Number(e.target.value) || 0)
															})),
															className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
														})]
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap gap-3 pt-1",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: draft.warningEnabled,
															onChange: (e) => setDraft((p) => ({
																...p,
																warningEnabled: e.target.checked
															})),
															className: "accent-[var(--md-primary)]"
														}), "Aktifkan Sistem Warn"]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: draft.warningAutoKick,
															onChange: (e) => setDraft((p) => ({
																...p,
																warningAutoKick: e.target.checked
															})),
															className: "accent-[var(--md-primary)]"
														}), "Auto-Kick Maks Warn"]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: draft.exemptGroupAdmins,
															onChange: (e) => setDraft((p) => ({
																...p,
																exemptGroupAdmins: e.target.checked
															})),
															className: "accent-[var(--md-primary)]"
														}), "Kecualikan Admin Grup"]
													})
												]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: busy,
								onClick: () => void handleSaveConfigPatch({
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
									antiDeleteEnabledInGroup: draft.antiDeleteEnabledInGroup
								}, "Pengaturan Moderasi & Peringatan"),
								className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
								children: "Simpan Pengaturan Moderasi"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-4 lg:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
										className: "text-xs font-bold text-[var(--md-on-surface)]",
										children: [
											"Peringatan Aktif (",
											snapshot?.warnings.length ?? 0,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy || (snapshot?.warnings.length ?? 0) === 0,
										onClick: () => setConfirmState({
											title: "Reset Peringatan Grup?",
											description: `Semua catatan peringatan ${selectedGroupEntry ? `untuk "${selectedGroupEntry.subject}"` : "pada bot ini"} akan dihapus.`,
											confirmLabel: "Ya, Reset Warn",
											onRun: async () => {
												const res = await controlApiClient.resetGroupAutomationWarnings(selectedGroupEntry?.groupJid || void 0);
												applyNewSnapshot(res.snapshot, `${res.cleared} peringatan dibersihkan.`);
											}
										}),
										className: "rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer",
										children: "Reset Peringatan"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex gap-1.5 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: warnTargetInput,
											onChange: (e) => setWarnTargetInput(e.target.value),
											placeholder: "Nomor/JID pelanggar",
											className: "min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: warnReasonInput,
											onChange: (e) => setWarnReasonInput(e.target.value),
											placeholder: "Alasan warn",
											className: "min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy || !activeGroupJid || !warnTargetInput.trim(),
											onClick: () => void (async () => {
												setBusy(true);
												try {
													const res = await controlApiClient.addGroupManualWarning({
														groupJid: activeGroupJid,
														participantJid: warnTargetInput.trim(),
														reason: warnReasonInput.trim() || "Pelanggaran aturan grup"
													});
													setWarnTargetInput("");
													setWarnReasonInput("");
													applyNewSnapshot(res.snapshot, "Peringatan ditambahkan.");
												} catch (err) {
													setFeedback({
														tone: "err",
														text: err instanceof Error ? err.message : "Gagal menambah warn."
													});
												} finally {
													setBusy(false);
												}
											})(),
											className: "rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
											children: "+ Warn"
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-56 overflow-y-auto space-y-2",
									children: snapshot?.warnings.length ? snapshot.warnings.map((w) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold text-[var(--md-on-surface)]",
												children: [
													w.participantLabel,
													" · ",
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "text-[#92400E] dark:text-[#FBBF24]",
														children: [w.count, "x"]
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
												children: w.reason
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setConfirmState({
												title: "Hapus Peringatan Anggota?",
												description: `Peringatan untuk ${w.participantLabel} akan dihapus.`,
												confirmLabel: "Hapus",
												onRun: async () => {
													const res = await controlApiClient.resetGroupAutomationWarnings(w.groupJid, w.participantJid);
													applyNewSnapshot(res.snapshot, "Peringatan anggota dihapus.");
												}
											}),
											className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer",
											"aria-label": "Hapus peringatan",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											})
										})]
									}, w.key)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: "Belum ada peringatan aktif."
									})
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
								className: "text-xs font-bold text-[var(--md-on-surface)]",
								children: "Audit Moderasi & Log Anti-Delete Grup (Khusus Pemilik)"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "max-h-64 overflow-y-auto space-y-2 text-xs",
								children: [
									snapshot?.antiDeleteLogs.slice(0, 6).map((ad) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#FBBF24]/30 bg-[var(--md-surface-container)] p-2.5 space-y-0.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
												children: [
													"[ANTI-DELETE] ",
													ad.senderName,
													" (",
													ad.groupSubject,
													")"
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface)]",
												children: ad.contentPreview
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-variant)]",
												children: formatIndonesianDateTime(ad.capturedAtMs)
											})
										]
									}, ad.id)),
									snapshot?.moderationAudit.slice(0, 10).map((ma) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												"[",
												ma.actionTaken,
												"] ",
												ma.reason
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												formatIndonesianDateTime(ma.timestampMs),
												" · BotAdmin=",
												String(ma.botIsAdmin)
											]
										})]
									}, ma.id)),
									!snapshot?.moderationAudit.length && !snapshot?.antiDeleteLogs.length && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: "Belum ada kejadian moderasi atau anti-delete grup yang tercatat."
									})
								]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
									className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), "Smart Moderation Intelligence (Rule-Based Risk Scoring 0–100)"]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Deteksi berbasis aturan lokal (tanpa klaim AI/ML) dengan skor risiko LOW / MEDIUM / HIGH / CRITICAL, penjelasan setiap keputusan, dan Mode Simulasi."
								})] }), draft.moderationSimulationMode && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded border border-[#FBBF24]/55 bg-[#FBBF24]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]",
									children: "MODE SIMULASI / OBSERVE AKTIF"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-3 md:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "block space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Kebijakan Aksi Otomatis"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: draft.moderationIntelPolicy ?? "WARN",
												onChange: (e) => setDraft((p) => ({
													...p,
													moderationIntelPolicy: e.target.value
												})),
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "OBSERVE_ONLY",
														children: "OBSERVE_ONLY (Catat Skor & Audit Saja)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "WARN",
														children: "WARN (Catat Peringatan Sesuai Ambang)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "DELETE",
														children: "DELETE (Hapus Pesan jika Bot Admin)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "ESCALATE",
														children: "ESCALATE (Hapus + Warn + Auto-Kick Ambang Tinggi)"
													})
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex items-center justify-between rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan Mode Simulasi / Observasi" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: Boolean(draft.moderationSimulationMode),
												onChange: (e) => setDraft((p) => ({
													...p,
													moderationSimulationMode: e.target.checked
												})),
												className: "accent-[var(--md-primary)]"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "block space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Whitelist Anggota Aman (JID/Nomor, pisah koma)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: memberWhitelistInput,
												onChange: (e) => setMemberWhitelistInput(e.target.value),
												placeholder: "Contoh: 6281234567890",
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "block space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Jendela Anti-Duplikat Event (detik)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 1,
												max: 120,
												value: draft.moderationDuplicateWindowSec ?? 8,
												onChange: (e) => setDraft((p) => ({
													...p,
													moderationDuplicateWindowSec: Math.max(1, Number(e.target.value) || 8)
												})),
												className: "w-28 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[var(--md-on-surface)] tabular-nums"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleSaveConfigPatch({
												moderationIntelPolicy: draft.moderationIntelPolicy ?? "WARN",
												moderationSimulationMode: Boolean(draft.moderationSimulationMode),
												moderationMemberWhitelist: splitCsvInput(memberWhitelistInput),
												moderationDuplicateWindowSec: draft.moderationDuplicateWindowSec ?? 8,
												moderationRiskWeights: draft.moderationRiskWeights,
												moderationThresholdWarn: draft.moderationThresholdWarn,
												moderationThresholdDelete: draft.moderationThresholdDelete,
												moderationThresholdEscalate: draft.moderationThresholdEscalate
											}, "Kebijakan Smart Moderation"),
											className: "rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
											children: "Simpan Kebijakan Smart Moderation"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: "Uji Simulasi Risk Score (Dry-Run Tanpa Ubah Warn Nyata)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
											rows: 2,
											value: modDryText,
											onChange: (e) => setModDryText(e.target.value),
											placeholder: "Ketik pesan contoh untuk diuji...",
											className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-3",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "checkbox",
														checked: modDryBotAdmin,
														onChange: (e) => setModDryBotAdmin(e.target.checked),
														className: "accent-[var(--md-primary)]"
													}), "Bot Admin"]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "checkbox",
														checked: modDrySenderAdmin,
														onChange: (e) => setModDrySenderAdmin(e.target.checked),
														className: "accent-[var(--md-primary)]"
													}), "Pengirim Admin"]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													disabled: busy || !modDryText.trim(),
													onClick: () => void (async () => {
														setBusy(true);
														try {
															const out = await controlApiClient.dryRunGroupModeration({
																groupJid: activeGroupJid || void 0,
																text: modDryText,
																senderIsAdmin: modDrySenderAdmin,
																botIsAdmin: modDryBotAdmin
															});
															setModDryResult(out);
														} catch (err) {
															setFeedback({
																tone: "err",
																text: err instanceof Error ? err.message : "Gagal menjalankan simulasi moderasi."
															});
														} finally {
															setBusy(false);
														}
													})(),
													className: "inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 px-3 py-1 font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 cursor-pointer",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
														className: "h-3 w-3",
														"aria-hidden": "true"
													}), "Uji Skor Risiko"]
												})
											]
										}),
										modDryResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-1 text-[11px] tabular-nums",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "font-semibold text-[var(--md-on-surface)]",
														children: [
															"Skor: ",
															modDryResult.riskScore ?? 0,
															"/100 (",
															modDryResult.riskLevel ?? "LOW",
															")"
														]
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
														children: ["Policy: ", modDryResult.policy ?? "WARN"]
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[var(--md-on-surface-variant)]",
													children: modDryResult.explanation
												}),
												modDryResult.signals && modDryResult.signals.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "font-mono text-[11px] text-[var(--md-primary)]",
													children: ["Sinyal: ", modDryResult.signals.map((s) => `${s.rule}(+${s.weight})`).join(", ")]
												}),
												modDryResult.actionBlockedReason && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[11px] text-[#9F1239] dark:text-[#FB7185]",
													children: ["Penahanan aksi: ", modDryResult.actionBlockedReason]
												})
											]
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: [
											"Profil Risiko Anggota Tercatat (",
											snapshot?.memberRiskProfiles?.length ?? 0,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy || !snapshot?.memberRiskProfiles?.length,
										onClick: () => setConfirmState({
											title: "Bersihkan Profil Risiko Anggota?",
											description: "Riwayat skor risiko pelanggaran anggota pada grup ini akan direset.",
											confirmLabel: "Ya, Bersihkan",
											onRun: async () => {
												const res = await controlApiClient.clearGroupMemberRiskProfiles(selectedGroupEntry?.groupJid || void 0);
												applyNewSnapshot(res.snapshot, `${res.clearedCount} profil risiko dibersihkan.`);
											}
										}),
										className: "rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2.5 py-1 text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] disabled:opacity-45 cursor-pointer",
										children: "Bersihkan Profil Risiko"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-40 overflow-y-auto space-y-1.5",
									children: snapshot?.memberRiskProfiles?.length ? snapshot.memberRiskProfiles.slice(0, 20).map((prof) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] tabular-nums",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold text-[var(--md-on-surface)]",
												children: [
													prof.participantLabel,
													" ·",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "font-mono text-[#92400E] dark:text-[#FBBF24]",
														children: [
															prof.lastRiskLevel,
															" (akhir ",
															prof.lastRiskScore,
															" / max ",
															prof.maxRiskScore,
															")"
														]
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													"Total pelanggaran: ",
													prof.totalViolations,
													" · Terakhir: ",
													prof.lastReason || "-"
												]
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: formatIndonesianDateTime(prof.lastViolationAtMs)
										})]
									}, prof.key)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Belum ada profil risiko anggota tercatat."
									})
								})]
							})
						]
					})
				]
			}),
			subTab === "workflows" && /* @__PURE__ */ import_jsx_runtime.jsx(VisualWorkflowBuilderPanel, {
				snapshot,
				busy,
				onBusyChange: setBusy,
				onSnapshotUpdate: applyNewSnapshot,
				onFeedback: setFeedback,
				requestConfirm: (req) => setConfirmState(req)
			}),
			subTab === "audit" && /* @__PURE__ */ import_jsx_runtime.jsx(AuditRecoveryPanel, {
				snapshot,
				busy,
				onSnapshotUpdate: applyNewSnapshot,
				onFeedback: setFeedback,
				requestConfirm: (req) => setConfirmState(req)
			}),
			subTab === "multiaccount" && /* @__PURE__ */ import_jsx_runtime.jsx(MultiAccountManagerPanel, {
				busy,
				onBusyChange: setBusy,
				onFeedback: setFeedback,
				onSnapshotRefresh: loadSnapshot,
				requestConfirm: (req) => setConfirmState(req)
			}),
			subTab === "reliability" && /* @__PURE__ */ import_jsx_runtime.jsx(ReliabilityCapabilityPanel, { busy }),
			subTab === "smart" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "text-sm font-bold text-[var(--md-on-surface)]",
							children: "Kontrol Otomasi & Kehadiran (AutoReply Grup, AutoReact, AutoRead, AutoTyping, AutoRecording, AntiCall)"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs",
							children: [
								[
									"auto.reply_group",
									"AutoReply Per-Grup",
									draft.autoReplyGroupEnabled
								],
								[
									"auto.react",
									"AutoReact Emoji Per-Grup",
									draft.autoReactEnabled
								],
								[
									"auto.read",
									"AutoRead Chat Otomatis",
									draft.autoReadChatEnabled
								],
								[
									"auto.typing",
									"AutoTyping Saat Memproses",
									draft.autoTypingEnabled
								],
								[
									"auto.recording",
									"AutoRecording (#sa Audio)",
									draft.autoRecordingEnabled
								]
							].map(([featId, label, checked]) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)] font-medium",
									children: label
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: busy,
									onClick: () => void handleToggleFeature(featId, !checked),
									className: `rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${checked ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
									children: checked ? "ON" : "OFF"
								})]
							}, featId))
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: "Catatan jujur: AutoTyping & AutoRecording menggunakan timeout pengaman 4 detik agar indikator tidak macet. AutoRead tetap mematuhi pengaturan privasi Read Receipts WhatsApp Anda."
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid gap-4 lg:grid-cols-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
								className: "font-bold text-[var(--md-on-surface)]",
								children: "Aturan AutoReply Per-Grup (#autoreply)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: arName,
										onChange: (e) => setArName(e.target.value),
										placeholder: "Nama aturan (contoh: Info Jadwal)",
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-3 gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: arKeywords,
											onChange: (e) => setArKeywords(e.target.value),
											placeholder: "Kata kunci (pisah koma)",
											className: "col-span-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: arMatchMode,
											onChange: (e) => setArMatchMode(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "contains",
													children: "Contains"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "exact",
													children: "Exact"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "startsWith",
													children: "StartsWith"
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
										rows: 2,
										value: arReplyText,
										onChange: (e) => setArReplyText(e.target.value),
										placeholder: "Teks balasan otomatis di grup...",
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: ["Cooldown (dtk):", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 0,
												max: 86400,
												value: arCooldown,
												onChange: (e) => setArCooldown(Number(e.target.value) || 0),
												className: "ml-2 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy || !activeGroupJid || !arName.trim() || !arKeywords.trim() || !arReplyText.trim(),
											onClick: () => void (async () => {
												setBusy(true);
												try {
													const res = await controlApiClient.upsertGroupAutoReplyRule({
														groupJid: activeGroupJid,
														name: arName.trim(),
														keywords: splitCsvInput(arKeywords),
														matchMode: arMatchMode,
														replyText: arReplyText.trim(),
														cooldownSec: arCooldown
													});
													setArName("");
													setArKeywords("");
													setArReplyText("");
													applyNewSnapshot(res.snapshot, "Aturan AutoReply grup ditambahkan.");
												} catch (err) {
													setFeedback({
														tone: "err",
														text: err instanceof Error ? err.message : "Gagal menambah AutoReply."
													});
												} finally {
													setBusy(false);
												}
											})(),
											className: "inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											}), "Tambah Rule"]
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-48 overflow-y-auto space-y-2 pt-1",
								children: snapshot?.autoReplyRules.length ? snapshot.autoReplyRules.map((r) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												r.name,
												" · ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: r.keywords.join(", ")
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
											children: r.replyText
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setConfirmState({
											title: "Hapus Aturan AutoReply Grup?",
											description: `Aturan "${r.name}" akan dihapus permanen.`,
											confirmLabel: "Ya, Hapus",
											onRun: async () => {
												const res = await controlApiClient.deleteGroupAutoReplyRule(r.id);
												applyNewSnapshot(res.snapshot, "Aturan AutoReply dihapus.");
											}
										}),
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer",
										"aria-label": "Hapus aturan AutoReply",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, r.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: "Belum ada aturan AutoReply per-grup."
								})
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
								className: "font-bold text-[var(--md-on-surface)]",
								children: "Aturan AutoReact Emoji Per-Grup (#autoreact)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-3 gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: reactKeywords,
									onChange: (e) => setReactKeywords(e.target.value),
									placeholder: "Kata kunci (mantap, keren)",
									className: "col-span-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: reactEmoji,
									onChange: (e) => setReactEmoji(e.target.value),
									placeholder: "Emoji",
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-center text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: ["Cooldown (dtk):", /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 0,
										max: 86400,
										value: reactCooldown,
										onChange: (e) => setReactCooldown(Number(e.target.value) || 0),
										className: "ml-2 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy || !activeGroupJid || !reactKeywords.trim() || !reactEmoji.trim(),
									onClick: () => void (async () => {
										setBusy(true);
										try {
											const res = await controlApiClient.upsertGroupAutoReactRule({
												groupJid: activeGroupJid,
												keywords: splitCsvInput(reactKeywords),
												emoji: reactEmoji.trim(),
												cooldownSec: reactCooldown
											});
											setReactKeywords("");
											applyNewSnapshot(res.snapshot, "Aturan AutoReact grup ditambahkan.");
										} catch (err) {
											setFeedback({
												tone: "err",
												text: err instanceof Error ? err.message : "Gagal menambah AutoReact."
											});
										} finally {
											setBusy(false);
										}
									})(),
									className: "inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), "Tambah React"]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-48 overflow-y-auto space-y-2 pt-1",
								children: snapshot?.autoReactRules.length ? snapshot.autoReactRules.map((r) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												r.emoji,
												" · ",
												r.keywords.join(", ")
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												"Terpicu ",
												r.hitCount,
												"x"
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setConfirmState({
											title: "Hapus Aturan AutoReact?",
											description: `Aturan reaksi ${r.emoji} (${r.keywords.join(", ")}) akan dihapus.`,
											confirmLabel: "Ya, Hapus",
											onRun: async () => {
												const res = await controlApiClient.deleteGroupAutoReactRule(r.id);
												applyNewSnapshot(res.snapshot, "Aturan AutoReact dihapus.");
											}
										}),
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer",
										"aria-label": "Hapus aturan AutoReact",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, r.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: "Belum ada aturan AutoReact per-grup."
								})
							})
						]
					})]
				})]
			}),
			subTab === "analytics" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-4 lg:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
									className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ChartColumn, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), "Statistik Nyata Grup (#groupstats)"]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "100% dari event runtime"
								})]
							}), selectedGroupEntry ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Total Pesan Teramati"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-base font-bold text-[var(--md-on-surface)]",
											children: selectedGroupEntry.stats.messagesTotal
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Command Dijalankan"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-base font-bold text-[var(--md-on-surface)]",
											children: selectedGroupEntry.stats.commandsExecuted
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Moderasi / Warn"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-base font-bold text-[#92400E] dark:text-[#FBBF24]",
											children: [
												selectedGroupEntry.stats.moderationTriggers,
												" / ",
												selectedGroupEntry.stats.warningsIssued
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Anggota Masuk / Keluar"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-base font-bold text-[var(--md-primary)]",
											children: [
												"+",
												selectedGroupEntry.stats.joinsCount,
												" / -",
												selectedGroupEntry.stats.leavesCount
											]
										})]
									})
								]
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: "Pilih salah satu grup pada dropdown scope di atas untuk melihat statistik rinci grup tersebut."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Activity, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), "Ringkasan Aktivitas Grup (#groupactivity)"]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-44 overflow-y-auto space-y-1.5 text-xs",
								children: snapshot?.activityTimeline.length ? snapshot.activityTimeline.slice(0, 20).map((ev) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono text-[11px] text-[var(--md-primary)]",
											children: [
												"[",
												ev.type,
												"]"
											]
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [ev.actorLabel, ":"]
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[var(--md-on-surface-variant)]",
											children: ev.detail
										})
									]
								}, ev.id)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: "Belum ada kejadian aktivitas grup tercatat."
								})
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-4 lg:grid-cols-2 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
									className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Archive, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), "Local ChatBackup Grup (Terproteksi & Dengan Persetujuan)"]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Batasan jujur WhatsApp/Baileys: hanya mengekspor metadata grup, statistik, dan pesan yang sempat terekam saat bot aktif (bukan riwayat sebelum bot menyala). Tersimpan lokal saja."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: chatBackupFormat,
										onChange: (e) => setChatBackupFormat(e.target.value),
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "json",
											children: "Format JSON"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "txt",
											children: "Format TXT"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "password",
										value: chatBackupPassphrase,
										onChange: (e) => setChatBackupPassphrase(e.target.value),
										placeholder: "Password AES-256-GCM (opsional, min 8)",
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-start gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 text-[11px] text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: chatBackupConsent,
										onChange: (e) => setChatBackupConsent(e.target.checked),
										className: "mt-0.5 accent-[var(--md-primary)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Saya memahami ekspor ini hanya mencakup pesan yang terekam selama bot aktif dan akan menyimpannya secara lokal dengan tanggung jawab privasi anggota grup." })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy || !activeGroupJid || !chatBackupConsent,
									onClick: () => void (async () => {
										setBusy(true);
										setFeedback(null);
										try {
											const out = await controlApiClient.exportGroupLocalChatBackup({
												groupJid: activeGroupJid,
												groupSubject: selectedGroupEntry?.subject,
												consentConfirmed: chatBackupConsent,
												format: chatBackupFormat,
												passphrase: chatBackupPassphrase.trim() || void 0
											});
											const rawStr = typeof out.content === "string" ? out.content : JSON.stringify(out.content, null, 2);
											downloadBlobFile(out.fileName, out.mimeType, rawStr);
											setFeedback({
												tone: "ok",
												text: `Backup lokal "${out.fileName}" (${out.messageCount} pesan) berhasil diunduh.`
											});
										} catch (err) {
											setFeedback({
												tone: "err",
												text: err instanceof Error ? err.message : "Gagal mengekspor ChatBackup."
											});
										} finally {
											setBusy(false);
										}
									})(),
									className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), "Unduh Local ChatBackup"]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
									className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Shield, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), "Backup & Restore Konfigurasi Suite Grup"]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Ekspor atau pulihkan pengaturan global, per-akun, per-grup, serta aturan AutoReply & AutoReact (tanpa menyentuh kredensial/session auth WhatsApp)."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: () => void (async () => {
											setBusy(true);
											try {
												const bundle = await controlApiClient.exportGroupAutomationConfigBackup();
												downloadBlobFile(`cuyara-group-suite-config-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`, "application/json", JSON.stringify(bundle, null, 2));
												setFeedback({
													tone: "ok",
													text: "File konfigurasi Group Suite diunduh."
												});
											} catch (err) {
												setFeedback({
													tone: "err",
													text: err instanceof Error ? err.message : "Gagal ekspor konfigurasi."
												});
											} finally {
												setBusy(false);
											}
										})(),
										className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), "Ekspor Config JSON"]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx(Upload, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											}),
											"Restore Config JSON",
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "file",
												accept: "application/json,.json",
												className: "hidden",
												onChange: (e) => {
													const file = e.target.files?.[0];
													e.target.value = "";
													if (!file) return;
													file.text().then((raw) => {
														try {
															const parsed = JSON.parse(raw);
															setConfirmState({
																title: "Pulihkan Konfigurasi Group Suite?",
																description: `Konfigurasi dari "${file.name}" akan menggantikan aturan Group Suite saat ini.`,
																confirmLabel: "Ya, Pulihkan",
																onRun: async () => {
																	const res = await controlApiClient.importGroupAutomationConfigBackup(parsed);
																	applyNewSnapshot(res.snapshot, "Konfigurasi Group Suite dipulihkan.");
																}
															});
														} catch {
															setFeedback({
																tone: "err",
																text: "File JSON konfigurasi tidak valid."
															});
														}
													});
												}
											})
										]
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(Bot, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}),
									"Referensi Terpusat Seluruh ",
									CUYARA_FEATURE_REGISTRY.length,
									" Fitur Grup & Otomasi"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Menampilkan izin, kebutuhan Bot Admin, batasan jujur Baileys/WhatsApp, dan penyebab error umum."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "relative",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
										className: "pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: registrySearch,
										onChange: (e) => setRegistrySearch(e.target.value),
										placeholder: "Cari fitur atau #perintah...",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1.5 text-xs text-[var(--md-on-surface)]"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: registryCategory,
									onChange: (e) => setRegistryCategory(e.target.value),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: "ALL",
											children: [
												"Semua Batch (",
												CUYARA_FEATURE_REGISTRY.length,
												")"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "GROUP_MANAGEMENT",
											children: "Batch 1: Manajemen Grup"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "MODERATION",
											children: "Batch 2: Moderasi"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "SMART_AUTOMATION",
											children: "Batch 3: Otomasi Pintar"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ANALYTICS_UTILITY",
											children: "Batch 4: Analitik & Backup"
										})
									]
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid gap-2.5 md:grid-cols-2 max-h-96 overflow-y-auto pr-1 text-xs",
							children: filteredRegistry.map((f) => {
								const ov = draft.featureOverrides?.[f.id];
								const enabled = typeof ov?.enabled === "boolean" ? ov.enabled : f.defaultEnabled;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-start justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-semibold text-[var(--md-on-surface)]",
													children: lang === "id" ? f.nameId : f.nameEn
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "font-mono text-[11px] text-[var(--md-primary)]",
													children: [
														f.commands.map((c) => `#${c}`).join(" · "),
														" (",
														f.example,
														")"
													]
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy,
												onClick: () => void handleToggleFeature(f.id, !enabled),
												className: `shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
												children: enabled ? "ON" : "OFF"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? f.descriptionId : f.descriptionEn
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap gap-1.5 text-[11px]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `rounded border px-1.5 py-0.5 font-mono ${f.runtimeCapability === "SUPPORTED" ? "border-[var(--md-primary)]/40 text-[var(--md-primary)]" : f.runtimeCapability === "CONDITIONAL" ? "border-[#FBBF24]/40 text-[#92400E] dark:text-[#FBBF24]" : "border-[#FB7185]/40 text-[#9F1239] dark:text-[#FB7185]"}`,
													children: f.runtimeCapability
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 text-[var(--md-on-surface-variant)]",
													children: f.permissionLabelId
												}),
												f.requiresBotAdmin && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-[#FBBF24]/40 px-1.5 py-0.5 text-[#92400E] dark:text-[#FBBF24]",
													children: "Butuh Bot Admin"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(MessageSquare, {
												className: "mr-1 inline h-3 w-3 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), lang === "id" ? f.capabilityNoteId : f.capabilityNoteEn]
										})
									]
								}, f.id);
							})
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(confirmState),
				title: confirmState?.title ?? "",
				description: confirmState?.description ?? "",
				confirmLabel: confirmState?.confirmLabel ?? "Ya, Lanjutkan",
				busy,
				onCancel: () => setConfirmState(null),
				onConfirm: () => {
					if (!confirmState) return;
					(async () => {
						setBusy(true);
						try {
							await confirmState.onRun();
							setConfirmState(null);
						} catch (err) {
							setFeedback({
								tone: "err",
								text: err instanceof Error ? err.message : "Gagal menjalankan aksi."
							});
							setConfirmState(null);
						} finally {
							setBusy(false);
						}
					})();
				}
			})
		]
	});
};
// src/components/BotFeaturesView.tsx
var BotFeaturesView = ({ config, onUpdateConfig, onExecuteCommand, plugins = null, onUpsertAutoResponder, onDeleteAutoResponder, onUpsertScheduledTask, onDeleteScheduledTask, onOpenAiSettings }) => {
	const lang = config.language;
	const [activeGroup, setActiveGroup] = import_react.useState("all");
	const [customEmoji, setCustomEmoji] = import_react.useState("");
	const [commandInput, setCommandInput] = import_react.useState("#menu");
	const [commandResult, setCommandResult] = import_react.useState(null);
	const [targetMode, setTargetMode] = import_react.useState(config.forwardTargetMode ?? "OWNER");
	const [targetJidInput, setTargetJidInput] = import_react.useState(config.forwardTargetJid ?? "");
	const [forwardError, setForwardError] = import_react.useState(null);
	const [forwardSavedNote, setForwardSavedNote] = import_react.useState(null);
	const [ruleName, setRuleName] = import_react.useState("");
	const [rulePattern, setRulePattern] = import_react.useState("");
	const [ruleMatchMode, setRuleMatchMode] = import_react.useState("CONTAINS");
	const [ruleReplyText, setRuleReplyText] = import_react.useState("");
	const [taskTitle, setTaskTitle] = import_react.useState("");
	const [taskTargetJid, setTaskTargetJid] = import_react.useState("status@broadcast");
	const [taskMessagePayload, setTaskMessagePayload] = import_react.useState("");
	const [taskIntervalMinutes, setTaskIntervalMinutes] = import_react.useState(60);
	const [customPrefixInput, setCustomPrefixInput] = import_react.useState(config.customCommandPrefix ?? "");
	const [customPrefixNote, setCustomPrefixNote] = import_react.useState(null);
	const [privacySnapshot, setPrivacySnapshot] = import_react.useState(null);
	const [privacyBusy, setPrivacyBusy] = import_react.useState(false);
	const [privacyFeedback, setPrivacyFeedback] = import_react.useState(null);
	const [newsletterSnapshot, setNewsletterSnapshot] = import_react.useState(null);
	const [newsletterTargetInput, setNewsletterTargetInput] = import_react.useState("");
	const [newsletterBusy, setNewsletterBusy] = import_react.useState(false);
	const [newsletterFeedback, setNewsletterFeedback] = import_react.useState(null);
	const [pendingDelete, setPendingDelete] = import_react.useState(null);
	const [deleteBusy, setDeleteBusy] = import_react.useState(false);
	const [configDiag, setConfigDiag] = import_react.useState(null);
	const [configDiagBusy, setConfigDiagBusy] = import_react.useState(false);
	const loadConfigDiagnostics = async (signal) => {
		try {
			const diag = await controlApiClient.getBotConfigDiagnostics();
			if (!signal?.aborted) setConfigDiag(diag);
		} catch {}
	};
	const loadNewsletterSnapshot = async (signal) => {
		try {
			const snap = await controlApiClient.getNewsletterStatus(signal ? { signal } : void 0);
			if (!signal?.aborted) setNewsletterSnapshot(snap);
		} catch {}
	};
	const loadPrivacySnapshot = async (signal) => {
		try {
			const snap = await controlApiClient.getWhatsAppPrivacyStatus(signal ? { signal } : void 0);
			if (!signal?.aborted) setPrivacySnapshot(snap);
		} catch {}
	};
	import_react.useEffect(() => {
		setTargetMode(config.forwardTargetMode ?? "OWNER");
		setTargetJidInput(config.forwardTargetJid ?? "");
	}, [config.forwardTargetMode, config.forwardTargetJid]);
	import_react.useEffect(() => {
		setCustomPrefixInput(config.customCommandPrefix ?? "");
	}, [config.customCommandPrefix]);
	import_react.useEffect(() => {
		const controller = new AbortController();
		loadNewsletterSnapshot(controller.signal);
		loadPrivacySnapshot(controller.signal);
		loadConfigDiagnostics(controller.signal);
		return () => {
			const err = /* @__PURE__ */ new Error("BotFeaturesView unmounted");
			err.name = "AbortError";
			controller.abort(err);
		};
	}, [
		config.autoFollowChannel,
		config.nativeQuickReplyTestEnabled,
		config.nativeInteractiveEnabled
	]);
	const featureRows = [
		{
			key: "autoReadStatus",
			group: "status_media",
			configKey: "autoReadStatus",
			defaultVal: false,
			titleId: "Auto Read Status",
			titleEn: "Auto Read Status",
			descId: "Membaca/melihat status WhatsApp kontak secara otomatis segera setelah diposting.",
			descEn: "Automatically views contacts’ WhatsApp statuses as soon as they are posted.",
			icon: Eye
		},
		{
			key: "autoLikeStatus",
			group: "status_media",
			configKey: "autoLikeStatus",
			defaultVal: false,
			titleId: "Auto Like Status",
			titleEn: "Auto Like Status",
			descId: "Mengirim reaksi emoji otomatis ke status yang dilihat menggunakan daftar emoji aktif.",
			descEn: "Automatically sends an emoji reaction to viewed statuses from your emoji list.",
			icon: Heart
		},
		{
			key: "downloadMediaStatus",
			group: "status_media",
			configKey: "downloadMediaStatus",
			defaultVal: true,
			titleId: "Download Media Status",
			titleEn: "Download Media Status",
			descId: "Mengunduh media foto, video, dan audio dari status WhatsApp kontak ke penyimpanan lokal.",
			descEn: "Automatically downloads photo, video, and audio media from viewed statuses.",
			icon: Download
		},
		{
			key: "sensorNomor",
			group: "privacy",
			configKey: "sensorNomor",
			defaultVal: false,
			titleId: "Sensor Nomor",
			titleEn: "Number Masking (Sensor Nomor)",
			descId: "Menyensor bagian tengah nomor telepon di log aktivitas dan daftar kontak demi privasi.",
			descEn: "Masks middle digits of phone numbers in activity logs and contact listings.",
			icon: EyeOff
		},
		{
			key: "antiTelpon",
			group: "privacy",
			configKey: "antiTelpon",
			defaultVal: false,
			titleId: "Anti-Telpon",
			titleEn: "Anti-Call (Anti-Telpon)",
			descId: "Menolak panggilan suara/video WhatsApp yang masuk secara otomatis.",
			descEn: "Automatically rejects incoming WhatsApp voice and video calls.",
			icon: PhoneOff
		},
		{
			key: "autoKickStory",
			group: "group",
			configKey: "autoKickStory",
			defaultVal: false,
			titleId: "Auto Kick Story Grup",
			titleEn: "Auto Kick Group Story",
			descId: "Mengeluarkan anggota grup yang terdeteksi menandai/mention grup di story WhatsApp.",
			descEn: "Automatically kicks group members detected tagging a group in their WhatsApp story.",
			icon: UserX
		},
		{
			key: "viewOnce",
			group: "status_media",
			configKey: "viewOnce",
			defaultVal: true,
			titleId: "View Once Downloader",
			titleEn: "View Once Downloader",
			descId: "Mengekstrak dan meneruskan media pesan sekali lihat (foto, video, audio) ke tujuan aktif.",
			descEn: "Automatically extracts and forwards View Once photo, video, and audio messages.",
			icon: ScanEye
		},
		{
			key: "antiDeleteMessage",
			group: "privacy",
			configKey: "antiDeleteMessage",
			defaultVal: true,
			titleId: "Anti-Delete Pesan",
			titleEn: "Anti-Delete Message",
			descId: "Menangkap pesan teks/media yang ditarik/dihapus pengirim lalu meneruskannya ke tujuan aktif.",
			descEn: "Recovers revoked/deleted text and media messages and forwards them to the active target.",
			icon: MessageSquareOff
		},
		{
			key: "antiEditMessage",
			group: "privacy",
			configKey: "antiEditMessage",
			defaultVal: true,
			titleId: "Anti-Edit Pesan",
			titleEn: "Anti-Edit Message",
			descId: "Mendeteksi pesan yang diedit dan melaporkan isi sebelum & sesudah edit ke tujuan aktif.",
			descEn: "Detects edited messages and forwards original vs. edited diff reports to the active target.",
			icon: FilePenLine
		},
		{
			key: "autoFollowChannel",
			group: "status_media",
			configKey: "autoFollowChannel",
			defaultVal: true,
			titleId: "Auto Follow WhatsApp Channel",
			titleEn: "Auto Follow WhatsApp Channel",
			descId: "Otomatis mengikuti WhatsApp Channel resmi & daftar channel kustom saat bot terhubung.",
			descEn: "Automatically follows configured official & custom WhatsApp Channels when connected.",
			icon: Radio
		}
	];
	const handleAddEmoji = (emoji) => {
		const clean = emoji.trim();
		if (!clean) return;
		if (config.emojis.includes(clean)) return;
		onUpdateConfig({ emojis: [...config.emojis, clean] });
		setCustomEmoji("");
	};
	const handleRemoveEmoji = (emoji) => {
		onUpdateConfig({ emojis: config.emojis.filter((e) => e !== emoji) });
	};
	const handleLanguageSwitch = (nextLang) => {
		onUpdateConfig({ language: nextLang });
	};
	const handleRunCommand = async (cmd) => {
		const res = await onExecuteCommand(cmd);
		setCommandResult(res);
	};
	const handleSaveForwardTarget = async (e) => {
		e.preventDefault();
		setForwardError(null);
		setForwardSavedNote(null);
		const cleanedJid = targetJidInput.trim();
		if (targetMode === "OWNER") {
			try {
				await onUpdateConfig({
					forwardTargetMode: "OWNER",
					forwardTargetJid: ""
				});
				setForwardSavedNote(lang === "id" ? "Tujuan diatur ke Chat Pribadi Owner." : "Target set to Owner Self.");
			} catch (err) {
				setForwardError(err instanceof Error ? err.message : "Gagal menyimpan tujuan penerusan.");
			}
			return;
		}
		if (!cleanedJid) {
			setForwardError(lang === "id" ? "Masukkan nomor WhatsApp atau JID grup (@g.us)." : "Enter a WhatsApp number or group JID (@g.us).");
			return;
		}
		let resolvedJid = "";
		if (targetMode === "GROUP") {
			const parsedGroup = parseGroupIdentity(cleanedJid) || parseGroupIdentity(`group:${cleanedJid.replace(/[^0-9-]/g, "")}`);
			resolvedJid = toBaileysGroupJid(parsedGroup) ?? "";
			if (!resolvedJid) {
				setForwardError("ID grup tidak valid. Pilih dari #tujuan listgrup atau masukkan ID grup / JID @g.us yang valid.");
				return;
			}
		} else {
			resolvedJid = cleanedJid.replace(/[^0-9]/g, "");
			if (resolvedJid.length < 8 || resolvedJid.length > 15) {
				setForwardError("Nomor WhatsApp tidak valid. Gunakan digit internasional, contoh: 6281234567890");
				return;
			}
		}
		try {
			await onUpdateConfig({
				forwardTargetMode: targetMode,
				forwardTargetJid: resolvedJid
			});
			setForwardSavedNote(lang === "id" ? "Tujuan penerusan (#tujuan) berhasil disimpan." : "Forwarding target saved.");
		} catch (err) {
			setForwardError(err instanceof Error ? err.message : "Gagal menyimpan tujuan penerusan.");
		}
	};
	const handleCreateAutoResponder = async (e) => {
		e.preventDefault();
		if (!onUpsertAutoResponder || !rulePattern.trim() || !ruleReplyText.trim()) return;
		await onUpsertAutoResponder({
			name: ruleName.trim() || `Balas "${rulePattern.trim()}"`,
			matchMode: ruleMatchMode,
			pattern: rulePattern.trim(),
			caseSensitive: false,
			replyText: ruleReplyText.trim(),
			cooldownSeconds: 15,
			ignoreGroups: true,
			enabled: true
		});
		setRuleName("");
		setRulePattern("");
		setRuleReplyText("");
	};
	const handleCreateScheduledTask = async (e) => {
		e.preventDefault();
		if (!onUpsertScheduledTask || !taskMessagePayload.trim()) return;
		await onUpsertScheduledTask({
			title: taskTitle.trim() || "Pesan Terjadwal",
			targetJid: taskTargetJid.trim() || "status@broadcast",
			messagePayload: taskMessagePayload.trim(),
			intervalMinutes: Math.max(1, Number(taskIntervalMinutes) || 60),
			quietHoursEnabled: true,
			quietStart: "23:00",
			quietEnd: "06:00",
			enabled: true
		});
		setTaskTitle("");
		setTaskMessagePayload("");
	};
	const handleRunNewsletterNow = async () => {
		setNewsletterBusy(true);
		setNewsletterFeedback(null);
		try {
			const snap = await controlApiClient.runNewsletterAutoFollow();
			setNewsletterSnapshot(snap);
			setNewsletterFeedback(lang === "id" ? `Verifikasi selesai (${snap.summary.completed}/${snap.summary.total} diikuti).` : `Verification done (${snap.summary.completed}/${snap.summary.total} followed).`);
		} catch (err) {
			setNewsletterFeedback(err instanceof Error ? err.message : "Gagal menjalankan Auto Follow Channel.");
		} finally {
			setNewsletterBusy(false);
		}
	};
	const handleAddNewsletterTarget = async (e) => {
		e.preventDefault();
		if (!newsletterTargetInput.trim()) return;
		setNewsletterBusy(true);
		setNewsletterFeedback(null);
		try {
			const snap = await controlApiClient.addNewsletterChannel(newsletterTargetInput.trim());
			setNewsletterSnapshot(snap);
			setNewsletterTargetInput("");
			setNewsletterFeedback(lang === "id" ? "Target channel ditambahkan." : "Channel target added.");
		} catch (err) {
			setNewsletterFeedback(err instanceof Error ? err.message : "Format channel tidak valid.");
		} finally {
			setNewsletterBusy(false);
		}
	};
	const handleRemoveNewsletterTarget = async (id) => {
		setNewsletterBusy(true);
		setNewsletterFeedback(null);
		try {
			const snap = await controlApiClient.removeNewsletterChannel(id);
			setNewsletterSnapshot(snap);
		} catch (err) {
			setNewsletterFeedback(err instanceof Error ? err.message : "Gagal menghapus target channel.");
		} finally {
			setNewsletterBusy(false);
		}
	};
	const visibleFeatureRows = activeGroup === "status_media" || activeGroup === "privacy" || activeGroup === "group" ? featureRows.filter((f) => f.group === activeGroup) : featureRows;
	const showCoreGrid = activeGroup === "all" || activeGroup === "status_media" || activeGroup === "privacy" || activeGroup === "group";
	const showPrivacyPanel = activeGroup === "all" || activeGroup === "privacy";
	const showAiPanel = activeGroup === "all" || activeGroup === "ai";
	const showAutomation = activeGroup === "all" || activeGroup === "automation";
	const showOpsPanel = activeGroup === "all" || activeGroup === "ops";
	const showCommands = activeGroup === "all" || activeGroup === "commands";
	const effectivePrivacy = privacySnapshot?.settings ?? config.privacySettings ?? {
		markOnlineOnConnect: false,
		lastSeenPrivacy: "contacts",
		onlinePrivacy: "match_last_seen",
		readReceiptsPrivacy: "none",
		profilePicturePrivacy: "all",
		statusPrivacy: "contacts"
	};
	const handleUpdatePrivacy = async (patch) => {
		const nextSettings = {
			...effectivePrivacy,
			...patch
		};
		setPrivacyBusy(true);
		setPrivacyFeedback(null);
		try {
			const snap = await controlApiClient.updateWhatsAppPrivacySettings(patch);
			setPrivacySnapshot(snap);
			await onUpdateConfig({ privacySettings: snap.settings });
			setPrivacyFeedback(snap.connected ? snap.lastSyncError ? lang === "id" ? `Tersimpan lokal; sebagian sinkronisasi WA gagal: ${snap.lastSyncError}` : `Saved locally; partial WA sync failure: ${snap.lastSyncError}` : lang === "id" ? "Pengaturan privasi disimpan & disinkronkan ke WhatsApp." : "Privacy settings saved & synced to WhatsApp." : lang === "id" ? "Tersimpan lokal (pending sync saat WhatsApp terhubung)." : "Saved locally (pending sync when WhatsApp connects).");
		} catch {
			await onUpdateConfig({ privacySettings: nextSettings });
			setPrivacyFeedback(lang === "id" ? "Disimpan di konfigurasi lokal (preview/offline)." : "Saved to local configuration (preview/offline).");
		} finally {
			setPrivacyBusy(false);
		}
	};
	const handleSyncPrivacy = async () => {
		setPrivacyBusy(true);
		setPrivacyFeedback(null);
		try {
			const snap = await controlApiClient.syncWhatsAppPrivacy();
			setPrivacySnapshot(snap);
			await onUpdateConfig({ privacySettings: snap.settings });
			setPrivacyFeedback(snap.connected ? lang === "id" ? "Status privasi berhasil disinkronkan dari server WhatsApp." : "Privacy settings synced from WhatsApp servers." : lang === "id" ? "WhatsApp belum terhubung; menampilkan konfigurasi lokal." : "WhatsApp not connected; showing local configuration.");
		} catch (err) {
			setPrivacyFeedback(err instanceof Error ? err.message : lang === "id" ? "Sinkronisasi privasi gagal." : "Failed to sync WhatsApp privacy.");
		} finally {
			setPrivacyBusy(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5 sm:space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 sm:p-3",
				children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex flex-wrap gap-1.5",
					children: [
						{
							id: "all",
							labelId: "Semua",
							labelEn: "All"
						},
						{
							id: "ai",
							labelId: "Smart AI (Gemini)",
							labelEn: "Smart AI (Gemini)"
						},
						{
							id: "status_media",
							labelId: "Status & Media",
							labelEn: "Status & Media"
						},
						{
							id: "privacy",
							labelId: "Privasi & Keamanan",
							labelEn: "Privacy & Safety"
						},
						{
							id: "group",
							labelId: "Grup & Moderasi",
							labelEn: "Groups"
						},
						{
							id: "automation",
							labelId: "Otomasi & Jadwal",
							labelEn: "Automation"
						},
						{
							id: "ops",
							labelId: "Kas, Reminder & HP",
							labelEn: "Cash & Health"
						},
						{
							id: "commands",
							labelId: "Perintah (#)",
							labelEn: "Commands"
						}
					].map((tab) => {
						const isActive = activeGroup === tab.id;
						return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setActiveGroup(tab.id),
							className: `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${isActive ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] border border-black/[0.08] dark:border-white/[0.08] hover:text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"}`,
							children: lang === "id" ? tab.labelId : tab.labelEn
						}, tab.id);
					})
				})
			}),
			showAiPanel && /* @__PURE__ */ import_jsx_runtime.jsx(GeminiSmartAutoReplyPanel, {
				lang,
				onOpenAiSettings
			}),
			showCoreGrid && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 lg:col-span-7 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Pengaturan Fitur CUYARA Core" : "CUYARA Core Feature Controls"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Seluruh flag konfigurasi config.json dikirim ke runtime melalui updateBotConfig()." : "All config.json flags dispatched to the bot runtime via updateBotConfig()."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(Languages, {
										className: "ml-1.5 h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleLanguageSwitch("id"),
										className: `rounded-md px-2.5 py-1 font-semibold ${lang === "id" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: "Indonesia (id)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleLanguageSwitch("en"),
										className: `rounded-md px-2.5 py-1 font-semibold ${lang === "en" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: "English (en)"
									})
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 space-y-0.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm font-semibold text-[var(--md-on-surface)]",
										children: lang === "id" ? "Mode Akses Perintah Bot" : "Bot Command Access Mode"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${(config.accessMode ?? "SELF") === "SELF" ? "border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
										children: config.accessMode ?? "SELF"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "SELF = hanya akun bot terhubung & device ter-pair. PUBLIC = semua chat dapat menjalankan command non-owner. Bisa diubah via #self / #public." : "SELF = paired bot account & linked devices only. PUBLIC = anyone can invoke public commands. Also toggleable via #self / #public."
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-xs shrink-0",
								children: ["SELF", "PUBLIC"].map((mode) => {
									const active = (config.accessMode ?? "SELF") === mode;
									return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void onUpdateConfig({ accessMode: mode }),
										className: `rounded-md px-3 py-1.5 font-mono font-semibold transition-colors ${active ? mode === "SELF" ? "bg-[#FBBF24] text-[var(--md-surface-dim)]" : "bg-[var(--md-primary-container)] text-[var(--md-surface-dim)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: mode
									}, mode);
								})
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
							children: visibleFeatureRows.map((item) => {
								const Icon = item.icon;
								const enabled = Boolean(config[item.key] ?? item.defaultVal);
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-4 py-3.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-start gap-3 min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-primary)]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
												className: "h-4 w-4",
												"aria-hidden": "true"
											})
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-sm font-semibold text-[var(--md-on-surface)]",
													children: lang === "id" ? item.titleId : item.titleEn
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: item.configKey
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 text-xs text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? item.descId : item.descEn
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										role: "switch",
										"aria-checked": enabled,
										"aria-label": lang === "id" ? item.titleId : item.titleEn,
										onClick: () => void onUpdateConfig({ [item.key]: !enabled }),
										className: `inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
											active: enabled,
											tone: enabled ? "success" : "muted"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: enabled ? "ON" : "OFF" })]
									})]
								}, item.key);
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 flex-1 space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: lang === "id" ? "Eksperimen Native Quick Reply (#testbutton)" : "Native Quick Reply Experiment (#testbutton)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]",
												children: "OPT-IN"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "Default nonaktif (false). Mengaktifkan uji coba terisolasi #testbutton khusus private chat memakai komponen native_flow terpadu yang sama dengan #menu dan #fitur." : "Off by default (false). Enables isolated private-chat #testbutton testing using the same unified native_flow engine as #menu and #fitur."
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										role: "switch",
										"aria-checked": config.nativeQuickReplyTestEnabled === true,
										"aria-label": lang === "id" ? "Aktifkan eksperimen Native Quick Reply (#testbutton)" : "Toggle Native Quick Reply experiment (#testbutton)",
										disabled: configDiagBusy,
										onClick: () => {
											const next = !(config.nativeQuickReplyTestEnabled === true);
											setConfigDiagBusy(true);
											Promise.resolve(onUpdateConfig({ nativeQuickReplyTestEnabled: next })).then(() => loadConfigDiagnostics()).finally(() => setConfigDiagBusy(false));
										},
										className: `inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${config.nativeQuickReplyTestEnabled === true ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
											active: config.nativeQuickReplyTestEnabled === true,
											tone: config.nativeQuickReplyTestEnabled === true ? "success" : "muted"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: config.nativeQuickReplyTestEnabled === true ? "ON" : "OFF" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-black/[0.07] dark:border-white/[0.064] pt-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: lang === "id" ? "Mode Native Polls (#menu & #fitur)" : "Native Polls Mode (#menu & #fitur)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary)]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--md-primary)]",
												children: "TAP-TO-SELECT"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "Default nonaktif (menu teks bernomor tetap default & fallback). Saat aktif, #menu dan #fitur dikirim sebagai WhatsApp Native Poll (1 pilihan per pengguna)." : "Off by default (numbered text menu remains default & fallback). When enabled, #menu and #fitur are sent as a single-select WhatsApp Native Poll."
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										role: "switch",
										"aria-checked": config.nativePollMenuEnabled === true,
										"aria-label": lang === "id" ? "Aktifkan Mode Native Polls (#menu & #fitur)" : "Toggle Native Polls Mode (#menu & #fitur)",
										disabled: configDiagBusy,
										onClick: () => {
											const next = !(config.nativePollMenuEnabled === true);
											setConfigDiagBusy(true);
											Promise.resolve(onUpdateConfig({ nativePollMenuEnabled: next })).then(() => loadConfigDiagnostics()).finally(() => setConfigDiagBusy(false));
										},
										className: `inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${config.nativePollMenuEnabled === true ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
											active: config.nativePollMenuEnabled === true,
											tone: config.nativePollMenuEnabled === true ? "success" : "muted"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: config.nativePollMenuEnabled === true ? "ON" : "OFF" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/[0.07] dark:border-white/[0.064] pt-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"nativeQuickReplyTestEnabled:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
												className: configDiag?.nativeQuickReplyTestEnabled ?? config.nativeQuickReplyTestEnabled === true ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface)]",
												children: String(configDiag?.nativeQuickReplyTestEnabled ?? config.nativeQuickReplyTestEnabled === true)
											})
										] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"nativeInteractiveEnabled:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
												className: "text-[var(--md-on-surface)]",
												children: String(configDiag?.nativeInteractiveEnabled ?? config.nativeInteractiveEnabled === true)
											})
										] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"source:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
												className: "text-[var(--md-primary)]",
												children: configDiag ? `${configDiag.configSource} (${configDiag.configFileLabel})` : "config.json"
											})
										] })
									]
								})
							]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-5 space-y-6",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? "Tujuan Penerusan (#tujuan)" : "Forwarding Target (#tujuan)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Mengatur tujuan untuk Story, View Once, Anti-Delete, Anti-Edit & Prioritas." : "Routes Story, View Once, Anti-Delete, Anti-Edit & Priority forwards."
								})] }), /* @__PURE__ */ import_jsx_runtime.jsx(Forward, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleSaveForwardTarget(e),
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "grid grid-cols-3 gap-2 text-xs",
										children: [
											{
												mode: "OWNER",
												labelId: "Chat Pribadi",
												labelEn: "Owner Self"
											},
											{
												mode: "NUMBER",
												labelId: "Nomor WA",
												labelEn: "Phone Number"
											},
											{
												mode: "GROUP",
												labelId: "Grup WA",
												labelEn: "WA Group"
											}
										].map((item) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setForwardError(null);
												setForwardSavedNote(null);
												setTargetMode(item.mode);
												if (item.mode === "OWNER") {
													setTargetJidInput("");
													onUpdateConfig({
														forwardTargetMode: "OWNER",
														forwardTargetJid: ""
													}).catch((err) => {
														setForwardError(err instanceof Error ? err.message : "Gagal mengatur tujuan OWNER.");
													});
												}
											},
											className: `rounded-lg border px-2.5 py-2 font-semibold transition-colors ${targetMode === item.mode ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-on-surface)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: lang === "id" ? item.labelId : item.labelEn
										}, item.mode))
									}),
									targetMode !== "OWNER" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col gap-2 sm:flex-row",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: targetJidInput,
											onChange: (e) => setTargetJidInput(e.target.value),
											placeholder: targetMode === "GROUP" ? "120363xxxxxx@g.us" : "6281234567890",
											"aria-label": "Forward target number or group JID",
											className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											className: "inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
											children: lang === "id" ? "Simpan" : "Save"
										})]
									}),
									(forwardError || forwardSavedNote) && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: `text-[11px] font-medium ${forwardError ? "text-[#9F1239] dark:text-[#FB7185]" : "text-[var(--md-primary)]"}`,
										children: forwardError || forwardSavedNote
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono break-all",
											children: [
												lang === "id" ? "Aktif:" : "Active:",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
													className: "text-[var(--md-primary)]",
													children: [config.forwardTargetMode ?? "OWNER", config.forwardTargetMode && config.forwardTargetMode !== "OWNER" && config.forwardTargetJid ? ` (${config.forwardTargetJid})` : ""]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setCommandInput("#tujuan listgrup");
												handleRunCommand("#tujuan listgrup");
											},
											className: "font-mono text-[var(--md-primary)] hover:underline",
											children: "#tujuan listgrup"
										})]
									})
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
										children: lang === "id" ? "Pengaturan Emoji Auto-Like" : "Auto-Like Emoji Settings"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: lang === "id" ? "Array emojis[] di config.json yang dipakai acak/berurutan saat Auto Like Status aktif." : "Array emojis[] in config.json used when Auto Like Status reacts to stories."
									})] }), /* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: lang === "id" ? `Emoji Aktif (${config.emojis.length})` : `Active Emojis (${config.emojis.length})`
									}), config.emojis.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-4 text-center text-xs text-[#92400E] dark:text-[#FBBF24]",
										children: lang === "id" ? "Daftar emoji kosong. Tambahkan minimal 1 emoji agar Auto Like Status bekerja." : "Emoji list is empty. Add at least 1 emoji for Auto Like Status."
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap gap-2",
										children: config.emojis.map((emoji) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-sm",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: emoji }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => handleRemoveEmoji(emoji),
												"aria-label": `Remove emoji ${emoji}`,
												className: "rounded p-0.5 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
													className: "h-3 w-3",
													"aria-hidden": "true"
												})
											})]
										}, emoji))
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: lang === "id" ? "Tambah Cepat dari Preset" : "Quick-Add Presets"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap gap-1.5",
										children: DEFAULT_EMOJI_PRESETS.map((preset) => {
											const already = config.emojis.includes(preset);
											return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: already,
												onClick: () => handleAddEmoji(preset),
												className: "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-base hover:border-[var(--md-primary)] disabled:opacity-35",
												children: preset
											}, preset);
										})
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => {
										e.preventDefault();
										handleAddEmoji(customEmoji);
									},
									className: "flex gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: customEmoji,
										onChange: (e) => setCustomEmoji(e.target.value),
										placeholder: lang === "id" ? "Emoji kustom (mis. 🥳)" : "Custom emoji (e.g. 🥳)",
										"aria-label": "Custom emoji",
										className: "flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "border-t border-black/[0.08] dark:border-white/[0.08] pt-4 space-y-4",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
													children: lang === "id" ? "Mode Pemicu Perintah (Phase 9)" : "Command Trigger Mode (Phase 9)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "grid grid-cols-2 gap-2 text-xs",
													children: [{
														mode: "PREFIX_OPTIONAL",
														labelId: "Tanpa / Dengan Prefix",
														labelEn: "Prefix Optional (Default)"
													}, {
														mode: "PREFIX_REQUIRED",
														labelId: "Wajib Pakai Prefix",
														labelEn: "Prefix Required"
													}].map((item) => {
														const active = (config.commandTriggerMode ?? "PREFIX_OPTIONAL") === item.mode;
														return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: () => void onUpdateConfig({ commandTriggerMode: item.mode }),
															className: `rounded-lg border px-2.5 py-2 font-semibold transition-colors ${active ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-on-surface)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
															children: lang === "id" ? item.labelId : item.labelEn
														}, item.mode);
													})
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-on-surface-variant)]",
													children: lang === "id" ? "Saat Prefix Opsional aktif, \"menu\", \"Menu\", \"help\", \"bantuan\", \"stiker\", \"jadwal\" di awal pesan dikenali tanpa memicu obrolan biasa." : "With Prefix Optional, leading tokens like \"menu\", \"help\", \"bantuan\", \"sticker\", \"schedule\" trigger without false-triggering chat sentences."
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-semibold text-[var(--md-on-surface)]",
													children: lang === "id" ? "Case-Insensitive Command" : "Case-Insensitive Command"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-on-surface-variant)]",
													children: lang === "id" ? "Aktif = Menu, MENU, MeNu, #MENU tetap berjalan." : "Enabled = Menu, MENU, MeNu, #MENU all match cleanly."
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												role: "switch",
												"aria-checked": config.commandCaseInsensitive !== false,
												onClick: () => void onUpdateConfig({ commandCaseInsensitive: !(config.commandCaseInsensitive !== false) }),
												className: `inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${config.commandCaseInsensitive !== false ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
												children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: config.commandCaseInsensitive !== false ? "ON" : "OFF" })
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Prefix Command Bot Aktif" : "Active Bot Command Prefixes"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "flex flex-wrap gap-2",
												children: [
													".",
													"#",
													"!",
													"/"
												].map((prefix) => {
													const activePrefixes = config.commandPrefixes ?? [
														".",
														"#",
														"!",
														"/"
													];
													const enabled = activePrefixes.includes(prefix);
													return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => {
															const next = enabled ? activePrefixes.filter((p) => p !== prefix) : [...activePrefixes, prefix];
															if (next.length > 0 || (config.customCommandPrefix ?? "").trim()) onUpdateConfig({ commandPrefixes: next });
														},
														className: `inline-flex h-9 min-w-[44px] items-center justify-center rounded-lg border font-mono text-xs font-bold ${enabled ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
														children: prefix
													}, prefix);
												})
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-1.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													htmlFor: "custom-prefix-input",
													className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
													children: lang === "id" ? "Custom Prefix Tambahan (Opsional)" : "Additional Custom Prefix (Optional)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														id: "custom-prefix-input",
														type: "text",
														maxLength: 8,
														value: customPrefixInput,
														onChange: (e) => setCustomPrefixInput(e.target.value),
														placeholder: lang === "id" ? "Mis. @ atau bot!" : "e.g. @ or bot!",
														className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => {
															const clean = customPrefixInput.replace(/\s+/g, "").slice(0, 8);
															onUpdateConfig({ customCommandPrefix: clean }).then(() => {
																setCustomPrefixNote(clean ? lang === "id" ? `Custom prefix "${clean}" disimpan.` : `Custom prefix "${clean}" saved.` : lang === "id" ? "Custom prefix dikosongkan." : "Custom prefix cleared.");
															});
														},
														className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
														children: lang === "id" ? "Simpan" : "Save"
													})]
												}),
												customPrefixNote && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-primary)]",
													children: customPrefixNote
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												htmlFor: "download-folder-input",
												className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Subfolder Penyimpanan Media" : "Media Download Subfolder"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												id: "download-folder-input",
												type: "text",
												value: config.downloadFolder ?? "status_media",
												onChange: (e) => void onUpdateConfig({ downloadFolder: e.target.value }),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})]
										})
									]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
										className: "font-display text-base font-semibold text-[var(--md-on-surface)] flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Radio, {
											className: "h-4 w-4 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Status Auto Follow Channel" : "Channel Auto-Follow Status" })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: newsletterSnapshot ? `${newsletterSnapshot.summary.completed}/${newsletterSnapshot.summary.total} COMPLETED · ${newsletterSnapshot.summary.failed} FAILED · ${newsletterSnapshot.summary.pending} PENDING` : lang === "id" ? "Memuat status channel..." : "Loading channel status..."
									})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: newsletterBusy,
										onClick: () => void handleRunNewsletterNow(),
										className: "inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
											className: `h-3.5 w-3.5 ${newsletterBusy ? "animate-spin" : ""}`,
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Follow Sekarang" : "Run Now" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleAddNewsletterTarget(e),
									className: "flex gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: newsletterTargetInput,
										onChange: (e) => setNewsletterTargetInput(e.target.value),
										placeholder: "https://whatsapp.com/channel/... atau ID channel",
										"aria-label": "WhatsApp Channel invite URL or JID",
										className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: newsletterBusy || !newsletterTargetInput.trim(),
										className: "inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
									})]
								}),
								newsletterFeedback && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: newsletterFeedback
								}),
								newsletterSnapshot && newsletterSnapshot.channels.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
									className: "max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
									children: newsletterSnapshot.channels.map((ch) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
										className: "flex items-start justify-between gap-2 px-3 py-2 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0 space-y-0.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] font-semibold text-[var(--md-on-surface)] truncate",
												children: [ch.name ? `${ch.name} · ` : "", ch.jid || ch.inviteUrl || ch.id]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-[11px] text-[var(--md-on-surface-variant)] truncate",
												children: [
													ch.role ? `Role: ${ch.role}` : ch.isPermanent ? "Channel Permanen" : "Channel Kustom",
													ch.lastCheckedAtMs ? ` · ${formatIndonesianDateTime(ch.lastCheckedAtMs)}` : "",
													ch.error ? ` · Error: ${ch.error}` : ""
												]
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5 shrink-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${ch.status === "COMPLETED" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : ch.status === "FAILED" ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
												children: ch.status
											}), !ch.isPermanent && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setPendingDelete({
													kind: "newsletter",
													id: ch.id,
													label: ch.name || ch.inviteUrl || ch.jid || ch.id
												}),
												"aria-label": `Remove channel ${ch.id}`,
												className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
													className: "h-3.5 w-3.5",
													"aria-hidden": "true"
												})
											})]
										})]
									}, ch.id))
								})
							]
						})
					]
				})]
			}),
			showPrivacyPanel && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
								className: "mt-0.5 h-4 w-4 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Kompatibilitas Privasi WhatsApp (Phase 11)" : "WhatsApp Privacy Compatibility (Phase 11)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Kontrol resmi Baileys/WhatsApp untuk presence online, last seen, centang biru (read receipts), foto profil, dan status." : "Native Baileys/WhatsApp privacy controls for online presence, last seen, read receipts (blue ticks), profile photo, and status."
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [privacySnapshot && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${privacySnapshot.pendingSyncToServer ? "border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]" : privacySnapshot.connected ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
								children: privacySnapshot.pendingSyncToServer ? "PENDING SYNC" : privacySnapshot.connected ? "SYNCED TO WA" : "LOCAL CONFIG"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: privacyBusy,
								onClick: () => void handleSyncPrivacy(),
								className: "inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
									className: `h-3.5 w-3.5 ${privacyBusy ? "animate-spin" : ""}`,
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Sinkronkan dari WA" : "Sync from WA" })]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-4 md:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? "Tampil Online Saat Terhubung" : "Mark Online On Connect"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "OFF (disarankan) = socket menjaga presence \"unavailable\" dan tidak memunculkan status Online terus-menerus." : "OFF (recommended) = keeps socket presence unavailable so bot does not advertise Online constantly."
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								role: "switch",
								disabled: privacyBusy,
								"aria-checked": effectivePrivacy.markOnlineOnConnect,
								onClick: () => void handleUpdatePrivacy({ markOnlineOnConnect: !effectivePrivacy.markOnlineOnConnect }),
								className: `inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${effectivePrivacy.markOnlineOnConnect ? "border-[#FBBF24]/45 bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"}`,
								children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: effectivePrivacy.markOnlineOnConnect ? "ONLINE" : "OFF (STEALTH)" })
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? "Centang Biru (Read Receipts)" : "Blue Ticks (Read Receipts)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Matikan (\"none\") untuk menonaktifkan laporan dibaca (centang biru)." : "Set to \"none\" to disable blue read receipts via WhatsApp privacy settings."
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								role: "switch",
								disabled: privacyBusy,
								"aria-checked": effectivePrivacy.readReceiptsPrivacy === "all",
								onClick: () => void handleUpdatePrivacy({ readReceiptsPrivacy: effectivePrivacy.readReceiptsPrivacy === "all" ? "none" : "all" }),
								className: `inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${effectivePrivacy.readReceiptsPrivacy === "none" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]"}`,
								children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: effectivePrivacy.readReceiptsPrivacy === "none" ? "NONE (GREY)" : "ALL (BLUE)" })
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block font-medium text-[var(--md-on-surface-variant)]",
									children: "Last Seen Privacy"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									disabled: privacyBusy,
									value: effectivePrivacy.lastSeenPrivacy,
									onChange: (e) => void handleUpdatePrivacy({ lastSeenPrivacy: e.target.value }),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "none",
											children: "none (Tidak Ada)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contacts",
											children: "contacts (Kontak)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contact_blacklist",
											children: "contact_blacklist"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "all",
											children: "all (Semua)"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block font-medium text-[var(--md-on-surface-variant)]",
									children: "Online Visibility"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									disabled: privacyBusy,
									value: effectivePrivacy.onlinePrivacy,
									onChange: (e) => void handleUpdatePrivacy({ onlinePrivacy: e.target.value }),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "match_last_seen",
										children: "match_last_seen"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "all",
										children: "all (Semua)"
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block font-medium text-[var(--md-on-surface-variant)]",
									children: "Profile Photo Privacy"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									disabled: privacyBusy,
									value: effectivePrivacy.profilePicturePrivacy,
									onChange: (e) => void handleUpdatePrivacy({ profilePicturePrivacy: e.target.value }),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "all",
											children: "all (Semua)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contacts",
											children: "contacts (Kontak)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contact_blacklist",
											children: "contact_blacklist"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "none",
											children: "none (Tidak Ada)"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block font-medium text-[var(--md-on-surface-variant)]",
									children: "Status / Story Privacy"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									disabled: privacyBusy,
									value: effectivePrivacy.statusPrivacy,
									onChange: (e) => void handleUpdatePrivacy({ statusPrivacy: e.target.value }),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contacts",
											children: "contacts (Kontak)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "contact_blacklist",
											children: "contact_blacklist"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "all",
											children: "all (Semua)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "none",
											children: "none (Tidak Ada)"
										})
									]
								})]
							})
						]
					}),
					privacyFeedback && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
						children: privacyFeedback
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2.5 rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[var(--md-on-surface)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
							className: "mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
								children: lang === "id" ? "Batasan Protokol WhatsApp (Delivery Receipt / Centang Dua Abu-Abu)" : "WhatsApp Protocol Boundary (Delivery Receipts / Double Grey Tick)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
								children: privacySnapshot?.deliveryReceiptLimitationNote ?? "Centang biru (Read Receipts) dapat dimatikan via privasi resmi WhatsApp, namun Delivery Receipt (centang dua abu-abu) tetap dikirim protokol WhatsApp saat socket aktif menerima pesan dan tidak dapat dipaksa menjadi centang satu tanpa memutus koneksi."
							})]
						})]
					})
				]
			}),
			activeGroup === "group" && /* @__PURE__ */ import_jsx_runtime.jsx(GroupManagementCenterPanel, { lang }),
			activeGroup === "all" && /* @__PURE__ */ import_jsx_runtime.jsx(GroupManagementCenterPanel, {
				lang,
				compactSummaryOnly: true,
				onOpenFullTab: () => setActiveGroup("group")
			}),
			showOpsPanel && /* @__PURE__ */ import_jsx_runtime.jsx(OpsToolkitPanel, { lang }),
			showAutomation && plugins && onUpsertAutoResponder && onDeleteAutoResponder && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 gap-6 lg:grid-cols-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bot, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? `Auto-Responder Backend (${plugins.autoResponders.length})` : `Backend Auto-Responders (${plugins.autoResponders.length})`
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Mendukung variabel {pengirim}, {jam}, {hari}, {tanggal} & perintah #responder." : "Supports {pengirim}, {jam}, {hari}, {tanggal} variables & #responder command."
								})] })]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleCreateAutoResponder(e),
							className: "space-y-2.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-2 sm:grid-cols-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: ruleName,
										onChange: (e) => setRuleName(e.target.value),
										placeholder: lang === "id" ? "Nama rule (opsional)" : "Rule name",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: ruleMatchMode,
										onChange: (e) => setRuleMatchMode(e.target.value),
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "CONTAINS",
												children: "CONTAINS"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "EXACT",
												children: "EXACT"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "STARTS_WITH",
												children: "STARTS_WITH"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "REGEX",
												children: "REGEX"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										required: true,
										value: rulePattern,
										onChange: (e) => setRulePattern(e.target.value),
										placeholder: lang === "id" ? "Kata kunci (mis. halo)" : "Keyword (e.g. hello)",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: ruleReplyText,
									onChange: (e) => setRuleReplyText(e.target.value),
									placeholder: lang === "id" ? "Balasan otomatis (mis. Halo {pengirim}, pesan diterima jam {jam})" : "Auto reply (e.g. Hi {pengirim}, received at {jam})",
									className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							})]
						}),
						plugins.autoResponders.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-5 text-center text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Belum ada aturan Auto-Responder aktif." : "No Auto-Responder rules yet."
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: plugins.autoResponders.map((rule) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
								className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[var(--md-on-surface)] truncate",
										children: [
											rule.name,
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													"[",
													rule.matchMode,
													"] “",
													rule.pattern,
													"”"
												]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[var(--md-on-surface-variant)] truncate",
										children: [
											"→ ",
											rule.replyText,
											" (",
											rule.hitCount,
											"x)"
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void onUpsertAutoResponder({
											id: rule.id,
											name: rule.name,
											matchMode: rule.matchMode,
											pattern: rule.pattern,
											caseSensitive: rule.caseSensitive,
											replyText: rule.replyText,
											cooldownSeconds: rule.cooldownSeconds,
											ignoreGroups: rule.ignoreGroups,
											enabled: !rule.enabled
										}),
										className: `rounded border px-2 py-0.5 font-mono text-[11px] ${rule.enabled ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
										children: rule.enabled ? "ON" : "OFF"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setPendingDelete({
											kind: "responder",
											id: rule.id,
											label: rule.name || rule.pattern
										}),
										"aria-label": `Delete rule ${rule.name}`,
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								})]
							}, rule.id))
						})
					]
				}), onUpsertScheduledTask && onDeleteScheduledTask && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
									children: lang === "id" ? `Jadwal Otomatis (${plugins.scheduledTasks.length})` : `Scheduled Broadcasts (${plugins.scheduledTasks.length})`
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Kirim story (status@broadcast) atau pesan chat berkala dengan jam tenang." : "Periodic story (status@broadcast) or chat message tasks with quiet hours."
								})] })]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleCreateScheduledTask(e),
							className: "space-y-2.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-2 sm:grid-cols-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: taskTitle,
										onChange: (e) => setTaskTitle(e.target.value),
										placeholder: lang === "id" ? "Judul jadwal" : "Task title",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: taskTargetJid,
										onChange: (e) => setTaskTargetJid(e.target.value),
										placeholder: "status@broadcast",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 1,
										max: 1440,
										value: taskIntervalMinutes,
										onChange: (e) => setTaskIntervalMinutes(Number(e.target.value)),
										placeholder: "Menit",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: taskMessagePayload,
									onChange: (e) => setTaskMessagePayload(e.target.value),
									placeholder: lang === "id" ? "Isi pesan terjadwal…" : "Scheduled message text…",
									className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							})]
						}),
						plugins.scheduledTasks.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-5 text-center text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Belum ada jadwal aktif." : "No scheduled tasks yet."
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: plugins.scheduledTasks.map((task) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
								className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[var(--md-on-surface)] truncate",
										children: [
											task.title,
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													"/",
													task.intervalMinutes,
													"m → ",
													task.targetJid
												]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)] truncate",
										children: task.messagePayload
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void onUpsertScheduledTask({
											id: task.id,
											title: task.title,
											targetJid: task.targetJid,
											messagePayload: task.messagePayload,
											intervalMinutes: task.intervalMinutes,
											quietHoursEnabled: task.quietHoursEnabled,
											quietStart: task.quietStart,
											quietEnd: task.quietEnd,
											enabled: !task.enabled
										}),
										className: `rounded border px-2 py-0.5 font-mono text-[11px] ${task.enabled ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
										children: task.enabled ? "ON" : "OFF"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setPendingDelete({
											kind: "task",
											id: task.id,
											label: task.title || task.targetJid
										}),
										"aria-label": `Delete task ${task.title}`,
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								})]
							}, task.id))
						})
					]
				})]
			}),
			showCommands && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Terminal, {
								className: "h-4 w-4 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Command Manager CUYARA Core" : "CUYARA Core Command Manager"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Uji perintah bot dengan atau tanpa prefix (#menu, menu, help, bantuan, stiker, jadwal, #status, #afk)." : "Test bot commands with or without prefixes (#menu, menu, help, bantuan, sticker, schedule, #status, #afk)."
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap items-center gap-1.5",
							children: [
								"#menu",
								"#fitur",
								"#status",
								"#afk",
								"#rekap hari",
								"#absen Harian",
								"#cekabsen",
								"#bukagrup",
								"#tutupgrup",
								"#resetwarn",
								"#prioritas list",
								"#tujuan status",
								"#responder list"
							].map((cmd) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setCommandInput(cmd);
									handleRunCommand(cmd);
								},
								className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)] cursor-pointer",
								children: cmd
							}, cmd))
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => {
							e.preventDefault();
							handleRunCommand(commandInput);
						},
						className: "flex flex-col gap-2 sm:flex-row",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: commandInput,
							onChange: (e) => setCommandInput(e.target.value),
							placeholder: "#menu",
							"aria-label": "Bot command input",
							className: "flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Send, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Jalankan Perintah" : "Run Command" })]
						})]
					}),
					commandResult && /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
						className: "overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-xs leading-relaxed text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("code", { children: commandResult.output })
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs",
						children: [
							{
								cmd: "#status & #set [fitur] [on|off]",
								desc: lang === "id" ? "Cek status lengkap & toggle fitur langsung dari chat owner (antidelete, antiedit, autoread, viewonce, testbutton, dll.)" : "Inspect runtime stats and toggle bot features from owner chat"
							},
							{
								cmd: "#testbutton & #testbutton diag",
								desc: lang === "id" ? "Uji coba terisolasi Native Quick Reply (saat nativeQuickReplyTestEnabled=true) & cek diagnostik konfigurasi aman" : "Run isolated Native Quick Reply test (when enabled) or inspect safe config diagnostics"
							},
							{
								cmd: "#prioritas [add|del|list] [nomor]",
								desc: lang === "id" ? "Kelola nomor prioritas; chat personal, story, anti-delete & anti-edit otomatis diteruskan" : "Manage priority contacts for automatic personal chat, story, anti-delete & anti-edit forwarding"
							},
							{
								cmd: "#tujuan [self|listgrup|nomor|jid]",
								desc: lang === "id" ? "Ubah tujuan penerusan semua fitur ke chat pribadi, grup tertentu, atau nomor lain" : "Redirect all plugin forwards to owner self chat, specific group, or target phone number"
							},
							{
								cmd: "#s / #sticker & #toimg",
								desc: lang === "id" ? "Ubah gambar/video/GIF menjadi stiker WhatsApp WebP 512×512 atau konversi stiker ke PNG" : "Convert image/video/GIF into 512×512 WebP WhatsApp stickers or convert sticker to PNG"
							},
							{
								cmd: "#brat & #bratvideo [teks]",
								desc: lang === "id" ? "Buat stiker teks Brat statis (tambah --green untuk hijau) atau Brat Video animasi kata-per-kata" : "Generate static Brat text stickers (--green supported) or animated word-by-word Brat Video stickers"
							},
							{
								cmd: "#self & #public",
								desc: lang === "id" ? "Batasi bot khusus akun owner terhubung (SELF) atau buka perintah publik (PUBLIC) dari chat owner" : "Switch between owner-only SELF mode and PUBLIC command access directly from owner chat"
							},
							{
								cmd: "#sa / #stickeraudio [judul]",
								desc: lang === "id" ? "Sticker Audio Maker: ubah audio, voice note, atau video menjadi kartu Audio Sticker OGG/MP3 atau stiker WebP (--webp / --audio / --mp3)" : "Sticker Audio Maker: convert audio, voice note, or video into Audio Sticker card OGG/MP3 or WebP sticker (--webp / --audio / --mp3)"
							},
							{
								cmd: "#pdf / #topdf [judul]",
								desc: lang === "id" ? "Konversi gambar atau dokumen (.docx, .xlsx, .xls, .txt, .csv, .md) menjadi PDF siap unduh & kirim balik via WhatsApp" : "Convert replied image or document (.docx, .xlsx, .xls, .txt, .csv, .md) into a downloadable PDF sent back via WhatsApp"
							},
							{
								cmd: "#whitelist / #blacklist / #responder",
								desc: lang === "id" ? "Kelola filter whitelist/blacklist & rule auto-responder langsung dari chat owner" : "Manage whitelist/blacklist filters and auto-responder rules remotely from owner chat"
							},
							{
								cmd: "#poststory [teks] | [nomor]",
								desc: lang === "id" ? "Membuat story teks/foto/video/audio ke semua atau kontak target" : "Posts text/photo/video/audio story to all or targeted contacts"
							},
							{
								cmd: "#menu / !ping / #lang [id|en]",
								desc: lang === "id" ? "Menu perintah lengkap, cek koneksi/uptime, dan ganti bahasa bot" : "Displays full command menu, runtime latency/uptime check, and language switch"
							},
							{
								cmd: "#afk [alasan|off]",
								desc: lang === "id" ? "Aktifkan/matikan mode AFK auto-reply saat sedang sibuk" : "Toggle AFK auto-reply mode with optional reason"
							},
							{
								cmd: "#catat masuk|keluar [nominal] [note]",
								desc: lang === "id" ? "Catat pemasukan/pengeluaran kas & order (#rekap untuk laporan)" : "Log cashbook income/expense (#rekap for summary)"
							},
							{
								cmd: "#absen [judul] / #cekabsen",
								desc: lang === "id" ? "Buat absen interaktif di grup (anggota balas \"Hadir\" untuk tercatat)" : "Start interactive group attendance (members reply \"Hadir\")"
							},
							{
								cmd: "#bukagrup / #tutupgrup / #resetwarn",
								desc: lang === "id" ? "Kontrol cepat status grup & reset peringatan pelanggaran" : "Quickly open/close group chat and reset group warnings"
							},
							{
								cmd: "#tagall / #hidetag / #poll / #pin / #groupstats",
								desc: lang === "id" ? "Group Automation Suite 30 fitur: mention semua/admin, polling, pin pesan, moderasi grup, auto-reply/react & analitik" : "30-feature Group Automation Suite: mention all/admins, polls, pin, moderation, auto-reply/react & analytics"
							}
						].map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/80 p-3 space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-mono font-semibold text-[var(--md-primary)]",
								children: item.cmd
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
								children: item.desc
							})]
						}, item.cmd))
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingDelete),
				title: pendingDelete?.kind === "newsletter" ? "Hapus Target Channel?" : pendingDelete?.kind === "responder" ? "Hapus Aturan Auto-Responder?" : "Hapus Jadwal Otomatis?",
				description: pendingDelete ? `"${pendingDelete.label}" akan dihapus dari konfigurasi bot aktif.` : "",
				confirmLabel: "Ya, Hapus",
				busy: deleteBusy,
				onCancel: () => setPendingDelete(null),
				onConfirm: () => {
					if (!pendingDelete) return;
					(async () => {
						setDeleteBusy(true);
						try {
							if (pendingDelete.kind === "newsletter") await handleRemoveNewsletterTarget(pendingDelete.id);
							else if (pendingDelete.kind === "responder" && onDeleteAutoResponder) await onDeleteAutoResponder(pendingDelete.id);
							else if (pendingDelete.kind === "task" && onDeleteScheduledTask) await onDeleteScheduledTask(pendingDelete.id);
							setPendingDelete(null);
						} finally {
							setDeleteBusy(false);
						}
					})();
				}
			})
		]
	});
};
export { BotFeaturesView };
