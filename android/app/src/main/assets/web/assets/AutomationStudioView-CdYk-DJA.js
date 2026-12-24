import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { C as ConfirmActionModal, N as controlApiClient, Ot as ShieldAlert, St as Sparkles, Vt as Moon, bn as ArrowRight, c as formatIndonesianTimeOnly, cn as Download, dn as Copy, en as GitBranch, mt as Workflow } from "./index-C9LcbYVl.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as Clock } from "./clock-D67shP_E.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
import { t as ArrowDown } from "./arrow-down-DzbRPQKH.js";
import { t as FlaskConical } from "./flask-conical-Cj-Dijvy.js";
import { t as Upload } from "./upload-vm91JJlE.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var MessageSquareText = createLucideIcon("message-square-text", [
	["path", {
		d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z",
		key: "18887p"
	}],
	["path", {
		d: "M7 11h10",
		key: "1twpyw"
	}],
	["path", {
		d: "M7 15h6",
		key: "d9of3u"
	}],
	["path", {
		d: "M7 7h8",
		key: "af5zfr"
	}]
]);
// src/components/SmartResponderPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var DAY_CHIPS = [
	{
		value: 1,
		label: "Sen"
	},
	{
		value: 2,
		label: "Sel"
	},
	{
		value: 3,
		label: "Rab"
	},
	{
		value: 4,
		label: "Kam"
	},
	{
		value: 5,
		label: "Jum"
	},
	{
		value: 6,
		label: "Sab"
	},
	{
		value: 0,
		label: "Min"
	}
];
var SmartResponderPanel = ({ isMock }) => {
	const [snap, setSnap] = import_react.useState(null);
	const [subTab, setSubTab] = import_react.useState("keywords");
	const [busy, setBusy] = import_react.useState(false);
	const [notice, setNotice] = import_react.useState(null);
	const [error, setError] = import_react.useState(null);
	const [editingId, setEditingId] = import_react.useState(void 0);
	const [ruleName, setRuleName] = import_react.useState("");
	const [keywordsText, setKeywordsText] = import_react.useState("");
	const [matchMode, setMatchMode] = import_react.useState("contains");
	const [scope, setScope] = import_react.useState("all");
	const [cooldownSec, setCooldownSec] = import_react.useState(30);
	const [replyText, setReplyText] = import_react.useState("");
	const [afkForm, setAfkForm] = import_react.useState(null);
	const [bhForm, setBhForm] = import_react.useState(null);
	const load = import_react.useCallback(async () => {
		if (isMock) return;
		try {
			const data = await controlApiClient.getSmartResponder();
			setSnap(data);
			setAfkForm(data.afk);
			setBhForm(data.businessHours);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal memuat Smart Responder.");
		}
	}, [isMock]);
	import_react.useEffect(() => {
		load();
	}, [load]);
	const resetRuleForm = () => {
		setEditingId(void 0);
		setRuleName("");
		setKeywordsText("");
		setMatchMode("contains");
		setScope("all");
		setCooldownSec(30);
		setReplyText("");
	};
	const handleSaveRule = async (e) => {
		e.preventDefault();
		if (isMock) return;
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			const keywords = keywordsText.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
			await controlApiClient.upsertSmartReplyRule({
				id: editingId,
				name: ruleName,
				keywords,
				matchMode,
				scope,
				cooldownSec,
				replyText,
				enabled: true
			});
			resetRuleForm();
			await load();
			setNotice("Aturan auto-reply kata kunci tersimpan.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menyimpan aturan.");
		} finally {
			setBusy(false);
		}
	};
	const handleToggleRule = async (rule) => {
		if (isMock) return;
		setBusy(true);
		setError(null);
		try {
			await controlApiClient.upsertSmartReplyRule({
				id: rule.id,
				name: rule.name,
				keywords: rule.keywords,
				matchMode: rule.matchMode,
				scope: rule.scope,
				cooldownSec: rule.cooldownSec,
				replyText: rule.replyText,
				enabled: !rule.enabled
			});
			await load();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal mengubah status aturan.");
		} finally {
			setBusy(false);
		}
	};
	const handleDeleteRule = async (id) => {
		if (isMock) return;
		setBusy(true);
		setError(null);
		try {
			await controlApiClient.deleteSmartReplyRule(id);
			await load();
			setNotice("Aturan auto-reply dihapus.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menghapus aturan.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveAfk = async (e) => {
		e.preventDefault();
		if (isMock || !afkForm) return;
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			const updated = await controlApiClient.updateAfkSettings(afkForm);
			setAfkForm(updated);
			setSnap((prev) => prev ? {
				...prev,
				afk: updated
			} : prev);
			setNotice(`Mode AFK ${updated.enabled ? "diaktifkan" : "dinonaktifkan"}.`);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menyimpan Mode AFK.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveHours = async (e) => {
		e.preventDefault();
		if (isMock || !bhForm) return;
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			const updated = await controlApiClient.updateBusinessHours(bhForm);
			setBhForm(updated);
			setSnap((prev) => prev ? {
				...prev,
				businessHours: updated
			} : prev);
			setNotice("Pengaturan Jam Operasional tersimpan.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menyimpan Jam Operasional.");
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
					className: "font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)]",
					children: "Auto-Reply Kata Kunci, Mode AFK & Jam Operasional"
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "mt-0.5 text-xs text-[var(--md-on-surface-variant)]",
					children: [
						"Balas pesan otomatis berdasarkan keyword, status AFK (",
						/* @__PURE__ */ import_jsx_runtime.jsx("code", {
							className: "font-mono text-[var(--md-primary)]",
							children: "#afk alasan"
						}),
						" / ",
						/* @__PURE__ */ import_jsx_runtime.jsx("code", {
							className: "font-mono text-[var(--md-primary)]",
							children: "#afk off"
						}),
						"), atau di luar jam buka toko."
					]
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-3 gap-1.5 sm:flex sm:items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => setSubTab("keywords"),
							className: `inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${subTab === "keywords" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(MessageSquareText, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								"Keyword (",
								snap?.rules.length ?? 0,
								")"
							] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => setSubTab("afk"),
							className: `inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${subTab === "afk" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Moon, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["AFK ", afkForm?.enabled ? "• ON" : ""] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => setSubTab("hours"),
							className: `inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 sm:py-1.5 font-medium transition-colors ${subTab === "hours" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jam Toko" })]
						})
					]
				})]
			}),
			notice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-2 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: notice })]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-2 rounded-lg border border-[#FB7185]/40 bg-[#FB7185]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: error })]
			}),
			subTab === "keywords" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-5 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSaveRule(e),
					className: "space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 lg:col-span-5 text-xs",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-semibold text-[var(--md-on-surface)]",
							children: editingId ? "Edit Aturan Auto-Reply" : "Tambah Aturan Kata Kunci"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							required: true,
							value: ruleName,
							onChange: (e) => setRuleName(e.target.value),
							placeholder: "Nama aturan (mis. Info Harga / Ongkir)",
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							required: true,
							value: keywordsText,
							onChange: (e) => setKeywordsText(e.target.value),
							placeholder: "Kata kunci pisah koma (mis. harga, pricelist, biaya)",
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 gap-2.5 sm:grid-cols-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Pencocokan" }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: matchMode,
										onChange: (e) => setMatchMode(e.target.value),
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "contains",
												children: "Mengandung"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "exact",
												children: "Persis sama"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "startsWith",
												children: "Diawali"
											})
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Target Chat" }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: scope,
										onChange: (e) => setScope(e.target.value),
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "all",
												children: "Semua"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "private",
												children: "Pribadi"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "group",
												children: "Grup"
											})
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jeda (dtk)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 0,
										max: 86400,
										value: cooldownSec,
										onChange: (e) => setCooldownSec(Number(e.target.value)),
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
							rows: 3,
							required: true,
							value: replyText,
							onChange: (e) => setReplyText(e.target.value),
							placeholder: "Balasan otomatis... Variabel: {pengirim}, {jam}, {hari}",
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "submit",
								disabled: busy || isMock,
								className: "inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: editingId ? "Simpan Perubahan" : "Tambah Aturan" })]
							}), editingId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: resetRuleForm,
								className: "min-h-[38px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface-variant)]",
								children: "Batal"
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "space-y-2.5 lg:col-span-7",
					children: !snap || snap.rules.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/60 p-6 text-center text-xs text-[var(--md-on-surface-variant)]",
						children: [
							"Belum ada aturan auto-reply kata kunci. Tambahkan aturan seperti ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "harga" }),
							", ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "alamat" }),
							", atau ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "ongkir" }),
							" di formulir."
						]
					}) : snap.rules.map((rule) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs space-y-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2 min-w-0",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: rule.name
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "rounded bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												rule.matchMode,
												" · ",
												rule.scope,
												" · ",
												rule.cooldownSec,
												"s"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono text-[11px] text-[var(--md-primary)]",
											children: [rule.hitCount, "x dibalas"]
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => void handleToggleRule(rule),
											className: `rounded-md border px-2 py-1 text-[11px] font-semibold ${rule.enabled ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
											children: rule.enabled ? "AKTIF" : "NONAKTIF"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setEditingId(rule.id);
												setRuleName(rule.name);
												setKeywordsText(rule.keywords.join(", "));
												setMatchMode(rule.matchMode);
												setScope(rule.scope);
												setCooldownSec(rule.cooldownSec);
												setReplyText(rule.replyText);
											},
											className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
											children: "Edit"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => void handleDeleteRule(rule.id),
											"aria-label": `Hapus ${rule.name}`,
											className: "inline-flex h-7 w-7 items-center justify-center rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap gap-1.5",
								children: rule.keywords.map((kw) => /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
									children: kw
								}, kw))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[#CFC6D1] whitespace-pre-line",
								children: rule.replyText
							})
						]
					}, rule.id))
				})]
			}),
			subTab === "afk" && afkForm && /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
				onSubmit: (e) => void handleSaveAfk(e),
				className: "max-w-2xl space-y-3.5 text-xs",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-3 sm:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan Mode AFK" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: afkForm.enabled,
								onChange: (e) => setAfkForm({
									...afkForm,
									enabled: e.target.checked
								}),
								className: "accent-[var(--md-primary)]"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Matikan otomatis saat Owner chat" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: afkForm.autoDisableOnOwnerMessage,
								onChange: (e) => setAfkForm({
									...afkForm,
									autoDisableOnOwnerMessage: e.target.checked
								}),
								className: "accent-[var(--md-primary)]"
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-3 sm:grid-cols-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1 text-[var(--md-on-surface-variant)] sm:col-span-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Alasan AFK" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: afkForm.reason,
								onChange: (e) => setAfkForm({
									...afkForm,
									reason: e.target.value
								}),
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1 text-[var(--md-on-surface-variant)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jeda balasan / chat (dtk)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "number",
								min: 10,
								max: 86400,
								value: afkForm.cooldownSec,
								onChange: (e) => setAfkForm({
									...afkForm,
									cooldownSec: Number(e.target.value)
								}),
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
						className: "block space-y-1 text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"Template Balasan AFK (",
							"{pengirim}",
							", ",
							"{alasan}",
							", ",
							"{durasi}",
							")"
						] }), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
							rows: 3,
							value: afkForm.replyTemplate,
							onChange: (e) => setAfkForm({
								...afkForm,
								replyTemplate: e.target.value
							}),
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "submit",
						disabled: busy || isMock,
						className: "min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
						children: "Simpan Mode AFK"
					})
				]
			}),
			subTab === "hours" && bhForm && /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
				onSubmit: (e) => void handleSaveHours(e),
				className: "max-w-2xl space-y-4 text-xs",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
						className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan Balasan Otomatis di Luar Jam Operasional" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "checkbox",
							checked: bhForm.enabled,
							onChange: (e) => setBhForm({
								...bhForm,
								enabled: e.target.checked
							}),
							className: "accent-[var(--md-primary)]"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-3 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jam Buka" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "time",
									value: bhForm.openTime,
									onChange: (e) => setBhForm({
										...bhForm,
										openTime: e.target.value
									}),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jam Tutup" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "time",
									value: bhForm.closeTime,
									onChange: (e) => setBhForm({
										...bhForm,
										closeTime: e.target.value
									}),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Zona Waktu" }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: bhForm.timezoneOffsetMinutes,
									onChange: (e) => setBhForm({
										...bhForm,
										timezoneOffsetMinutes: Number(e.target.value)
									}),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: 420,
											children: "WIB (UTC+7)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: 480,
											children: "WITA (UTC+8)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: 540,
											children: "WIT (UTC+9)"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jeda (dtk)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 30,
									max: 86400,
									value: bhForm.cooldownSec,
									onChange: (e) => setBhForm({
										...bhForm,
										cooldownSec: Number(e.target.value)
									}),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "block text-[var(--md-on-surface-variant)]",
							children: "Hari Operasional Aktif"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap gap-2",
							children: DAY_CHIPS.map((d) => {
								const active = bhForm.activeDays.includes(d.value);
								return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										const next = active ? bhForm.activeDays.filter((x) => x !== d.value) : [...bhForm.activeDays, d.value];
										setBhForm({
											...bhForm,
											activeDays: next.length > 0 ? next : [d.value]
										});
									},
									className: `rounded-lg border px-3 py-1.5 font-semibold transition-colors ${active ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
									children: d.label
								}, d.value);
							})
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
						className: "block space-y-1 text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"Pesan di Luar Jam Operasional (",
							"{pengirim}",
							", ",
							"{buka}",
							", ",
							"{tutup}",
							")"
						] }), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
							rows: 3,
							value: bhForm.afterHoursReply,
							onChange: (e) => setBhForm({
								...bhForm,
								afterHoursReply: e.target.value
							}),
							className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "submit",
						disabled: busy || isMock,
						className: "min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
						children: "Simpan Jam Operasional"
					})
				]
			})
		]
	});
};
// src/components/AutomationStudioView.tsx
var TRIGGER_TYPES = [
	"INCOMING_MESSAGE",
	"PRIORITY_CONTACT",
	"STORY_DETECTED",
	"MEDIA_RECEIVED",
	"KEYWORD_MATCH",
	"MESSAGE_DELETED",
	"MESSAGE_EDITED",
	"GROUP_EVENT",
	"SCHEDULE_TICK",
	"OUTGOING_MESSAGE",
	"PLUGIN_EVENT",
	"BUSINESS_LOW_STOCK",
	"BUSINESS_ORDER_CREATED",
	"BUSINESS_PAYMENT_PAID"
];
var CONDITION_FIELDS = [
	"keyword",
	"sender",
	"messageType",
	"isPriority",
	"groupJid",
	"timeWindow",
	"pluginActive"
];
var CONDITION_OPERATORS = [
	"contains",
	"equals",
	"matches",
	"inRange",
	"isTrue"
];
var ACTION_TYPES = [
	"SEND_MESSAGE",
	"FORWARD_MESSAGE",
	"CREATE_NOTIFICATION",
	"CALL_WEBHOOK",
	"DELAY",
	"DOWNLOAD_MEDIA",
	"SAVE_MEDIA",
	"RUN_PLUGIN",
	"RUN_AUTO_RESPONDER",
	"CREATE_FILE"
];
var AutomationStudioView = ({ language, isMock }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [editingId, setEditingId] = import_react.useState(void 0);
	const [name, setName] = import_react.useState("");
	const [description, setDescription] = import_react.useState("");
	const [enabled, setEnabled] = import_react.useState(true);
	const [trigger, setTrigger] = import_react.useState("INCOMING_MESSAGE");
	const [conditionLogic, setConditionLogic] = import_react.useState("ALL");
	const [conditions, setConditions] = import_react.useState([{
		field: "keyword",
		operator: "contains",
		value: "urgent"
	}]);
	const [actions, setActions] = import_react.useState([{
		type: "CREATE_NOTIFICATION",
		template: "Workflow dipicu oleh {pengirim}: {pesan}"
	}]);
	const [branches, setBranches] = import_react.useState([]);
	const [elseActions, setElseActions] = import_react.useState([]);
	const [priority, setPriority] = import_react.useState(10);
	const [maxRetries, setMaxRetries] = import_react.useState(0);
	const [retryDelayMs, setRetryDelayMs] = import_react.useState(500);
	const [timeoutMs, setTimeoutMs] = import_react.useState(12e3);
	const [scheduleIntervalMinutes, setScheduleIntervalMinutes] = import_react.useState(15);
	const [sampleSender, setSampleSender] = import_react.useState("6281234567890");
	const [sampleName, setSampleName] = import_react.useState("Kontak Uji");
	const [sampleText, setSampleText] = import_react.useState("Halo, ini pesan urgent untuk cek workflow");
	const [samplePriority, setSamplePriority] = import_react.useState(false);
	const [dryRunResult, setDryRunResult] = import_react.useState(null);
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [pendingDeleteWf, setPendingDeleteWf] = import_react.useState(null);
	const [aiDraftPrompt, setAiDraftPrompt] = import_react.useState("");
	const [aiDraftState, setAiDraftState] = import_react.useState(null);
	const [aiDraftApproved, setAiDraftApproved] = import_react.useState(false);
	const loadSnapshot = import_react.useCallback(async () => {
		if (isMock) return;
		try {
			setSnapshot(await controlApiClient.getWorkflowsSnapshot());
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat Automation Studio.");
		}
	}, [isMock]);
	import_react.useEffect(() => {
		loadSnapshot();
	}, [loadSnapshot]);
	const resetForm = () => {
		setEditingId(void 0);
		setName("");
		setDescription("");
		setEnabled(true);
		setTrigger("INCOMING_MESSAGE");
		setConditionLogic("ALL");
		setConditions([{
			field: "keyword",
			operator: "contains",
			value: "urgent"
		}]);
		setActions([{
			type: "CREATE_NOTIFICATION",
			template: "Pesan dari {pengirim}: {pesan}"
		}]);
		setBranches([]);
		setElseActions([]);
		setPriority(10);
		setMaxRetries(0);
		setRetryDelayMs(500);
		setTimeoutMs(12e3);
		setScheduleIntervalMinutes(15);
	};
	const applyPreset = (preset) => {
		setEditingId(void 0);
		if (preset === "priority-forward") {
			setName("Prioritas -> Teruskan Otomatis");
			setDescription("Teruskan pesan prioritas berisi kata penting ke owner.");
			setTrigger("PRIORITY_CONTACT");
			setConditionLogic("ALL");
			setConditions([{
				field: "isPriority",
				operator: "isTrue",
				value: "true"
			}]);
			setActions([{
				type: "FORWARD_MESSAGE",
				template: "Prioritas {pengirim} ({jam}): {pesan}"
			}]);
			setBranches([]);
			setElseActions([]);
			setPriority(25);
		} else if (preset === "keyword-reply") {
			setName("Balas Otomatis Kata Kunci Harga");
			setDescription("Balas chat masuk yang mengandung kata harga.");
			setTrigger("INCOMING_MESSAGE");
			setConditionLogic("ALL");
			setConditions([{
				field: "keyword",
				operator: "contains",
				value: "harga"
			}]);
			setActions([{
				type: "SEND_MESSAGE",
				template: "Halo {pengirim}, daftar layanan tersedia jam {jam}."
			}]);
			setBranches([]);
			setElseActions([]);
			setPriority(15);
		} else if (preset === "branch-router") {
			setName("Routing Multi-Cabang (IF / ELSE IF / ELSE)");
			setDescription("Arahkan pesan urgent ke owner, order ke katalog, selain itu catat log.");
			setTrigger("INCOMING_MESSAGE");
			setConditionLogic("ANY");
			setConditions([{
				field: "keyword",
				operator: "contains",
				value: "urgent"
			}]);
			setActions([{
				type: "FORWARD_MESSAGE",
				template: "[URGENT] {pengirim}: {pesan}"
			}]);
			setBranches([{
				id: "branch_order",
				label: "Order / Harga",
				conditionLogic: "ANY",
				conditions: [{
					field: "keyword",
					operator: "contains",
					value: "order"
				}],
				actions: [{
					type: "RUN_AUTO_RESPONDER",
					template: "Cek smart responder"
				}]
			}]);
			setElseActions([{
				type: "CREATE_NOTIFICATION",
				template: "Pesan reguler dari {pengirim}: {pesan}"
			}]);
			setPriority(30);
		} else {
			setName("Story Terdeteksi -> Notifikasi");
			setDescription("Catat notifikasi saat kontak mengunggah status baru.");
			setTrigger("STORY_DETECTED");
			setConditionLogic("ALL");
			setConditions([]);
			setActions([{
				type: "CREATE_NOTIFICATION",
				template: "Story baru dari {pengirim}: {pesan}"
			}]);
			setBranches([]);
			setElseActions([]);
			setPriority(10);
		}
	};
	const loadIntoEditor = (wf) => {
		setEditingId(wf.id);
		setName(wf.name);
		setDescription(wf.description);
		setEnabled(wf.enabled);
		setTrigger(wf.trigger);
		setConditionLogic(wf.conditionLogic === "ANY" ? "ANY" : "ALL");
		setConditions(wf.conditions.map((c) => ({ ...c })));
		setActions(wf.actions.map((a) => ({ ...a })));
		setBranches((wf.branches ?? []).map((b) => ({
			...b,
			conditions: b.conditions.map((c) => ({ ...c })),
			actions: b.actions.map((a) => ({ ...a }))
		})));
		setElseActions((wf.elseActions ?? []).map((a) => ({ ...a })));
		setPriority(wf.priority ?? 10);
		setMaxRetries(wf.maxRetries ?? 0);
		setRetryDelayMs(wf.retryDelayMs ?? 500);
		setTimeoutMs(wf.timeoutMs ?? 12e3);
		setScheduleIntervalMinutes(wf.scheduleIntervalMinutes ?? 15);
	};
	const handleSave = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = await controlApiClient.saveWorkflow({
				id: editingId,
				name: name.trim(),
				description: description.trim(),
				enabled,
				trigger,
				conditionLogic,
				conditions,
				actions,
				branches,
				elseActions,
				priority,
				maxRetries,
				retryDelayMs,
				timeoutMs,
				scheduleIntervalMinutes: trigger === "SCHEDULE_TICK" ? scheduleIntervalMinutes : void 0
			});
			setSnapshot(next);
			setNoticeMsg(`Workflow "${name.trim()}" tersimpan.`);
			resetForm();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan workflow.");
		} finally {
			setBusy(false);
		}
	};
	const handleToggleEnabled = async (wf) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const next = await controlApiClient.saveWorkflow({
				id: wf.id,
				name: wf.name,
				description: wf.description,
				enabled: !wf.enabled,
				trigger: wf.trigger,
				conditionLogic: wf.conditionLogic,
				conditions: wf.conditions,
				actions: wf.actions,
				branches: wf.branches,
				elseActions: wf.elseActions,
				priority: wf.priority,
				maxRetries: wf.maxRetries,
				retryDelayMs: wf.retryDelayMs,
				timeoutMs: wf.timeoutMs,
				scheduleIntervalMinutes: wf.scheduleIntervalMinutes
			});
			setSnapshot(next);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status workflow.");
		} finally {
			setBusy(false);
		}
	};
	const handleDuplicate = async (id) => {
		setBusy(true);
		try {
			setSnapshot(await controlApiClient.duplicateWorkflow(id));
		} finally {
			setBusy(false);
		}
	};
	const handleDelete = async (id) => {
		setBusy(true);
		try {
			setSnapshot(await controlApiClient.deleteWorkflow(id));
			if (editingId === id) resetForm();
		} finally {
			setBusy(false);
		}
	};
	const handleDryRun = async (wf) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.testWorkflowDryRun(wf.id, {
				senderDigits: sampleSender,
				senderName: sampleName,
				messageText: sampleText,
				isPriority: samplePriority
			});
			setDryRunResult({
				workflowName: wf.name,
				...res
			});
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal dry-run workflow.");
		} finally {
			setBusy(false);
		}
	};
	const handleExportWorkflows = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const exported = await controlApiClient.exportWorkflows();
			const blob = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `cuyara-workflows-${Date.now()}.json`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			URL.revokeObjectURL(url);
			setNoticeMsg(`Berhasil mengekspor ${exported.workflows.length} workflow ke JSON.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengekspor workflow.");
		} finally {
			setBusy(false);
		}
	};
	const handleImportFile = async (file) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const parsed = JSON.parse(await file.text());
			const res = await controlApiClient.importWorkflows(parsed, "MERGE");
			setSnapshot(res.snapshot);
			setNoticeMsg(`Berhasil mengimpor ${res.importedCount} workflow (MERGE).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengimpor JSON workflow.");
		} finally {
			setBusy(false);
		}
	};
	const handleGenerateAiDraft = async () => {
		const clean = aiDraftPrompt.trim();
		if (!clean) {
			setErrorMsg("Tuliskan deskripsi workflow terlebih dahulu.");
			return;
		}
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		setAiDraftApproved(false);
		try {
			const res = await controlApiClient.generateAiWorkflowDraft({
				promptText: clean,
				language
			});
			setAiDraftState(res);
			if (!res.configured) setErrorMsg("AI provider belum dikonfigurasi/diaktifkan di menu QR/PDF/AI Tools.");
			else setNoticeMsg(`Draf AI "${res.preview.workflow.name}" siap ditinjau sebelum diterapkan.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat draf workflow AI.");
		} finally {
			setBusy(false);
		}
	};
	const handleApplyAiDraftToEditor = () => {
		if (!aiDraftState) return;
		if (aiDraftState.preview.requiresApproval && !aiDraftApproved) {
			setErrorMsg("Centang persetujuan peninjauan draf AI terlebih dahulu.");
			return;
		}
		const wf = aiDraftState.preview.workflow;
		setEditingId(void 0);
		setName(wf.name);
		setDescription(wf.description ?? "");
		setEnabled(false);
		setTrigger(wf.trigger);
		setConditionLogic(wf.conditionLogic ?? "ALL");
		setConditions(wf.conditions.length > 0 ? wf.conditions : []);
		setActions(wf.actions.length > 0 ? wf.actions : []);
		setBranches(wf.branches ?? []);
		setElseActions(wf.elseActions ?? []);
		setPriority(wf.priority ?? 50);
		setMaxRetries(wf.maxRetries ?? 0);
		setRetryDelayMs(wf.retryDelayMs ?? 500);
		setTimeoutMs(wf.timeoutMs ?? 8e3);
		setScheduleIntervalMinutes(wf.scheduleIntervalMinutes ?? 15);
		setAiDraftState(null);
		setAiDraftApproved(false);
		setNoticeMsg(`Draf AI "${wf.name}" dimuat ke editor (status awal Nonaktif sampai Anda klik Simpan).`);
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Automation Studio"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "mt-2 text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Automation Studio memerlukan backend Node.js aktif untuk mengeksekusi trigger dan menyimpan workflows.json." : "Automation Studio requires the active Node.js backend to run triggers and persist workflows.json."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(SmartResponderPanel, { isMock }),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Workflow, { className: "h-5 w-5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-xl font-extrabold text-[var(--md-on-surface)]",
								children: "CUYARA Visual Automation Studio"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
							children: language === "id" ? "Susun alur Trigger -> IF / ELSE-IF / ELSE -> Action dengan prioritas, retry, timeout, scheduler, dan import/export JSON." : "Build executable Trigger -> IF / ELSE-IF / ELSE -> Action graphs with priority, retries, timeout, scheduler, and JSON import/export."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [snapshot?.queueSummary && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-primary)] tabular-nums",
								children: [
									"Queue: ",
									snapshot.queueSummary.running,
									" run · ",
									snapshot.queueSummary.completed,
									" ok ·",
									" ",
									snapshot.queueSummary.failed,
									" fail"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3 py-1.5 font-mono text-[11px] text-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Anti-Loop Guard: Max Depth 3" })]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: language === "id" ? "Template Cepat:" : "Quick Templates:"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => applyPreset("priority-forward"),
									className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: "+ Priority Forward"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => applyPreset("keyword-reply"),
									className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: "+ Keyword Reply"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => applyPreset("branch-router"),
									className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
									children: "+ Multi-Branch IF/ELSE"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => applyPreset("story-alert"),
									className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: "+ Story Notification"
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: busy,
								onClick: () => void handleExportWorkflows(),
								className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Export JSON" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "inline-flex cursor-pointer items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3.5 w-3.5" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Import JSON" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "file",
										accept: "application/json,.json",
										className: "hidden",
										onChange: (e) => {
											const f = e.target.files?.[0];
											if (f) handleImportFile(f);
											e.target.value = "";
										}
									})
								]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 rounded-xl border border-[var(--md-primary)]/30 bg-[var(--md-surface-dim)] p-4 space-y-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-xs font-semibold text-[var(--md-on-surface)]",
										children: "AI Workflow Draft Generator (Pratinjau & Gerbang Persetujuan)"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Tidak langsung aktif tanpa review Anda"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col sm:flex-row gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: aiDraftPrompt,
									onChange: (e) => setAiDraftPrompt(e.target.value),
									placeholder: "Contoh: Jika ada pesan mengandung \"urgent\" atau \"invoice\" dari kontak prioritas, kirim notifikasi ke owner & teruskan pesan",
									className: "flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy,
									onClick: () => void handleGenerateAiDraft(),
									className: "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-45",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buat Draf AI" })]
								})]
							}),
							aiDraftState && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 text-xs space-y-2.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												aiDraftState.preview.workflow.name,
												" ·",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[var(--md-primary)]",
													children: aiDraftState.preview.workflow.trigger
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${aiDraftState.preview.validationOk ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"}`,
											children: aiDraftState.preview.validationOk ? "VALIDATED JSON" : "PERLU KOREKSI"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: aiDraftState.preview.summary
									}),
									aiDraftState.preview.validationErrors.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[#9F1239] dark:text-[#FB7185]",
										children: ["Error: ", aiDraftState.preview.validationErrors.join(" · ")]
									}),
									aiDraftState.preview.warnings.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[#92400E] dark:text-[#FBBF24]",
										children: ["Peringatan: ", aiDraftState.preview.warnings.join(" · ")]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-3 pt-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex items-center gap-2 text-[11px] text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: aiDraftApproved,
												onChange: (e) => setAiDraftApproved(e.target.checked),
												className: "accent-[var(--md-primary)]"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Saya telah meninjau trigger, kondisi, dan aksi (termasuk aksi berisiko)" })]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setAiDraftState(null);
													setAiDraftApproved(false);
												},
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Tutup"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: !aiDraftApproved,
												onClick: handleApplyAiDraftToEditor,
												className: "rounded bg-[var(--md-primary-container)] px-3 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
												children: "Muat ke Editor Visual"
											})]
										})]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between text-[11px] font-mono text-[var(--md-on-surface-variant)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "VISUAL WORKFLOW GRAPH PREVIEW" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								"Priority #",
								priority,
								" · Retries ",
								maxRetries,
								" · Timeout ",
								(timeoutMs / 1e3).toFixed(1),
								"s"
							] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-col lg:flex-row lg:items-center gap-3 overflow-x-auto pb-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "shrink-0 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container)] px-3 py-2 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[11px] text-[var(--md-primary)]",
											children: "TRIGGER"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: trigger
										}),
										trigger === "SCHEDULE_TICK" && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												"Setiap ",
												scheduleIntervalMinutes,
												" menit"
											]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "hidden lg:block h-4 w-4 text-[var(--md-on-surface-muted)] shrink-0" }),
								/* @__PURE__ */ import_jsx_runtime.jsx(ArrowDown, { className: "lg:hidden h-4 w-4 text-[var(--md-on-surface-muted)]" }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "shrink-0 rounded-lg border border-[#F59E0B]/45 bg-[var(--md-surface-container)] px-3 py-2 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
										children: [
											"IF (",
											conditionLogic === "ANY" ? "MATCH ANY" : "MATCH ALL",
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface)]",
										children: conditions.length === 0 ? "Semua event lolos" : conditions.map((c) => `${c.field} ${c.operator} "${c.value}"`).join(" · ")
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "hidden lg:block h-4 w-4 text-[var(--md-on-surface-muted)] shrink-0" }),
								/* @__PURE__ */ import_jsx_runtime.jsx(ArrowDown, { className: "lg:hidden h-4 w-4 text-[var(--md-on-surface-muted)]" }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													"THEN (",
													actions.length,
													")"
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface)]",
												children: actions.map((a) => a.type).join(" → ")
											})]
										}),
										branches.map((br) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													"ELSE IF: ",
													br.label,
													" (",
													br.conditions.length,
													")"
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface)]",
												children: br.actions.map((a) => a.type).join(" → ") || "No actions"
											})]
										}, br.id)),
										elseActions.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#71717A]/50 bg-[var(--md-surface-container-high)] px-3 py-2 text-xs",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													"ELSE (",
													elseActions.length,
													")"
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface)]",
												children: elseActions.map((a) => a.type).join(" → ")
											})]
										})
									]
								})
							]
						})]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: editingId ? "Edit Workflow" : language === "id" ? "Buat Workflow Baru" : "New Workflow"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleSave(e),
						className: "mt-4 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
								children: "Nama Workflow"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								required: true,
								value: name,
								onChange: (e) => setName(e.target.value),
								placeholder: "Contoh: Forward Pesan Penting",
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
								children: "Deskripsi"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: description,
								onChange: (e) => setDescription(e.target.value),
								placeholder: "Catatan singkat fungsi workflow",
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-[var(--md-on-surface-variant)]",
									children: "Trigger Event"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
									value: trigger,
									onChange: (e) => setTrigger(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]",
									children: TRIGGER_TYPES.map((t) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: t,
										children: t
									}, t))
								})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-end",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "flex w-full items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "checkbox",
											checked: enabled,
											onChange: (e) => setEnabled(e.target.checked),
											className: "h-4 w-4 accent-[var(--md-primary)]"
										})]
									})
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-3 gap-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Prioritas (1-100)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 1,
										max: 100,
										value: priority,
										onChange: (e) => setPriority(Number(e.target.value) || 10),
										className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Max Retry (0-3)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 0,
										max: 3,
										value: maxRetries,
										onChange: (e) => setMaxRetries(Number(e.target.value) || 0),
										className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Timeout (ms)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 500,
										max: 6e4,
										value: timeoutMs,
										onChange: (e) => setTimeoutMs(Number(e.target.value) || 12e3),
										className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
									})] })
								]
							}),
							trigger === "SCHEDULE_TICK" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Interval Jadwal Otomatis (menit)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "number",
								min: 1,
								max: 1440,
								value: scheduleIntervalMinutes,
								onChange: (e) => setScheduleIntervalMinutes(Number(e.target.value) || 15),
								className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-xs font-semibold text-[var(--md-on-surface)]",
											children: [
												"IF Conditions (",
												conditions.length,
												")"
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: conditionLogic,
											onChange: (e) => setConditionLogic(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ALL",
												children: "ALL (AND)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ANY",
												children: "ANY (OR)"
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setConditions((prev) => [...prev, {
											field: "keyword",
											operator: "contains",
											value: ""
										}]),
										className: "inline-flex items-center gap-1 text-xs text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Kondisi" })]
									})]
								}), conditions.map((cond, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-12 gap-1.5 items-center",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: cond.field,
											onChange: (e) => setConditions((prev) => prev.map((c, i) => i === idx ? {
												...c,
												field: e.target.value
											} : c)),
											className: "col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]",
											children: CONDITION_FIELDS.map((f) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: f,
												children: f
											}, f))
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: cond.operator,
											onChange: (e) => setConditions((prev) => prev.map((c, i) => i === idx ? {
												...c,
												operator: e.target.value
											} : c)),
											className: "col-span-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]",
											children: CONDITION_OPERATORS.map((op) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: op,
												children: op
											}, op))
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: cond.value,
											onChange: (e) => setConditions((prev) => prev.map((c, i) => i === idx ? {
												...c,
												value: e.target.value
											} : c)),
											placeholder: "value",
											className: "col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setConditions((prev) => prev.filter((_, i) => i !== idx)),
											className: "col-span-1 text-[#9F1239] dark:text-[#FB7185]",
											"aria-label": "Remove condition",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})
									]
								}, idx))]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-xs font-semibold text-[var(--md-on-surface)]",
										children: [
											"THEN Actions (",
											actions.length,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setActions((prev) => [...prev, {
											type: "SEND_MESSAGE",
											template: "Halo {pengirim}"
										}]),
										className: "inline-flex items-center gap-1 text-xs text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aksi" })]
									})]
								}), actions.map((act, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: act.type,
											onChange: (e) => setActions((prev) => prev.map((a, i) => i === idx ? {
												...a,
												type: e.target.value
											} : a)),
											className: "flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]",
											children: ACTION_TYPES.map((t) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: t,
												children: t
											}, t))
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setActions((prev) => prev.filter((_, i) => i !== idx)),
											className: "text-[#9F1239] dark:text-[#FB7185]",
											"aria-label": "Remove action",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})]
									}), act.type === "DELAY" ? /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 100,
										max: 1e4,
										value: act.delayMs ?? 1e3,
										onChange: (e) => setActions((prev) => prev.map((a, i) => i === idx ? {
											...a,
											delayMs: Number(e.target.value)
										} : a)),
										placeholder: "delayMs (100-10000)",
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
									}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: act.target ?? "",
										onChange: (e) => setActions((prev) => prev.map((a, i) => i === idx ? {
											...a,
											target: e.target.value
										} : a)),
										placeholder: act.type === "RUN_PLUGIN" ? "Nama command plugin (mis: greeter)" : "Target (kosongkan = pengirim / owner)",
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: act.template ?? "",
										onChange: (e) => setActions((prev) => prev.map((a, i) => i === idx ? {
											...a,
											template: e.target.value
										} : a)),
										placeholder: "Template pesan ({pengirim}, {pesan}, {jam})",
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
									})] })]
								}, idx))]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(GitBranch, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"ELSE-IF Branches (",
											branches.length,
											")"
										] })]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setBranches((prev) => [...prev, {
											id: `br_${Date.now().toString(36)}`,
											label: `Cabang ${prev.length + 1}`,
											conditionLogic: "ALL",
											conditions: [{
												field: "keyword",
												operator: "contains",
												value: ""
											}],
											actions: [{
												type: "CREATE_NOTIFICATION",
												template: "{pengirim}: {pesan}"
											}]
										}]),
										className: "inline-flex items-center gap-1 text-xs text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Cabang" })]
									})]
								}), branches.map((br, bIdx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2 rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-surface-dim)] p-2.5 text-[11px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: br.label,
											onChange: (e) => setBranches((prev) => prev.map((item, i) => i === bIdx ? {
												...item,
												label: e.target.value
											} : item)),
											className: "flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]",
											placeholder: "Label cabang"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setBranches((prev) => prev.filter((_, i) => i !== bIdx)),
											className: "text-[#9F1239] dark:text-[#FB7185]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-12 gap-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: br.conditions[0]?.value ?? "",
											onChange: (e) => setBranches((prev) => prev.map((item, i) => i === bIdx ? {
												...item,
												conditions: [{
													field: item.conditions[0]?.field ?? "keyword",
													operator: item.conditions[0]?.operator ?? "contains",
													value: e.target.value
												}]
											} : item)),
											placeholder: "Kata kunci kondisi cabang",
											className: "col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: br.actions[0]?.type ?? "CREATE_NOTIFICATION",
											onChange: (e) => setBranches((prev) => prev.map((item, i) => i === bIdx ? {
												...item,
												actions: [{
													...item.actions[0] ?? { template: "" },
													type: e.target.value
												}]
											} : item)),
											className: "col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[var(--md-on-surface)]",
											children: ACTION_TYPES.map((t) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: t,
												children: t
											}, t))
										})]
									})]
								}, br.id))]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-xs font-semibold text-[var(--md-on-surface-variant)]",
										children: [
											"ELSE Fallback (",
											elseActions.length,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setElseActions((prev) => [...prev, {
											type: "CREATE_NOTIFICATION",
											template: "Fallback: {pengirim}"
										}]),
										className: "inline-flex items-center gap-1 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Else" })]
									})]
								}), elseActions.map((act, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-12 gap-1.5 items-center",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: act.type,
											onChange: (e) => setElseActions((prev) => prev.map((a, i) => i === idx ? {
												...a,
												type: e.target.value
											} : a)),
											className: "col-span-5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]",
											children: ACTION_TYPES.map((t) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: t,
												children: t
											}, t))
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: act.template ?? "",
											onChange: (e) => setElseActions((prev) => prev.map((a, i) => i === idx ? {
												...a,
												template: e.target.value
											} : a)),
											placeholder: "Template fallback...",
											className: "col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setElseActions((prev) => prev.filter((_, i) => i !== idx)),
											className: "col-span-1 text-[#9F1239] dark:text-[#FB7185]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})
									]
								}, idx))]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex gap-2",
								children: [editingId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: resetForm,
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs text-[var(--md-on-surface-variant)]",
									children: "Batal Edit"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy || actions.length === 0 && branches.length === 0,
									className: "flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: editingId ? "Simpan Perubahan" : "Simpan Workflow"
								})]
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-6 lg:col-span-7",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(FlaskConical, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
										children: "Dry-Run Context Simulator"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "mt-3 grid gap-2.5 sm:grid-cols-3",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: sampleSender,
											onChange: (e) => setSampleSender(e.target.value),
											placeholder: "6281234567890",
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: sampleName,
											onChange: (e) => setSampleName(e.target.value),
											placeholder: "Nama Pengirim",
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex items-center justify-between rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "isPriority" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: samplePriority,
												onChange: (e) => setSamplePriority(e.target.checked),
												className: "accent-[var(--md-primary)]"
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: sampleText,
									onChange: (e) => setSampleText(e.target.value),
									placeholder: "Contoh isi pesan untuk diuji...",
									className: "mt-2 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
								}),
								dryRunResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: `mt-3 rounded-lg border p-3 text-xs ${dryRunResult.matched ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold",
										children: [
											"Dry-Run \"",
											dryRunResult.workflowName,
											"\":",
											" ",
											dryRunResult.matched ? `MATCHED (${dryRunResult.branchTaken ?? "IF_PRIMARY"})` : "DID NOT MATCH CONDITIONS"
										]
									}), dryRunResult.actionPreviews.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
										className: "mt-1 list-disc pl-4 font-mono text-[11px]",
										children: dryRunResult.actionPreviews.map((p, i) => /* @__PURE__ */ import_jsx_runtime.jsx("li", { children: p }, i))
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Workflows (",
									snapshot?.workflows.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: (snapshot?.workflows ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada workflow tersimpan."
								}) : snapshot?.workflows.map((wf) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "p-3.5 space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
													children: wf.name
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
													children: wf.trigger
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: [
														"P",
														wf.priority ?? 10,
														(wf.branches?.length ?? 0) > 0 ? ` · +${wf.branches.length} br` : ""
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
													children: [wf.executionCount, "x run"]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => void handleDryRun(wf),
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
													children: "Test Dry-Run"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => loadIntoEditor(wf),
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]",
													children: "Edit"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => void handleDuplicate(wf.id),
													"aria-label": "Duplicate workflow",
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => void handleToggleEnabled(wf),
													className: `rounded border px-2 py-1 text-[11px] font-semibold ${wf.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]"}`,
													children: wf.enabled ? "ON" : "OFF"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setPendingDeleteWf({
														id: wf.id,
														name: wf.name
													}),
													"aria-label": "Delete workflow",
													className: "rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1 text-[#9F1239] dark:text-[#FB7185]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
												})
											]
										})]
									}), wf.description && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)]",
										children: wf.description
									})]
								}, wf.id))
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Execution Logs (",
									snapshot?.logs.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-3 max-h-52 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] text-xs",
								children: (snapshot?.logs ?? []).slice(0, 20).map((log) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2 min-w-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded border px-1.5 py-0.5 font-mono text-[11px] ${log.status === "SUCCESS" ? "border-[var(--md-primary)]/40 text-[var(--md-primary)]" : log.status === "FAILED" ? "border-[#F43F5E]/40 text-[#9F1239] dark:text-[#FB7185]" : "border-[#F59E0B]/40 text-[#92400E] dark:text-[#FBBF24]"}`,
												children: log.status
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-[var(--md-on-surface)]",
												children: log.workflowName
											}),
											log.branchTaken && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[11px] text-[var(--md-primary)]",
												children: log.branchTaken
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-on-surface-variant)] truncate",
												children: log.detail
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: [log.durationMs ? `${log.durationMs}ms · ` : "", formatIndonesianTimeOnly(log.timestampMs)]
									})]
								}, log.id))
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingDeleteWf),
				title: "Hapus Workflow Otomasi?",
				description: pendingDeleteWf ? `Workflow "${pendingDeleteWf.name}" akan dihapus permanen dan berhenti mengeksekusi trigger.` : "",
				confirmLabel: "Ya, Hapus",
				busy,
				onCancel: () => setPendingDeleteWf(null),
				onConfirm: () => {
					if (!pendingDeleteWf) return;
					const targetId = pendingDeleteWf.id;
					handleDelete(targetId).finally(() => setPendingDeleteWf(null));
				}
			})
		]
	});
};
export { AutomationStudioView };
