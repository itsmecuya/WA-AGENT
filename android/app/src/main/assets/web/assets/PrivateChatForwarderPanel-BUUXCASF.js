import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { At as Send, C as ConfirmActionModal, Mt as RotateCw, N as controlApiClient, Ot as ShieldAlert, s as formatIndonesianDateTimeWithZone, tn as Forward, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Pencil } from "./pencil-ykgFqvfE.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as X } from "./x-D50sVOrZ.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
// src/components/PrivateChatForwarderPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var MEDIA_FILTER_OPTIONS = [
	{
		key: "text",
		labelId: "Teks",
		labelEn: "Text"
	},
	{
		key: "image",
		labelId: "Gambar",
		labelEn: "Image"
	},
	{
		key: "video",
		labelId: "Video",
		labelEn: "Video"
	},
	{
		key: "document",
		labelId: "Dokumen",
		labelEn: "Document"
	},
	{
		key: "audio",
		labelId: "Audio",
		labelEn: "Audio"
	},
	{
		key: "voiceNote",
		labelId: "Voice Note",
		labelEn: "Voice Note"
	},
	{
		key: "sticker",
		labelId: "Stiker",
		labelEn: "Sticker"
	}
];
var PrivateChatForwarderPanel = ({ language, isMock, sensorNomor, contacts, botInfo }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [joinedGroups, setJoinedGroups] = import_react.useState([]);
	const [loading, setLoading] = import_react.useState(() => !isMock);
	const [mutating, setMutating] = import_react.useState(false);
	const [testingDestId, setTestingDestId] = import_react.useState(null);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [pendingConfirm, setPendingConfirm] = import_react.useState(null);
	const [editingDestId, setEditingDestId] = import_react.useState(null);
	const [destLabel, setDestLabel] = import_react.useState("");
	const [destMode, setDestMode] = import_react.useState("OWNER");
	const [destTarget, setDestTarget] = import_react.useState("");
	const [excludeInput, setExcludeInput] = import_react.useState("");
	const loadData = import_react.useCallback(async () => {
		if (isMock) {
			setLoading(false);
			return;
		}
		setLoading(true);
		setErrorMsg(null);
		try {
			const [snap, groups] = await Promise.all([controlApiClient.getPrivateForwarder(), controlApiClient.listJoinedGroups().catch(() => [])]);
			setSnapshot(snap);
			setJoinedGroups(Array.isArray(groups) ? groups : []);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat konfigurasi Private Chat Forwarder.");
		} finally {
			setLoading(false);
		}
	}, [isMock]);
	import_react.useEffect(() => {
		loadData();
	}, [loadData, botInfo?.botId]);
	const handleToggleEnabled = async () => {
		if (!snapshot) return;
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.updatePrivateForwarder({ enabled: !snapshot.enabled });
			setSnapshot(next);
			setNoticeMsg(next.enabled ? "Penerusan Chat Pribadi diaktifkan untuk bot ini." : "Penerusan Chat Pribadi dinonaktifkan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status penerusan.");
		} finally {
			setMutating(false);
		}
	};
	const handleToggleMediaFilter = async (key) => {
		if (!snapshot) return;
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.updatePrivateForwarder({ mediaFilter: { [key]: !snapshot.mediaFilter[key] } });
			setSnapshot(next);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui filter media.");
		} finally {
			setMutating(false);
		}
	};
	const startEditDestination = (dest) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setEditingDestId(dest.id);
		setDestLabel(dest.label);
		setDestMode(dest.mode);
		setDestTarget(dest.mode === "OWNER" ? "" : dest.targetJid);
	};
	const cancelEditDestination = () => {
		setEditingDestId(null);
		setDestLabel("");
		setDestMode("OWNER");
		setDestTarget("");
	};
	const handleSaveDestination = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (destMode !== "OWNER" && !destTarget.trim()) {
			setErrorMsg(destMode === "GROUP" ? "Masukkan ID grup (@g.us) atau pilih dari daftar grup." : "Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).");
			return;
		}
		const existingDest = editingDestId ? snapshot?.destinations.find((d) => d.id === editingDestId) : void 0;
		setMutating(true);
		try {
			const next = await controlApiClient.upsertPrivateForwardDestination({
				id: editingDestId ?? void 0,
				label: destLabel.trim() || void 0,
				mode: destMode,
				targetJid: destMode === "OWNER" ? "" : destTarget.trim(),
				enabled: existingDest ? existingDest.enabled : true
			});
			setSnapshot(next);
			setNoticeMsg(editingDestId ? "Tujuan penerusan chat pribadi diperbarui." : "Tujuan penerusan chat pribadi ditambahkan.");
			cancelEditDestination();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : editingDestId ? "Gagal memperbarui tujuan penerusan." : "Gagal menambahkan tujuan penerusan.");
		} finally {
			setMutating(false);
		}
	};
	const handleToggleDestination = async (dest) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.upsertPrivateForwardDestination({
				id: dest.id,
				label: dest.label,
				mode: dest.mode,
				targetJid: dest.targetJid,
				enabled: !dest.enabled
			});
			setSnapshot(next);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status tujuan.");
		} finally {
			setMutating(false);
		}
	};
	const handleTestDestination = async (dest) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setTestingDestId(dest.id);
		try {
			const res = await controlApiClient.testPrivateForwardDestination(dest.id);
			setNoticeMsg(`Uji koneksi ke "${dest.label}" berhasil (${res.targetJid}).`);
			await loadData();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Uji koneksi gagal.");
		} finally {
			setTestingDestId(null);
		}
	};
	const handleAddExcludedDigit = async (e) => {
		e.preventDefault();
		if (!snapshot) return;
		const digits = excludeInput.replace(/\D/g, "");
		if (digits.length < 6) {
			setErrorMsg("Masukkan minimal 6 digit nomor untuk dikecualikan.");
			return;
		}
		if (snapshot.excludedDigits.includes(digits)) {
			setExcludeInput("");
			return;
		}
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.updatePrivateForwarder({ excludedDigits: [...snapshot.excludedDigits, digits] });
			setSnapshot(next);
			setExcludeInput("");
			setNoticeMsg(`Nomor ${formatPhoneWithSensor(digits, sensorNomor)} ditambahkan ke daftar pengecualian.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menambah pengecualian.");
		} finally {
			setMutating(false);
		}
	};
	const handleRemoveExcludedDigit = async (digits) => {
		if (!snapshot) return;
		setErrorMsg(null);
		setNoticeMsg(null);
		setMutating(true);
		try {
			const next = await controlApiClient.updatePrivateForwarder({ excludedDigits: snapshot.excludedDigits.filter((d) => d !== digits) });
			setSnapshot(next);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus pengecualian.");
		} finally {
			setMutating(false);
		}
	};
	const executeConfirmedDelete = async () => {
		if (!pendingConfirm) return;
		const act = pendingConfirm;
		setPendingConfirm(null);
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (act.kind === "destination") {
				const next = await controlApiClient.deletePrivateForwardDestination(act.id);
				setSnapshot(next);
				setNoticeMsg("Tujuan penerusan dihapus.");
			} else {
				const next = await controlApiClient.clearPrivateForwardLogs();
				setSnapshot(next);
				setNoticeMsg("Riwayat penerusan chat pribadi dibersihkan.");
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Operasi gagal.");
		} finally {
			setMutating(false);
		}
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Private Chat Forwarder"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Jalankan runtime Node.js lokal agar fitur Penerusan Chat Pribadi terhubung langsung dengan sesi WhatsApp bot." : "Start the local Node.js runtime to enable live Private Chat Forwarding on connected bots."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1 min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(Forward, { className: "h-4 w-4 text-[var(--md-primary)]" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
										children: "Private Chat Forwarder"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: ["Bot: ", snapshot?.botLabel || botInfo?.botLabel || "Bot Utama"]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: language === "id" ? "Meneruskan seluruh pesan pribadi 1-on-1 masuk beserta media aslinya (tanpa grup/status/broadcast) ke satu atau lebih tujuan tervalidasi, terisolasi per bot." : "Forwards all incoming 1-on-1 personal messages and original media (excluding groups, stories, broadcasts) to validated destinations, isolated per bot."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2 shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: loading || mutating,
								onClick: () => void loadData(),
								className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Muat Ulang" : "Reload" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: loading || mutating || !snapshot,
								onClick: () => void handleToggleEnabled(),
								className: `rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${snapshot?.enabled ? "bg-[var(--md-primary-container)] text-[var(--md-surface-dim)] hover:bg-[var(--md-primary-container)]/90" : "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110"}`,
								children: snapshot?.enabled ? "Penerusan AKTIF" : "Aktifkan Penerusan"
							})]
						})]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "break-words",
							children: errorMsg || noticeMsg
						})]
					}),
					loading && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Memuat pengaturan Penerusan Chat Pribadi..." })]
					}),
					snapshot && snapshot.enabled && snapshot.destinations.filter((d) => d.enabled).length === 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-4 w-4 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Penerusan aktif tetapi belum ada tujuan aktif. Tambahkan minimal satu tujuan di bawah (misalnya Pemilik Bot, Nomor WA, atau Grup) lalu uji koneksinya." })]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-5 lg:col-span-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: editingDestId ? "Edit Tujuan Penerusan" : "Tambah Tujuan Penerusan (Multi-Tujuan)"
								}), editingDestId && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: cancelEditDestination,
									className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Batal" })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleSaveDestination(e),
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs text-[var(--md-on-surface-variant)]",
										children: "Label Tujuan (Opsional)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: destLabel,
										onChange: (e) => setDestLabel(e.target.value),
										placeholder: "Misal: Nomor Owner 2 / Grup Log",
										className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs text-[var(--md-on-surface-variant)]",
										children: "Mode Tujuan"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: destMode,
										onChange: (e) => {
											const m = e.target.value;
											setDestMode(m);
											if (m === "OWNER") setDestTarget("");
										},
										className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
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
									})] }),
									destMode !== "OWNER" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs text-[var(--md-on-surface-variant)]",
												children: destMode === "GROUP" ? "ID Grup (@g.us)" : "Nomor WhatsApp Tujuan"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												value: destTarget,
												onChange: (e) => setDestTarget(e.target.value),
												placeholder: destMode === "GROUP" ? "120363xxxx@g.us atau group:xxxx" : "6281234567890",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
											}),
											destMode === "NUMBER" && contacts.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: "",
												onChange: (e) => {
													const c = contacts.find((x) => x.phoneNumber === e.target.value);
													if (c) {
														setDestTarget(c.phoneNumber);
														if (!destLabel) setDestLabel(c.name);
													}
												},
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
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
											}),
											destMode === "GROUP" && joinedGroups.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: "",
												onChange: (e) => {
													const g = joinedGroups.find((x) => x.groupId === e.target.value);
													if (g) {
														setDestTarget(g.transportJid || g.groupId);
														if (!destLabel) setDestLabel(g.subject);
													}
												},
												className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "",
													children: "-- Pilih dari grup WhatsApp terhubung --"
												}), joinedGroups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
													value: g.groupId,
													children: [
														g.subject,
														" (",
														g.size,
														" anggota)"
													]
												}, g.groupId))]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: mutating,
										className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: [editingDestId ? /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: editingDestId ? "Simpan Perubahan Tujuan" : "Tambah Tujuan Penerusan" })]
									})
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: "Filter Tipe Pesan & Media"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Media diteruskan dalam format aslinya beserta keterangan pengirim."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "grid grid-cols-2 gap-2 text-xs",
									children: MEDIA_FILTER_OPTIONS.map((opt) => {
										const checked = snapshot?.mediaFilter[opt.key] ?? true;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: `flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer ${checked ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-on-surface)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? opt.labelId : opt.labelEn }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked,
												disabled: mutating || !snapshot,
												onChange: () => void handleToggleMediaFilter(opt.key),
												className: "accent-[var(--md-primary)]"
											})]
										}, opt.key);
									})
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: [
										"Pengecualian Kontak (",
										snapshot?.excludedDigits.length ?? 0,
										")"
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleAddExcludedDigit(e),
									className: "flex gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: excludeInput,
										onChange: (e) => setExcludeInput(e.target.value),
										placeholder: "6281234567890",
										className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "submit",
										disabled: mutating,
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
										children: "Kecualikan"
									})]
								}),
								(snapshot?.excludedDigits ?? []).length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex flex-wrap gap-1.5",
									children: snapshot.excludedDigits.map((digits) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: formatPhoneWithSensor(digits, sensorNomor) }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: mutating,
											onClick: () => void handleRemoveExcludedDigit(digits),
											className: "text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80",
											"aria-label": `Hapus pengecualian ${digits}`,
											children: "×"
										})]
									}, digits))
								})
							]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-5 lg:col-span-7",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Daftar Tujuan Penerusan (",
									snapshot?.destinations.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: (snapshot?.destinations ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada tujuan penerusan terdaftar."
								}) : snapshot.destinations.map((dest) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: `flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between ${editingDestId === dest.id ? "bg-[var(--md-primary-container)]/10" : ""}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-display text-xs font-bold text-[var(--md-on-surface)]",
												children: dest.label
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
												children: dest.mode
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] break-all",
											children: dest.mode === "OWNER" ? "Otomatis mengarah ke chat pribadi pemilik bot" : dest.targetJid
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-1.5 shrink-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: mutating || testingDestId === dest.id,
												onClick: () => void handleTestDestination(dest),
												className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
												children: [testingDestId === dest.id ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-3 w-3 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Send, { className: "h-3 w-3 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Uji Koneksi" })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => void handleToggleDestination(dest),
												className: `rounded border px-2 py-1 font-mono text-[11px] font-semibold ${dest.enabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
												children: dest.enabled ? "ON" : "OFF"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => startEditDestination(dest),
												"aria-label": `Edit tujuan ${dest.label}`,
												title: "Edit Tujuan",
												className: "p-1.5 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => setPendingConfirm({
													kind: "destination",
													id: dest.id,
													label: dest.label
												}),
												"aria-label": `Hapus tujuan ${dest.label}`,
												className: "p-1.5 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
											})
										]
									})]
								}, dest.id))
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: "Pratinjau Format Pesan Penerusan"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
								className: "overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 font-mono text-[11px] leading-relaxed text-[var(--md-on-surface)]",
								children: `━━━━━━━━━━━━━━━━━━━━
📨 *CUYARA MESSAGE FORWARD*
━━━━━━━━━━━━━━━━━━━━

👤 *SENDER INFORMATION*
📱 Sender Number: \`+6281234567890\`

🎯 *RECIPIENT INFORMATION*
📱 Recipient Number: \`+628999000111\`

━━━━━━━━━━━━━━━━━━━━
💬 *MESSAGE CONTENT*
Contoh isi pesan masuk

━━━━━━━━━━━━━━━━━━━━
📎 *MEDIA INFORMATION*
Tidak ada lampiran media

🕒 *FORWARD INFORMATION*
🕒 Timestamp: ${formatIndonesianDateTimeWithZone(Date.now(), { timeZone: "Asia/Jakarta" })}

━━━━━━━━━━━━━━━━━━━━
⚡ *CUYARA CORE*`
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
							className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: [
										"Riwayat Penerusan Chat Pribadi (",
										snapshot?.logs.length ?? 0,
										")"
									]
								}), (snapshot?.logs.length ?? 0) > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({
										kind: "clearLogs",
										label: "seluruh riwayat penerusan chat pribadi"
									}),
									className: "text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: "Bersihkan Log"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-72 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: (snapshot?.logs ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada riwayat penerusan chat pribadi pada bot ini."
								}) : snapshot.logs.slice(0, 40).map((log) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "p-3 text-xs space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${log.status === "DELIVERED" ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : log.status === "FALLBACK_TEXT" ? "bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : log.status === "SKIPPED_LOOP" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]" : "bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]"}`,
													children: log.status
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[11px] text-[var(--md-primary)]",
													children: log.messageKind
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-semibold text-[var(--md-on-surface)]",
													children: log.senderLabel
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: ["→ ", log.destinationLabel]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: formatIndonesianDateTimeWithZone(log.timestampMs, { timeZone: "Asia/Jakarta" })
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: log.detail
									})]
								}, log.id))
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.kind === "clearLogs" ? "Bersihkan Riwayat Penerusan?" : "Hapus Tujuan Penerusan?",
				description: pendingConfirm ? `Konfirmasi penghapusan ${pendingConfirm.label}. Tindakan ini tidak dapat dibatalkan.` : "",
				confirmLabel: "Ya, Lanjutkan",
				cancelLabel: "Batal",
				busy: mutating,
				onConfirm: () => void executeConfirmedDelete(),
				onCancel: () => setPendingConfirm(null)
			})
		]
	});
};
export { PrivateChatForwarderPanel };
