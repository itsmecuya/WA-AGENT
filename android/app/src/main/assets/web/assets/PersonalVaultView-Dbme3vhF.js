import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { C as ConfirmActionModal, Mt as RotateCw, N as controlApiClient, cn as Download, dn as Copy, jt as Search, rn as FolderArchive, s as formatIndonesianDateTimeWithZone, sn as ExternalLink, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { t as Archive } from "./archive-B7-c8q6B.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as FileText } from "./file-text-BOaMTNd3.js";
import { t as HardDrive } from "./hard-drive-CK0LIoGr.js";
import { t as Image } from "./image-ozqALbc_.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Mic } from "./mic-D21iiafq.js";
import { t as Music } from "./music-Cx6rmwuQ.js";
import { t as Pencil } from "./pencil-ykgFqvfE.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as Star } from "./star-DzFoGrTI.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as Upload } from "./upload-vm91JJlE.js";
import { t as Video } from "./video-D7gE_fZ9.js";
import { t as X } from "./x-D50sVOrZ.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Link2 = createLucideIcon("link-2", [
	["path", {
		d: "M9 17H7A5 5 0 0 1 7 7h2",
		key: "8i5ue5"
	}],
	["path", {
		d: "M15 7h2a5 5 0 1 1 0 10h-2",
		key: "1b9ql8"
	}],
	["line", {
		x1: "8",
		x2: "16",
		y1: "12",
		y2: "12",
		key: "1jonct"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var StickyNote = createLucideIcon("sticky-note", [["path", {
	d: "M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z",
	key: "qazsjp"
}], ["path", {
	d: "M15 3v4a2 2 0 0 0 2 2h4",
	key: "40519r"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var UserCheck = createLucideIcon("user-check", [
	["path", {
		d: "m16 11 2 2 4-4",
		key: "9rsbq5"
	}],
	["path", {
		d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
		key: "1yyitq"
	}],
	["circle", {
		cx: "9",
		cy: "7",
		r: "4",
		key: "nufk8"
	}]
]);
// src/components/PersonalVaultView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ITEM_TYPE_OPTIONS = [
	{
		value: "ALL",
		label: "Semua Tipe"
	},
	{
		value: "TEXT",
		label: "Teks"
	},
	{
		value: "LINK",
		label: "Link"
	},
	{
		value: "IMAGE",
		label: "Gambar"
	},
	{
		value: "VIDEO",
		label: "Video"
	},
	{
		value: "DOCUMENT",
		label: "Dokumen"
	},
	{
		value: "AUDIO",
		label: "Audio"
	},
	{
		value: "VOICE_NOTE",
		label: "Voice Note"
	},
	{
		value: "STICKER",
		label: "Stiker"
	},
	{
		value: "CONTACT",
		label: "Kontak"
	}
];
function formatBytes(bytes) {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / 1048576).toFixed(2)} MB`;
}
function readFileAsBase64(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = String(reader.result || "");
			const comma = result.indexOf(",");
			resolve(comma >= 0 ? result.slice(comma + 1) : result);
		};
		reader.onerror = () => reject(/* @__PURE__ */ new Error("Gagal membaca file yang dipilih."));
		reader.readAsDataURL(file);
	});
}
function inferTypeFromMime(mimeType) {
	const m = mimeType.toLowerCase();
	if (m.startsWith("image/webp")) return "STICKER";
	if (m.startsWith("image/")) return "IMAGE";
	if (m.startsWith("video/")) return "VIDEO";
	if (m.startsWith("audio/ogg") || m.includes("opus")) return "VOICE_NOTE";
	if (m.startsWith("audio/")) return "AUDIO";
	return "DOCUMENT";
}
function renderItemTypeIcon(itemType) {
	switch (itemType) {
		case "IMAGE": return /* @__PURE__ */ import_jsx_runtime.jsx(Image, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" });
		case "VIDEO": return /* @__PURE__ */ import_jsx_runtime.jsx(Video, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" });
		case "DOCUMENT": return /* @__PURE__ */ import_jsx_runtime.jsx(FileText, { className: "h-3.5 w-3.5 text-[#38BDF8]" });
		case "AUDIO": return /* @__PURE__ */ import_jsx_runtime.jsx(Music, { className: "h-3.5 w-3.5 text-[#92400E] dark:text-[#FBBF24]" });
		case "VOICE_NOTE": return /* @__PURE__ */ import_jsx_runtime.jsx(Mic, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" });
		case "STICKER": return /* @__PURE__ */ import_jsx_runtime.jsx(StickyNote, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" });
		case "LINK": return /* @__PURE__ */ import_jsx_runtime.jsx(Link2, { className: "h-3.5 w-3.5 text-[#38BDF8]" });
		case "CONTACT": return /* @__PURE__ */ import_jsx_runtime.jsx(UserCheck, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" });
		default: return /* @__PURE__ */ import_jsx_runtime.jsx(Archive, { className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" });
	}
}
var PersonalVaultView = ({ language, isMock, botId = "default", sensorNomor }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(() => !isMock);
	const [mutating, setMutating] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [pendingConfirm, setPendingConfirm] = import_react.useState(null);
	const [searchQ, setSearchQ] = import_react.useState("");
	const [filterType, setFilterType] = import_react.useState("ALL");
	const [filterCategory, setFilterCategory] = import_react.useState("ALL");
	const [filterTag, setFilterTag] = import_react.useState("");
	const [filterSender, setFilterSender] = import_react.useState("");
	const [dateFromYmd, setDateFromYmd] = import_react.useState("");
	const [dateToYmd, setDateToYmd] = import_react.useState("");
	const [favoriteOnly, setFavoriteOnly] = import_react.useState(false);
	const [showAddForm, setShowAddForm] = import_react.useState(false);
	const [manualTitle, setManualTitle] = import_react.useState("");
	const [manualText, setManualText] = import_react.useState("");
	const [manualCategory, setManualCategory] = import_react.useState("Umum");
	const [manualTags, setManualTags] = import_react.useState("");
	const [manualNote, setManualNote] = import_react.useState("");
	const [manualFavorite, setManualFavorite] = import_react.useState(false);
	const [manualFile, setManualFile] = import_react.useState(null);
	const [editingItemId, setEditingItemId] = import_react.useState(null);
	const [editTitle, setEditTitle] = import_react.useState("");
	const [editCategory, setEditCategory] = import_react.useState("Umum");
	const [editTags, setEditTags] = import_react.useState("");
	const [editNote, setEditNote] = import_react.useState("");
	const loadData = import_react.useCallback(async () => {
		if (isMock) {
			setLoading(false);
			return;
		}
		setLoading(true);
		setErrorMsg(null);
		try {
			const snap = await controlApiClient.getPersonalVault({
				q: searchQ.trim() || void 0,
				itemType: filterType,
				category: filterCategory,
				tag: filterTag.trim() || void 0,
				sender: filterSender.trim() || void 0,
				favoriteOnly,
				dateFromYmd: dateFromYmd || void 0,
				dateToYmd: dateToYmd || void 0
			});
			setSnapshot(snap);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data Personal Vault.");
		} finally {
			setLoading(false);
		}
	}, [
		dateFromYmd,
		dateToYmd,
		favoriteOnly,
		filterCategory,
		filterSender,
		filterTag,
		filterType,
		isMock,
		searchQ
	]);
	import_react.useEffect(() => {
		loadData();
	}, [loadData, botId]);
	const handleFileSelected = async (file) => {
		if (!file) {
			setManualFile(null);
			return;
		}
		if (file.size > 0xf00000) {
			setErrorMsg("Ukuran unggahan manual dibatasi maksimal 15 MB per file dari dashboard.");
			return;
		}
		setErrorMsg(null);
		try {
			const base64 = await readFileAsBase64(file);
			const mime = file.type || "application/octet-stream";
			setManualFile({
				fileName: file.name,
				mimeType: mime,
				sizeBytes: file.size,
				mediaBase64: base64,
				inferredType: inferTypeFromMime(mime)
			});
			if (!manualTitle.trim()) setManualTitle(file.name);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membaca file.");
		}
	};
	const handleSaveManualItem = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!manualText.trim() && !manualFile) {
			setErrorMsg("Isi teks/tautan atau pilih file media/dokumen untuk disimpan.");
			return;
		}
		setMutating(true);
		try {
			const tags = manualTags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
			const isUrlOnly = !manualFile && /^https?:\/\/\S+$/i.test(manualText.trim());
			const res = await controlApiClient.saveManualVaultItem({
				itemType: manualFile ? manualFile.inferredType : isUrlOnly ? "LINK" : "TEXT",
				title: manualTitle.trim() || void 0,
				textContent: manualText.trim(),
				note: manualNote.trim(),
				category: manualCategory.trim() || "Umum",
				tags,
				favorite: manualFavorite,
				mediaBase64: manualFile?.mediaBase64,
				mimeType: manualFile?.mimeType,
				fileName: manualFile?.fileName
			});
			setSnapshot(res.snapshot);
			setManualTitle("");
			setManualText("");
			setManualTags("");
			setManualNote("");
			setManualFavorite(false);
			setManualFile(null);
			setShowAddForm(false);
			setNoticeMsg(`Item "${res.item.title}" disimpan secara lokal ke Personal Vault.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan item ke Personal Vault.");
		} finally {
			setMutating(false);
		}
	};
	const handleToggleFavorite = async (item) => {
		setMutating(true);
		setErrorMsg(null);
		try {
			await controlApiClient.updateVaultItem(item.id, { favorite: !item.favorite });
			await loadData();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui favorit.");
		} finally {
			setMutating(false);
		}
	};
	const startEditItem = (item) => {
		setEditingItemId(item.id);
		setEditTitle(item.title);
		setEditCategory(item.category || "Umum");
		setEditTags(item.tags.join(", "));
		setEditNote(item.note);
	};
	const handleSaveEditItem = async (itemId) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const tags = editTags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
			await controlApiClient.updateVaultItem(itemId, {
				title: editTitle.trim(),
				category: editCategory.trim() || "Umum",
				tags,
				note: editNote.trim()
			});
			setEditingItemId(null);
			setNoticeMsg("Metadata item Vault diperbarui.");
			await loadData();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui item Vault.");
		} finally {
			setMutating(false);
		}
	};
	const handleExportJson = async () => {
		setMutating(true);
		setErrorMsg(null);
		try {
			const jsonText = await controlApiClient.exportPersonalVaultJson();
			const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `cuyara-personal-vault-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			URL.revokeObjectURL(url);
			setNoticeMsg("Ekspor JSON Personal Vault berhasil diunduh.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengekspor JSON.");
		} finally {
			setMutating(false);
		}
	};
	const handleCopyText = async (text, label) => {
		try {
			await navigator.clipboard.writeText(text);
			setNoticeMsg(`${label} disalin ke clipboard.`);
		} catch {
			setErrorMsg("Clipboard tidak tersedia di konteks browser ini.");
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
			if (act.kind === "deleteItem") {
				const res = await controlApiClient.deleteVaultItem(act.id);
				setSnapshot(res.snapshot);
				setNoticeMsg(`Item "${act.label}" dihapus permanen dari penyimpanan lokal.`);
			} else {
				const res = await controlApiClient.clearPersonalVault();
				setSnapshot(res.snapshot);
				setNoticeMsg(`${res.cleared} item Personal Vault dibersihkan permanen.`);
			}
			await loadData();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Penghapusan gagal.");
		} finally {
			setMutating(false);
		}
	};
	const resetFilters = () => {
		setSearchQ("");
		setFilterType("ALL");
		setFilterCategory("ALL");
		setFilterTag("");
		setFilterSender("");
		setDateFromYmd("");
		setDateToYmd("");
		setFavoriteOnly(false);
	};
	const totalBytes = snapshot?.stats.totalBytes ?? 0;
	const quotaBytes = snapshot?.stats.quotaBytes ?? 536870912;
	const usagePercent = Math.min(100, Math.round(totalBytes / Math.max(1, quotaBytes) * 100));
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Personal Vault / Save Anything"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Jalankan runtime Node.js lokal untuk menyimpan teks, media asli WhatsApp (#save), link, kontak, dan dokumen secara lokal." : "Start the local Node.js runtime to store text, original WhatsApp media (#save), links, contacts, and documents locally."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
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
									/* @__PURE__ */ import_jsx_runtime.jsx(FolderArchive, { className: "h-4 w-4 text-[var(--md-primary)]" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
										children: "Personal Vault / Save Anything"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
										children: "Penyimpanan Lokal Perangkat · Tanpa Gemini Key"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: language === "id" ? "Reply pesan atau media di WhatsApp lalu ketik #save untuk mengarsipkan teks, foto, video, dokumen, audio, voice note, stiker, link, dan kontak secara lokal." : "Reply to any WhatsApp message or media with #save to archive text, images, videos, documents, audio, voice notes, stickers, links, and contacts locally."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2 shrink-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setShowAddForm((prev) => !prev),
									className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: showAddForm ? "Tutup Form" : "Simpan Manual" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: mutating || (snapshot?.stats.totalItems ?? 0) === 0,
									onClick: () => void handleExportJson(),
									className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Export JSON" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: loading || mutating,
									onClick: () => void loadData(),
									className: "inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Muat Ulang" })]
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-3 md:grid-cols-12 items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-5 space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 font-medium text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(HardDrive, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), "Kapasitas Media Vault Lokal"]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											formatBytes(totalBytes),
											" / ",
											formatBytes(quotaBytes),
											" (",
											usagePercent,
											"%)"
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-high)]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "h-full bg-[var(--md-primary-container)] transition-all",
										style: { width: `${Math.max(usagePercent, totalBytes > 0 ? 2 : 0)}%` }
									})
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[var(--md-on-surface)]",
										children: [
											"Total: ",
											snapshot?.stats.totalItems ?? 0,
											" item"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[#92400E] dark:text-[#FBBF24]",
										children: ["Favorit: ", snapshot?.stats.favoritesCount ?? 0]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono",
										children: ["Kategori: ", snapshot?.categories.length ?? 0]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "md:col-span-2 flex justify-end",
								children: (snapshot?.stats.totalItems ?? 0) > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({
										kind: "clearAll",
										count: snapshot?.stats.totalItems ?? 0
									}),
									className: "text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: "Kosongkan Vault"
								})
							})
						]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "break-words",
							children: errorMsg || noticeMsg
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[11px] text-[var(--md-on-surface-variant)]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Perintah WhatsApp:" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
								children: "Reply pesan + #save"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
								children: "#save #tag catatan penting"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
								children: "#vault cari kata"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
								children: "#vault fav"
							})
						]
					})
				]
			}),
			showAddForm && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-surface-container)] p-5 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
						children: "Simpan Item Baru ke Personal Vault"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setShowAddForm(false),
						className: "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-4 w-4" })
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSaveManualItem(e),
					className: "grid gap-3 sm:grid-cols-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							className: "block text-xs text-[var(--md-on-surface-variant)]",
							children: "Judul (Opsional)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: manualTitle,
							onChange: (e) => setManualTitle(e.target.value),
							placeholder: "Judul singkat item...",
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							className: "block text-xs text-[var(--md-on-surface-variant)]",
							children: "Kategori"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: manualCategory,
							onChange: (e) => setManualCategory(e.target.value),
							placeholder: "Umum / Kerja / Referensi / Pribadi",
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "sm:col-span-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs text-[var(--md-on-surface-variant)]",
								children: "Isi Teks atau Tautan (URL)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 3,
								value: manualText,
								onChange: (e) => setManualText(e.target.value),
								placeholder: "Tempel catatan, alamat web, nomor rekening, atau keterangan file...",
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							className: "block text-xs text-[var(--md-on-surface-variant)]",
							children: "Tag (pisahkan dengan koma)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: manualTags,
							onChange: (e) => setManualTags(e.target.value),
							placeholder: "penting, invoice, referensi",
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							className: "block text-xs text-[var(--md-on-surface-variant)]",
							children: "Catatan Pribadi (Opsional)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: manualNote,
							onChange: (e) => setManualNote(e.target.value),
							placeholder: "Keterangan tambahan untuk pencarian...",
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: manualFile ? "Ganti File" : "Pilih Media / Dokumen (Maks 15 MB)" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											className: "hidden",
											onChange: (e) => void handleFileSelected(e.target.files?.[0] ?? null)
										})
									]
								}), manualFile && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-mono text-[11px] text-[var(--md-primary)]",
									children: [
										manualFile.fileName,
										" (",
										formatBytes(manualFile.sizeBytes),
										")"
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "inline-flex items-center gap-2 text-xs text-[var(--md-on-surface)] cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: manualFavorite,
									onChange: (e) => setManualFavorite(e.target.checked),
									className: "accent-[var(--md-primary)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Tandai sebagai Favorit" })]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "sm:col-span-2 flex justify-end gap-2",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "submit",
								disabled: mutating,
								className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simpan ke Vault Lokal" })]
							})
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "relative lg:col-span-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: searchQ,
								onChange: (e) => setSearchQ(e.target.value),
								placeholder: "Cari teks, catatan, link, nama file, pengirim...",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] pl-8 pr-3 py-2 text-xs text-[var(--md-on-surface)]"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "lg:col-span-2",
							children: /* @__PURE__ */ import_jsx_runtime.jsx("select", {
								value: filterType,
								onChange: (e) => setFilterType(e.target.value),
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
								children: ITEM_TYPE_OPTIONS.map((opt) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: opt.value,
									children: opt.label
								}, opt.value))
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "lg:col-span-2",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
								value: filterCategory,
								onChange: (e) => setFilterCategory(e.target.value),
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: "ALL",
									children: "Semua Kategori"
								}), (snapshot?.categories ?? []).map((cat) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: cat,
									children: cat
								}, cat))]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "lg:col-span-2",
							children: /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: filterTag,
								onChange: (e) => setFilterTag(e.target.value),
								placeholder: "Filter tag...",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "lg:col-span-2 flex items-center gap-1.5",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setFavoriteOnly((v) => !v),
								className: `inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium ${favoriteOnly ? "border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Star, { className: `h-3.5 w-3.5 ${favoriteOnly ? "fill-[#FBBF24]" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Favorit" })]
							})
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2.5 text-xs",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: filterSender,
							onChange: (e) => setFilterSender(e.target.value),
							placeholder: "Filter pengirim / nomor...",
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Dari:" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "date",
									value: dateFromYmd,
									onChange: (e) => setDateFromYmd(e.target.value),
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "s/d" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "date",
									value: dateToYmd,
									onChange: (e) => setDateToYmd(e.target.value),
									className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
								})
							]
						}),
						(searchQ || filterType !== "ALL" || filterCategory !== "ALL" || filterTag || filterSender || dateFromYmd || dateToYmd || favoriteOnly) && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: resetFilters,
							className: "text-[11px] text-[var(--md-primary)] hover:underline",
							children: "Reset Filter"
						})
					]
				})]
			}),
			loading ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 text-xs text-[var(--md-on-surface-variant)]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Memuat item Personal Vault..." })]
			}) : (snapshot?.items ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-8 text-center space-y-2",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(FolderArchive, { className: "mx-auto h-7 w-7 text-[var(--md-on-surface-variant)]" }),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-sm font-semibold text-[var(--md-on-surface)]",
						children: "Belum ada item tersimpan yang cocok"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: [
							"Reply pesan/media apa pun di WhatsApp lalu ketik",
							" ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#save"
							}),
							", atau tekan tombol",
							" ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Simpan Manual" }),
							" di atas."
						]
					})
				]
			}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "grid gap-4 md:grid-cols-2",
				children: snapshot.items.map((item) => {
					const mediaUrl = item.media ? controlApiClient.getVaultItemFileUrl(item.id, false) : "";
					const downloadUrl = item.media ? controlApiClient.getVaultItemFileUrl(item.id, true) : "";
					const isEditing = editingItemId === item.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
						className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												renderItemTypeIcon(item.itemType),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
													children: item.itemType
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]",
													children: item.category
												}),
												item.tags.map((tag) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													onClick: () => setFilterTag(tag),
													className: "rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25",
													children: ["#", tag]
												}, tag))
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("h4", {
											className: "font-display text-sm font-bold text-[var(--md-on-surface)] break-words",
											children: item.title
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1 shrink-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => void handleToggleFavorite(item),
												"aria-label": "Toggle favorit",
												className: "p-1 text-[var(--md-on-surface-variant)] hover:text-[#92400E] dark:hover:text-[#FBBF24]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Star, { className: `h-4 w-4 ${item.favorite ? "fill-[#FBBF24] text-[#92400E] dark:text-[#FBBF24]" : ""}` })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => isEditing ? setEditingItemId(null) : startEditItem(item),
												"aria-label": "Edit item",
												className: "p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => setPendingConfirm({
													kind: "deleteItem",
													id: item.id,
													label: item.title
												}),
												"aria-label": "Hapus item",
												className: "p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
											})
										]
									})]
								}),
								isEditing ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] p-3 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: editTitle,
											onChange: (e) => setEditTitle(e.target.value),
											placeholder: "Judul",
											className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid grid-cols-2 gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: editCategory,
												onChange: (e) => setEditCategory(e.target.value),
												placeholder: "Kategori",
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: editTags,
												onChange: (e) => setEditTags(e.target.value),
												placeholder: "Tag (koma)",
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: editNote,
											onChange: (e) => setEditNote(e.target.value),
											placeholder: "Catatan pribadi...",
											className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-end gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setEditingItemId(null),
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Batal"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: mutating,
												onClick: () => void handleSaveEditItem(item.id),
												className: "rounded bg-[var(--md-primary-container)] px-3 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110",
												children: "Simpan"
											})]
										})
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [item.textContent && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)] whitespace-pre-wrap break-words max-h-40 overflow-y-auto",
									children: item.textContent
								}), item.note && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "rounded bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] text-[#92400E] dark:text-[#FBBF24]",
									children: ["Catatan: ", item.note]
								})] }),
								item.links.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "space-y-1",
									children: item.links.map((url) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
											href: url,
											target: "_blank",
											rel: "noopener noreferrer",
											className: "inline-flex min-w-0 items-center gap-1.5 text-[#38BDF8] hover:underline truncate",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "h-3 w-3 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "truncate",
												children: url
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => void handleCopyText(url, "Link"),
											className: "shrink-0 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
											"aria-label": "Salin URL",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3 w-3" })
										})]
									}, url))
								}),
								item.contactInfo && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[var(--md-primary)]",
										children: ["Kontak: ", item.contactInfo.displayName]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: item.contactInfo.phoneNumbers.length > 0 ? item.contactInfo.phoneNumbers.map((p) => formatPhoneWithSensor(p, sensorNomor)).join(", ") : "Tidak ada nomor tercantum"
									})]
								}),
								item.media && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5",
									children: [
										(item.itemType === "IMAGE" || item.itemType === "STICKER") && /* @__PURE__ */ import_jsx_runtime.jsx("img", {
											src: mediaUrl,
											alt: item.media.fileName,
											loading: "lazy",
											className: "max-h-56 w-auto rounded object-contain mx-auto"
										}),
										item.itemType === "VIDEO" && /* @__PURE__ */ import_jsx_runtime.jsx("video", {
											src: mediaUrl,
											controls: true,
											preload: "metadata",
											className: "max-h-56 w-full rounded"
										}),
										(item.itemType === "AUDIO" || item.itemType === "VOICE_NOTE") && /* @__PURE__ */ import_jsx_runtime.jsx("audio", {
											src: mediaUrl,
											controls: true,
											className: "w-full"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2 text-[11px]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "truncate font-mono text-[var(--md-on-surface)]",
													children: item.media.fileName
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: [
														item.media.mimeType,
														" · ",
														formatBytes(item.media.sizeBytes)
													]
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
												href: downloadUrl,
												download: item.media.fileName,
												className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Unduh Asli" })]
											})]
										})
									]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("footer", {
							className: "flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-2.5 text-[11px] text-[var(--md-on-surface-variant)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								"Dari: ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: item.senderName
								}),
								item.senderNumber ? ` (${formatPhoneWithSensor(item.senderNumber, sensorNomor)})` : "",
								" · ",
								item.sourceChatType
							] }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono",
								children: formatIndonesianDateTimeWithZone(item.originalTimestampMs || item.savedAtMs, { timeZone: "Asia/Jakarta" })
							})]
						})]
					}, item.id);
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.kind === "clearAll" ? "Kosongkan Seluruh Personal Vault?" : "Hapus Item Personal Vault?",
				description: pendingConfirm?.kind === "clearAll" ? `Semua ${pendingConfirm.count} item dan file media lokal di Personal Vault akan dihapus permanen.` : pendingConfirm ? `Item "${pendingConfirm.label}" beserta file media lokalnya (jika ada) akan dihapus permanen.` : "",
				confirmLabel: "Ya, Hapus Permanen",
				cancelLabel: "Batal",
				busy: mutating,
				onConfirm: () => void executeConfirmedDelete(),
				onCancel: () => setPendingConfirm(null)
			})
		]
	});
};
export { PersonalVaultView };
