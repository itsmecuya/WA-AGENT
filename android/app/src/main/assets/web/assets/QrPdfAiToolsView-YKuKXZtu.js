import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { n as buildAuthenticatedMediaUrl } from "./apiBase-BYb2wMRv.js";
import { At as Send, N as controlApiClient, Nt as RotateCcw, Qt as Globe, St as Sparkles, Yt as KeyRound, cn as Download, dn as Copy, in as FilePlus2, sn as ExternalLink } from "./index-C9LcbYVl.js";
import { t as areSameGroupIdentity } from "./groupIdentity-Dbce-jhf.js";
import { t as ArrowDown } from "./arrow-down-DzbRPQKH.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as QrCode } from "./qr-code-C7CT17JT.js";
import { t as Share2 } from "./share-2-MZtnKLQF.js";
import { t as Shield } from "./shield-B-Hv5zUu.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as Upload } from "./upload-vm91JJlE.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ArrowUp = createLucideIcon("arrow-up", [["path", {
	d: "m5 12 7-7 7 7",
	key: "hav0vg"
}], ["path", {
	d: "M12 19V5",
	key: "x0mq9r"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Film = createLucideIcon("film", [
	["rect", {
		width: "18",
		height: "18",
		x: "3",
		y: "3",
		rx: "2",
		key: "afitv7"
	}],
	["path", {
		d: "M7 3v18",
		key: "bbkbws"
	}],
	["path", {
		d: "M3 7.5h4",
		key: "zfgn84"
	}],
	["path", {
		d: "M3 12h18",
		key: "1i2n21"
	}],
	["path", {
		d: "M3 16.5h4",
		key: "1230mu"
	}],
	["path", {
		d: "M17 3v18",
		key: "in4fa5"
	}],
	["path", {
		d: "M17 7.5h4",
		key: "myr1c1"
	}],
	["path", {
		d: "M17 16.5h4",
		key: "go4c1d"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Volume2 = createLucideIcon("volume-2", [
	["path", {
		d: "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
		key: "uqj9uw"
	}],
	["path", {
		d: "M16 9a5 5 0 0 1 0 6",
		key: "1q6k2b"
	}],
	["path", {
		d: "M19.364 18.364a9 9 0 0 0 0-12.728",
		key: "ijwkga"
	}]
]);
// src/components/QrPdfAiToolsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function readFileAsBase64(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = String(reader.result || "");
			const comma = result.indexOf(",");
			resolve(comma >= 0 ? result.slice(comma + 1) : result);
		};
		reader.onerror = () => reject(/* @__PURE__ */ new Error("Gagal membaca file."));
		reader.readAsDataURL(file);
	});
}
var QrPdfAiToolsView = ({ language, isMock, initialTab }) => {
	const [tab, setTab] = import_react.useState(initialTab ?? "qr");
	import_react.useEffect(() => {
		if (initialTab) setTab(initialTab);
	}, [initialTab]);
	const [qrRecords, setQrRecords] = import_react.useState([]);
	const [pdfRecords, setPdfRecords] = import_react.useState([]);
	const [groupSettings, setGroupSettings] = import_react.useState(null);
	const [joinedGroups, setJoinedGroups] = import_react.useState([]);
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [qrMode, setQrMode] = import_react.useState("TEXT");
	const [qrText, setQrText] = import_react.useState("https://github.com/itsmecuya/CUYARA-Core");
	const [qrWidth, setQrWidth] = import_react.useState(512);
	const [qrFg, setQrFg] = import_react.useState("#030303");
	const [qrBg, setQrBg] = import_react.useState("#FFFFFF");
	const [qrFormat, setQrFormat] = import_react.useState("png");
	const [qrMediaFile, setQrMediaFile] = import_react.useState(null);
	const [latestQr, setLatestQr] = import_react.useState(null);
	const [hostingSettings, setHostingSettings] = import_react.useState(null);
	const [hostingProvider, setHostingProvider] = import_react.useState("zass-cdn");
	const [hostingUploadUrl, setHostingUploadUrl] = import_react.useState("https://cdn.zass.in/upload");
	const [hostingFieldName, setHostingFieldName] = import_react.useState("file");
	const [hostingAuthHeader, setHostingAuthHeader] = import_react.useState("Authorization");
	const [hostingApiKey, setHostingApiKey] = import_react.useState("");
	const [hostingTimeoutMs, setHostingTimeoutMs] = import_react.useState(15e3);
	const [hostingMaxRetries, setHostingMaxRetries] = import_react.useState(2);
	const [hostingDedupTtlMinutes, setHostingDedupTtlMinutes] = import_react.useState(1440);
	const [qrForceReupload, setQrForceReupload] = import_react.useState(false);
	const [showHostingConfig, setShowHostingConfig] = import_react.useState(false);
	const [pdfSourceMode, setPdfSourceMode] = import_react.useState("IMAGES");
	const [pdfTitle, setPdfTitle] = import_react.useState("CUYARA Scan Document");
	const [pdfPageSize, setPdfPageSize] = import_react.useState("A4");
	const [pdfOrientation, setPdfOrientation] = import_react.useState("PORTRAIT");
	const [pdfMargin, setPdfMargin] = import_react.useState(24);
	const [pdfImages, setPdfImages] = import_react.useState([]);
	const [pdfDocumentFile, setPdfDocumentFile] = import_react.useState(null);
	const [aiSettings, setAiSettings] = import_react.useState(null);
	const [aiProviderTab, setAiProviderTab] = import_react.useState("gemini");
	const [aiEnabled, setAiEnabled] = import_react.useState(false);
	const [aiSystemPrompt, setAiSystemPrompt] = import_react.useState("");
	const [aiModelInput, setAiModelInput] = import_react.useState("gemini-4-hydrogen");
	const [aiBaseUrlInput, setAiBaseUrlInput] = import_react.useState("");
	const [aiApiKeyInput, setAiApiKeyInput] = import_react.useState("");
	const [aiTestResult, setAiTestResult] = import_react.useState(null);
	const [confirmDeleteKey, setConfirmDeleteKey] = import_react.useState(false);
	const [confirmResetAi, setConfirmResetAi] = import_react.useState(false);
	const [aiMode, setAiMode] = import_react.useState("DRAFT_REPLY");
	const [aiPrompt, setAiPrompt] = import_react.useState("");
	const [aiResponse, setAiResponse] = import_react.useState(null);
	const [saRecords, setSaRecords] = import_react.useState([]);
	const [latestSa, setLatestSa] = import_react.useState(null);
	const [saTitle, setSaTitle] = import_react.useState("CUYARA Sticker Audio");
	const [saVisual, setSaVisual] = import_react.useState(null);
	const [saAudioSource, setSaAudioSource] = import_react.useState("FILE");
	const [saAudioFile, setSaAudioFile] = import_react.useState(null);
	const [saAudioUrl, setSaAudioUrl] = import_react.useState("");
	const [saAspectRatio, setSaAspectRatio] = import_react.useState("1:1");
	const [saQuality, setSaQuality] = import_react.useState("STANDARD");
	const [saDurationSec, setSaDurationSec] = import_react.useState(15);
	const [saSendTarget, setSaSendTarget] = import_react.useState("");
	const [saProgressNote, setSaProgressNote] = import_react.useState(null);
	const hydrateAi = import_react.useCallback((next, selectProvider) => {
		setAiSettings(next);
		const chosen = selectProvider ?? next.activeProvider;
		setAiProviderTab(chosen);
		setAiEnabled(next.enabled);
		setAiSystemPrompt(next.systemPrompt);
		const prov = next.providers[chosen];
		setAiModelInput(prov?.model ?? "gemini-4-hydrogen");
		setAiBaseUrlInput(prov?.baseUrl ?? "");
	}, []);
	const hydrateHosting = import_react.useCallback((next) => {
		setHostingSettings(next);
		setHostingProvider(next.providerId);
		setHostingUploadUrl(next.uploadUrl);
		setHostingFieldName(next.fieldName);
		setHostingAuthHeader(next.authHeaderName);
		setHostingTimeoutMs(next.timeoutMs);
		setHostingMaxRetries(next.maxRetries);
		setHostingDedupTtlMinutes(typeof next.dedupTtlMs === "number" && Number.isFinite(next.dedupTtlMs) ? Math.max(0, Math.round(next.dedupTtlMs / 6e4)) : 1440);
	}, []);
	const loadAll = import_react.useCallback(async () => {
		if (isMock) return;
		try {
			const [qrs, pdfs, grp, sas, ai, groups, hosting] = await Promise.all([
				controlApiClient.listQrRecords(),
				controlApiClient.listPdfRecords(),
				controlApiClient.getGroupSettings(),
				controlApiClient.listStickerAudioRecords().catch(() => []),
				controlApiClient.getAiSettings().catch(() => null),
				controlApiClient.listJoinedGroups().catch(() => []),
				controlApiClient.getQrHostingSettings().catch(() => null)
			]);
			setQrRecords(qrs);
			setPdfRecords(pdfs);
			setGroupSettings(grp);
			setSaRecords(sas);
			setJoinedGroups(Array.isArray(groups) ? groups : []);
			if (qrs[0]) setLatestQr(qrs[0]);
			if (sas[0]) setLatestSa(sas[0]);
			if (ai) hydrateAi(ai);
			if (hosting) hydrateHosting(hosting);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat alat QR/PDF/Media.");
		}
	}, [
		isMock,
		hydrateAi,
		hydrateHosting
	]);
	import_react.useEffect(() => {
		loadAll();
	}, [loadAll]);
	const handleGenerateQr = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (qrMode === "TEXT") {
				const rec = await controlApiClient.generateQrFromText({
					content: qrText,
					widthPx: qrWidth,
					fgColor: qrFg,
					bgColor: qrBg,
					format: qrFormat
				});
				setLatestQr(rec);
				setQrRecords((prev) => [rec, ...prev]);
				setNoticeMsg("QR Code berhasil dibuat.");
			} else {
				if (!qrMediaFile) throw new Error("Pilih file gambar (JPG, PNG, WebP, GIF, BMP, AVIF) terlebih dahulu.");
				const res = await controlApiClient.generateQrForMedia({
					fileName: qrMediaFile.fileName,
					mimeType: qrMediaFile.mimeType,
					mediaBase64: qrMediaFile.mediaBase64,
					widthPx: qrWidth,
					fgColor: qrFg,
					bgColor: qrBg,
					format: qrFormat,
					forceReupload: qrForceReupload
				});
				setLatestQr(res.record);
				setQrRecords((prev) => [res.record, ...prev]);
				setNoticeMsg(res.record.deduplicated ? `URL gambar tersedia dari cache (deduplicated) & QR siap: ${res.mediaUrl}` : `Gambar diunggah (${res.record.detectedFormat || "IMAGE"}) & QR Code dibuat: ${res.mediaUrl}`);
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat QR Code.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveHostingSettings = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const updated = await controlApiClient.updateQrHostingSettings({
				provider: hostingProvider,
				uploadUrl: hostingUploadUrl.trim(),
				fieldName: hostingFieldName.trim(),
				authHeaderName: hostingAuthHeader.trim(),
				apiKey: hostingApiKey.trim() || void 0,
				timeoutMs: hostingTimeoutMs,
				maxRetries: hostingMaxRetries,
				dedupTtlMs: Math.max(0, Math.round(hostingDedupTtlMinutes)) * 6e4
			});
			setHostingApiKey("");
			hydrateHosting(updated);
			setNoticeMsg("Konfigurasi provider image hosting tersimpan aman.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi image hosting.");
		} finally {
			setBusy(false);
		}
	};
	const handleCopyHostedUrl = async (urlToCopy) => {
		try {
			await navigator.clipboard.writeText(urlToCopy);
			setNoticeMsg("URL gambar hosting disalin ke clipboard.");
		} catch {
			setErrorMsg("Clipboard tidak tersedia pada browser ini.");
		}
	};
	const handleShareQrResult = async (record) => {
		const shareUrl = record.hostedUrl || record.targetUrl || record.contentPreview;
		const shareText = record.hostedUrl ? `CUYARA QR Image Hosting\nFile: ${record.originalFileName || record.fileName}\nURL: ${record.hostedUrl}` : `CUYARA QR Code: ${shareUrl}`;
		try {
			if (typeof navigator.share === "function") {
				await navigator.share({
					title: record.originalFileName || record.fileName,
					text: shareText,
					url: /^https?:\/\//i.test(shareUrl) ? shareUrl : void 0
				});
				setNoticeMsg("Hasil QR berhasil dibagikan.");
				return;
			}
			await navigator.clipboard.writeText(shareText);
			setNoticeMsg("Info hasil QR & URL disalin ke clipboard untuk dibagikan.");
		} catch (err) {
			if (err instanceof Error && err.name === "AbortError") return;
			setErrorMsg("Gagal membagikan hasil QR.");
		}
	};
	const handlePickPdfImages = async (e) => {
		const files = Array.from(e.target.files ?? []);
		if (files.length === 0) return;
		const loaded = [];
		for (const file of files) {
			const b64 = await readFileAsBase64(file);
			loaded.push({
				fileName: file.name,
				mimeType: file.type || "image/png",
				dataBase64: b64,
				previewUrl: URL.createObjectURL(file)
			});
		}
		setPdfImages((prev) => [...prev, ...loaded].slice(0, 30));
	};
	const movePdfImage = (index, delta) => {
		setPdfImages((prev) => {
			const nextIndex = index + delta;
			if (nextIndex < 0 || nextIndex >= prev.length) return prev;
			const copy = [...prev];
			const [item] = copy.splice(index, 1);
			copy.splice(nextIndex, 0, item);
			return copy;
		});
	};
	const handleGeneratePdf = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (pdfSourceMode === "DOCUMENT") {
				if (!pdfDocumentFile) throw new Error("Pilih file dokumen (.docx, .xlsx, .xls, .txt, .csv, atau .md) terlebih dahulu.");
				const record = await controlApiClient.generatePdfFromDocument({
					fileName: pdfDocumentFile.fileName,
					mimeType: pdfDocumentFile.mimeType,
					dataBase64: pdfDocumentFile.dataBase64,
					title: pdfTitle,
					pageSize: pdfPageSize,
					orientation: pdfOrientation,
					marginPt: pdfMargin
				});
				setPdfRecords((prev) => [record, ...prev]);
				setNoticeMsg(`Dokumen dikonversi ke PDF: ${record.fileName} (${record.pageCount} halaman).`);
			} else {
				const record = await controlApiClient.generatePdfFromImages({
					title: pdfTitle,
					pageSize: pdfPageSize,
					orientation: pdfOrientation,
					marginPt: pdfMargin,
					images: pdfImages.map((img) => ({
						fileName: img.fileName,
						mimeType: img.mimeType,
						dataBase64: img.dataBase64
					}))
				});
				setPdfRecords((prev) => [record, ...prev]);
				setNoticeMsg(`PDF dibuat: ${record.fileName} (${record.pageCount} halaman).`);
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat PDF.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveGroup = async (e) => {
		e.preventDefault();
		if (!groupSettings) return;
		setBusy(true);
		setErrorMsg(null);
		try {
			const updated = await controlApiClient.updateGroupSettings(groupSettings);
			setGroupSettings(updated);
			setNoticeMsg("Pengaturan Group Protection tersimpan & sinkron dengan #antispam/#antilink/#welcome/#goodbye.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan grup.");
		} finally {
			setBusy(false);
		}
	};
	const handleSwitchAiProviderTab = (provider) => {
		setAiProviderTab(provider);
		setAiApiKeyInput("");
		setAiTestResult(null);
		setConfirmDeleteKey(false);
		setConfirmResetAi(false);
		if (aiSettings) {
			const prov = aiSettings.providers[provider];
			setAiModelInput(prov?.model ?? "");
			setAiBaseUrlInput(prov?.baseUrl ?? "");
		}
	};
	const handleSaveAiProvider = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const updated = await controlApiClient.updateAiSettings({
				activeProvider: aiProviderTab,
				enabled: aiEnabled,
				systemPrompt: aiSystemPrompt,
				provider: aiProviderTab,
				model: aiModelInput.trim() || void 0,
				baseUrl: aiProviderTab === "custom" ? aiBaseUrlInput.trim() : void 0,
				apiKey: aiApiKeyInput.trim() || void 0
			});
			setAiApiKeyInput("");
			hydrateAi(updated, aiProviderTab);
			setNoticeMsg(`Pengaturan AI Provider (${aiProviderTab}) tersimpan terenkripsi AES-256-GCM.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan AI Provider.");
		} finally {
			setBusy(false);
		}
	};
	const handleTestAiProvider = async () => {
		setBusy(true);
		setErrorMsg(null);
		setAiTestResult(null);
		try {
			const res = await controlApiClient.testAiConnection(aiProviderTab);
			setAiTestResult(res);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menguji koneksi AI.");
		} finally {
			setBusy(false);
		}
	};
	const handleDeleteAiKey = async () => {
		if (!confirmDeleteKey) {
			setConfirmDeleteKey(true);
			setConfirmResetAi(false);
			return;
		}
		setBusy(true);
		setErrorMsg(null);
		try {
			const updated = await controlApiClient.deleteAiProviderKey(aiProviderTab);
			setAiApiKeyInput("");
			setAiTestResult(null);
			setConfirmDeleteKey(false);
			hydrateAi(updated, aiProviderTab);
			setNoticeMsg(`API key untuk provider ${aiProviderTab} dihapus.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus API key.");
		} finally {
			setBusy(false);
		}
	};
	const handleResetAi = async () => {
		if (!confirmResetAi) {
			setConfirmResetAi(true);
			setConfirmDeleteKey(false);
			return;
		}
		setBusy(true);
		setErrorMsg(null);
		try {
			const updated = await controlApiClient.resetAiSettings();
			setAiApiKeyInput("");
			setAiTestResult(null);
			setConfirmResetAi(false);
			hydrateAi(updated);
			setNoticeMsg("Seluruh pengaturan AI direset ke default.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mereset pengaturan AI.");
		} finally {
			setBusy(false);
		}
	};
	const handleRunAi = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.runAiAssist({
				mode: aiMode,
				promptText: aiPrompt,
				language
			});
			setAiResponse(res);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memproses AI Assistant.");
		} finally {
			setBusy(false);
		}
	};
	const handleComposeStickerAudio = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		setSaProgressNote("Memvalidasi file visual/audio & menggabungkan MP4 via FFmpeg...");
		try {
			if (!saVisual) throw new Error("Pilih gambar, stiker WebP, atau video visual terlebih dahulu.");
			const audioMode = saAudioSource === "KEEP" ? "KEEP" : "REPLACE";
			if (audioMode === "REPLACE" && saAudioSource === "FILE" && !saAudioFile) throw new Error("Pilih file audio (MP3/OGG/WAV/M4A) atau beralih ke URL Audio.");
			if (audioMode === "REPLACE" && saAudioSource === "URL" && !saAudioUrl.trim()) throw new Error("Masukkan URL audio HTTP/HTTPS yang legal & dapat diunduh.");
			const res = await controlApiClient.composeStickerAudio({
				visualBase64: saVisual.base64,
				visualMimeType: saVisual.mimeType,
				visualFileName: saVisual.fileName,
				audioBase64: saAudioSource === "FILE" ? saAudioFile?.base64 : void 0,
				audioMimeType: saAudioSource === "FILE" ? saAudioFile?.mimeType : void 0,
				audioFileName: saAudioSource === "FILE" ? saAudioFile?.fileName : void 0,
				audioUrl: saAudioSource === "URL" ? saAudioUrl.trim() : void 0,
				audioMode,
				aspectRatio: saAspectRatio,
				durationSeconds: saDurationSec,
				quality: saQuality,
				title: saTitle.trim() || "CUYARA Sticker Audio",
				sendToJid: saSendTarget.trim() || void 0
			});
			setLatestSa(res.record);
			setSaRecords((prev) => [res.record, ...prev]);
			setNoticeMsg(res.sentToWhatsApp && res.deliveryNote ? `MP4 dibuat (${res.record.durationSec}s · ${res.record.sizeLabel}) & ${res.deliveryNote}` : `Video MP4 Sticker Audio siap (${res.record.durationSec}s · ${res.record.videoCodec}+${res.record.audioCodec} · ${res.record.sizeLabel}).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat Sticker Audio MP4.");
		} finally {
			setSaProgressNote(null);
			setBusy(false);
		}
	};
	const handleSendStickerAudio = async (recordId) => {
		const target = saSendTarget.trim();
		if (!target) {
			setErrorMsg("Isi nomor WhatsApp atau JID tujuan terlebih dahulu.");
			return;
		}
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.sendStickerAudioToWhatsApp(recordId, target);
			setNoticeMsg(res.note);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengirim MP4 ke WhatsApp.");
		} finally {
			setBusy(false);
		}
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "QR Maker, PDF Maker, Sticker Audio (MP4), Group Guard & AI"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "mt-2 text-sm text-[var(--md-on-surface-variant)]",
			children: "Generator QR/PDF nyata, Sticker Audio Maker MP4 (FFmpeg), dan Group Protection memerlukan backend Node.js aktif."
		})]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-xl font-extrabold text-[var(--md-on-surface)]",
						children: "QR Maker, PDF Maker, Sticker Audio (MP4), Group & AI"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
						children: "Gunakan `#qr`, `#qrmedia`, `#pdf`, `#sa`, `#antispam`, `#antilink`, `#welcome`, `#goodbye` langsung dari WhatsApp atau via panel ini."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1",
						children: [
							{
								id: "qr",
								label: "QR Maker",
								icon: QrCode
							},
							{
								id: "pdf",
								label: "PDF Maker",
								icon: FilePlus2
							},
							{
								id: "sticker-audio",
								label: "Sticker Audio (#sa)",
								icon: Film
							},
							{
								id: "group",
								label: "Group Guard",
								icon: Shield
							},
							{
								id: "ai",
								label: "AI Assistant",
								icon: Sparkles
							}
						].map((item) => {
							const Icon = item.icon;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setTab(item.id),
								className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === item.id ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label })]
							}, item.id);
						})
					})]
				}), (errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: `mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
					children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
				})]
			}),
			tab === "qr" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: "Generator QR Code"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setQrMode("TEXT"),
									className: `rounded px-2.5 py-1 ${qrMode === "TEXT" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
									children: "Teks / URL / WA"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setQrMode("MEDIA"),
									className: `rounded px-2.5 py-1 ${qrMode === "MEDIA" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
									children: "Media -> QR URL"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleGenerateQr(e),
							className: "mt-4 space-y-3",
							children: [
								qrMode === "TEXT" ? /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 3,
									required: true,
									value: qrText,
									onChange: (e) => setQrText(e.target.value),
									placeholder: "Teks, URL, atau nomor https://wa.me/628xxx",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)]"
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "inline-flex items-center gap-2 min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-4 w-4 shrink-0 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "truncate",
													children: qrMediaFile ? `${qrMediaFile.fileName} (${qrMediaFile.sizeBytes ? `${(qrMediaFile.sizeBytes / 1024).toFixed(1)} KB` : "siap"})` : "Pilih file gambar (JPG, PNG, WebP, GIF, BMP, AVIF — maks 15 MB)"
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "file",
												accept: "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif",
												onChange: async (e) => {
													const f = e.target.files?.[0];
													if (!f) return;
													setErrorMsg(null);
													const maxBytes = hostingSettings?.maxFileSizeBytes ?? 0xf00000;
													if (f.size > maxBytes) {
														setErrorMsg(`File terlalu besar (${(f.size / 1048576).toFixed(2)} MB). Maksimal ${(maxBytes / 1048576).toFixed(1)} MB.`);
														return;
													}
													const b64 = await readFileAsBase64(f);
													setQrMediaFile({
														fileName: f.name,
														mimeType: f.type || "application/octet-stream",
														mediaBase64: b64,
														sizeBytes: f.size
													});
												},
												className: "hidden"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												"Tipe file diverifikasi melalui signature biner asli sebelum diunggah otomatis ke",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[var(--md-primary)]",
													children: hostingSettings?.uploadUrl || "https://cdn.zass.in/upload"
												}),
												"."
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] cursor-pointer",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "checkbox",
												checked: qrForceReupload,
												onChange: (e) => setQrForceReupload(e.target.checked),
												className: "accent-[var(--md-primary)]"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Paksa unggah ulang ke hosting (abaikan cache dedup)" })]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-3 sm:grid-cols-4",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Lebar (px)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: 160,
											max: 1024,
											value: qrWidth,
											onChange: (e) => setQrWidth(Number(e.target.value)),
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Warna QR"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "color",
											value: qrFg,
											onChange: (e) => setQrFg(e.target.value),
											className: "mt-1 h-8 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Latar"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "color",
											value: qrBg,
											onChange: (e) => setQrBg(e.target.value),
											className: "mt-1 h-8 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Format"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: qrFormat,
											onChange: (e) => setQrFormat(e.target.value),
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "png",
												children: "PNG"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "jpeg",
												children: "JPEG"
											})]
										})] })
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy,
									className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: busy ? qrMode === "MEDIA" ? "Memverifikasi & Mengunggah ke Hosting..." : "Membuat QR Code..." : qrMode === "MEDIA" ? "Upload Gambar & Generate QR URL" : "Generate QR Code"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mt-4 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setShowHostingConfig((v) => !v),
								className: "flex w-full items-center justify-between text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Konfigurasi Provider Image Hosting (",
										hostingProvider === "zass-cdn" ? "Zass CDN" : "Custom",
										")"
									] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[11px] text-[var(--md-primary)]",
									children: showHostingConfig ? "Tutup" : "Atur"
								})]
							}), showHostingConfig && /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleSaveHostingSettings(e),
								className: "mt-3 space-y-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2 sm:grid-cols-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Provider"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: hostingProvider,
											onChange: (e) => {
												const p = e.target.value;
												setHostingProvider(p);
												if (p === "zass-cdn") {
													setHostingUploadUrl("https://cdn.zass.in/upload");
													setHostingFieldName("file");
												}
											},
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 text-xs text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "zass-cdn",
												children: "Zass CDN (https://cdn.zass.in)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "custom",
												children: "Custom HTTP Endpoint"
											})]
										})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Field Multipart"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: hostingFieldName,
											onChange: (e) => setHostingFieldName(e.target.value),
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
										})] })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "URL Endpoint Upload"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "url",
										required: true,
										value: hostingUploadUrl,
										onChange: (e) => setHostingUploadUrl(e.target.value),
										placeholder: "https://cdn.zass.in/upload",
										className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2 sm:grid-cols-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Header Auth (Opsional)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: hostingAuthHeader,
											onChange: (e) => setHostingAuthHeader(e.target.value),
											placeholder: "Authorization",
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
										})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: ["API Key / Token ", hostingSettings?.hasApiKey ? `(${hostingSettings.maskedApiKey})` : "(Opsional)"]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											value: hostingApiKey,
											onChange: (e) => setHostingApiKey(e.target.value),
											placeholder: hostingSettings?.hasApiKey ? "Isi untuk ganti key" : "Kosongkan jika publik",
											className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
										})] })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2 sm:grid-cols-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Timeout (ms)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 2e3,
												max: 6e4,
												value: hostingTimeoutMs,
												onChange: (e) => setHostingTimeoutMs(Number(e.target.value)),
												className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[11px] text-[var(--md-on-surface-variant)]",
												children: "Max Retry"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 0,
												max: 5,
												value: hostingMaxRetries,
												onChange: (e) => setHostingMaxRetries(Number(e.target.value)),
												className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[11px] text-[var(--md-on-surface-variant)]",
												children: "TTL Cache Dedup (menit)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 0,
												max: 43200,
												value: hostingDedupTtlMinutes,
												onChange: (e) => setHostingDedupTtlMinutes(Number(e.target.value)),
												title: "0 menonaktifkan cache dedup; default 1440 menit (24 jam)",
												className: "mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
											})] })
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-2 pt-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "submit",
												disabled: busy,
												className: "rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
												children: "Simpan Hosting"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy,
												onClick: async () => {
													setBusy(true);
													setErrorMsg(null);
													try {
														const res = await controlApiClient.clearQrHostingCache();
														hydrateHosting(res.settings);
														setNoticeMsg(`Cache dedup image hosting dibersihkan (${res.cleared} entri).`);
													} catch (err) {
														setErrorMsg(err instanceof Error ? err.message : "Gagal membersihkan cache dedup.");
													} finally {
														setBusy(false);
													}
												},
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]",
												children: [
													"Bersihkan Cache (",
													hostingSettings?.cacheEntriesCount ?? 0,
													")"
												]
											}),
											hostingSettings?.hasApiKey && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy,
												onClick: async () => {
													setBusy(true);
													try {
														const updated = await controlApiClient.deleteQrHostingKey();
														hydrateHosting(updated);
														setNoticeMsg("API key image hosting dihapus.");
													} finally {
														setBusy(false);
													}
												},
												className: "rounded border border-[#FB7185]/45 px-3 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10",
												children: "Hapus API Key"
											})
										]
									})
								]
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: "Preview & Riwayat QR"
						}),
						latestQr && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "space-y-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-start gap-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
									src: buildAuthenticatedMediaUrl(latestQr.downloadUrl),
									alt: "Generated QR",
									className: "h-36 w-36 shrink-0 rounded bg-white p-1.5 object-contain"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 flex-1 space-y-1.5 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[var(--md-primary)]",
													children: latestQr.kind
												}),
												latestQr.uploadStatus && latestQr.uploadStatus !== "NOT_APPLICABLE" && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
													children: latestQr.uploadStatus
												}),
												latestQr.qrGenerationStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
													children: ["QR: ", latestQr.qrGenerationStatus]
												})
											]
										}),
										latestQr.originalFileName && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: "File Asli:"
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono",
													children: latestQr.originalFileName
												})
											]
										}),
										latestQr.detectedFormat && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: "Format:"
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono",
													children: [
														latestQr.detectedFormat,
														" (",
														latestQr.detectedMimeType || "-",
														") ·",
														" ",
														latestQr.mediaSizeLabel || latestQr.sizeLabel
													]
												})
											]
										}),
										latestQr.hostingProvider && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: "Hosting:"
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[var(--md-primary)]",
													children: latestQr.hostingProvider
												})
											]
										}),
										latestQr.hostedUrl ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "break-all text-[var(--md-primary)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-variant)]",
													children: "URL:"
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
													href: latestQr.hostedUrl,
													target: "_blank",
													rel: "noopener noreferrer",
													className: "inline-flex items-center gap-1 underline hover:text-[var(--md-on-primary-container)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: latestQr.hostedUrl }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "h-3 w-3 shrink-0" })]
												})
											]
										}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "break-all text-[var(--md-on-surface)]",
											children: latestQr.contentPreview
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
											children: ["QR File: ", latestQr.sizeLabel]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2 pt-1",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
													href: buildAuthenticatedMediaUrl(latestQr.downloadUrl, { download: true }),
													className: "inline-flex items-center gap-1.5 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Download QR" })]
												}),
												(latestQr.hostedUrl || latestQr.targetUrl) && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													onClick: () => void handleCopyHostedUrl(latestQr.hostedUrl || latestQr.targetUrl || ""),
													className: "inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Salin URL" })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													onClick: () => void handleShareQrResult(latestQr),
													className: "inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Share2, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Bagikan" })]
												})
											]
										})
									]
								})]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-48 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: qrRecords.map((r) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 p-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setLatestQr(r),
									className: "min-w-0 flex-1 text-left truncate text-[var(--md-on-surface)] hover:text-[var(--md-primary)]",
									children: r.originalFileName ? `${r.originalFileName} -> ${r.hostedUrl || r.contentPreview}` : r.contentPreview
								}), /* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: buildAuthenticatedMediaUrl(r.downloadUrl, { download: true }),
									className: "font-mono text-[11px] text-[var(--md-primary)]",
									children: r.sizeLabel
								})]
							}, r.id))
						})
					]
				})]
			}),
			tab === "pdf" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: "PDF Maker (Gambar & Dokumen Word/Excel)"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setPdfSourceMode("IMAGES"),
									className: `rounded px-2.5 py-1 ${pdfSourceMode === "IMAGES" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
									children: "Multi-Gambar"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setPdfSourceMode("DOCUMENT"),
									className: `rounded px-2.5 py-1 ${pdfSourceMode === "DOCUMENT" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
									children: "DOCX / XLSX / TXT"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3 py-2 text-[11px] text-[var(--md-primary)]",
							children: [
								"Mendukung PNG/JPEG/WebP hingga 30 halaman serta dokumen ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: ".docx" }),
								", ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: ".xlsx/.xls" }),
								", dan ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: ".txt/.csv/.md" }),
								" langsung di Node.js (otomatis memakai LibreOffice ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono",
									children: "soffice"
								}),
								" jika terpasang). Perintah WA: ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono",
									children: "#pdf"
								}),
								" / ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono",
									children: "#topdf"
								}),
								"."
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleGeneratePdf(e),
							className: "space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: pdfTitle,
									onChange: (e) => setPdfTitle(e.target.value),
									placeholder: "Nama Dokumen PDF",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: pdfPageSize,
											onChange: (e) => setPdfPageSize(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "A4",
												children: "A4"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "LETTER",
												children: "Letter"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: pdfOrientation,
											onChange: (e) => setPdfOrientation(e.target.value),
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "PORTRAIT",
												children: "Portrait"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "LANDSCAPE",
												children: "Landscape"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: 0,
											max: 72,
											value: pdfMargin,
											onChange: (e) => setPdfMargin(Number(e.target.value)),
											placeholder: "Margin pt",
											className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
										})
									]
								}),
								pdfSourceMode === "IMAGES" ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-4 w-4 text-[var(--md-primary)]" }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											"Pilih 1 atau banyak gambar (",
											pdfImages.length,
											" dipilih)"
										] }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											accept: "image/*",
											multiple: true,
											onChange: (e) => void handlePickPdfImages(e),
											className: "hidden"
										})
									]
								}), pdfImages.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-48 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
									children: pdfImages.map((img, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 p-2 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2 min-w-0",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: [idx + 1, "."]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("img", {
													src: img.previewUrl,
													alt: "",
													className: "h-8 w-8 rounded object-cover"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "truncate text-[var(--md-on-surface)]",
													children: img.fileName
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => movePdfImage(idx, -1),
													className: "p-1 text-[var(--md-on-surface-variant)]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(ArrowUp, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => movePdfImage(idx, 1),
													className: "p-1 text-[var(--md-on-surface-variant)]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(ArrowDown, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setPdfImages((prev) => prev.filter((_, i) => i !== idx)),
													className: "p-1 text-[#9F1239] dark:text-[#FB7185]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
												})
											]
										})]
									}, `${img.fileName}-${idx}`))
								})] }) : /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-4 w-4 text-[var(--md-primary)]" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: pdfDocumentFile ? `${pdfDocumentFile.fileName} (${(pdfDocumentFile.sizeBytes / 1024).toFixed(1)} KB)` : "Pilih file .docx, .xlsx, .xls, .txt, .csv, atau .md (maks 15 MB)" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											accept: ".docx,.xlsx,.xls,.doc,.txt,.csv,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/msword,text/plain,text/csv,text/markdown",
											onChange: async (e) => {
												const f = e.target.files?.[0];
												if (!f) return;
												if (f.size > 0xf00000) {
													setErrorMsg("Ukuran dokumen melebihi batas 15 MB.");
													return;
												}
												const ext = f.name.split(".").pop()?.toLowerCase() || "";
												const inferredMime = f.type || (ext === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : ext === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : ext === "xls" ? "application/vnd.ms-excel" : ext === "csv" ? "text/csv" : ext === "md" ? "text/markdown" : ext === "txt" ? "text/plain" : "application/octet-stream");
												const b64 = await readFileAsBase64(f);
												setPdfDocumentFile({
													fileName: f.name,
													mimeType: inferredMime,
													dataBase64: b64,
													sizeBytes: f.size
												});
											},
											className: "hidden"
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy || (pdfSourceMode === "IMAGES" ? pdfImages.length === 0 : !pdfDocumentFile),
									className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: pdfSourceMode === "DOCUMENT" ? "Konversi Dokumen -> PDF" : "Buat Dokumen PDF"
								})
							]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: [
							"File PDF Tersimpan (",
							pdfRecords.length,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
						children: pdfRecords.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
							children: "Belum ada file PDF dibuat."
						}) : pdfRecords.map((pdf) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-3 p-3 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)] truncate",
									children: pdf.fileName
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
									children: [
										pdf.pageCount,
										" halaman · ",
										pdf.pageSize,
										" ",
										pdf.orientation,
										" · ",
										pdf.sizeLabel,
										pdf.sourceFormat ? ` · ${pdf.sourceFormat}` : ""
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
								href: buildAuthenticatedMediaUrl(pdf.downloadUrl, { download: true }),
								className: "inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Unduh" })]
							})]
						}, pdf.id))
					})]
				})]
			}),
			tab === "sticker-audio" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "lg:col-span-12 rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-4 py-3 text-xs text-[var(--md-primary)]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Sticker Audio (#sa) Aktif:" }),
							" ",
							language === "id" ? "Di WhatsApp: reply/kirim video bersuara, voice note, atau foto + URL audio dengan #sa untuk menghasilkan MP4 1:1 H.264+AAC. Tambahkan --webp untuk stiker WebP + voice note PTT terpisah, atau --audio / --mp3 untuk ekstrak suara saja." : "On WhatsApp: send or reply to a video, voice note, or image + audio URL with #sa to generate a 1:1 H.264+AAC MP4. Add --webp for WebP sticker + separate PTT voice note, or --audio / --mp3 to extract audio."
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Volume2, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-base font-bold text-[var(--md-on-surface)]",
										children: "Sticker Audio Maker -> Video MP4 (1:1 H.264 + AAC)"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
									children: "AKTIF · video/mp4"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: [
									"Gabungkan gambar, stiker WebP, atau video dengan audio/voice note/URL audio legal menjadi",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "1 file MP4 ber-audio yang dapat diputar di WhatsApp" }),
									" (maks. 25 MB/file & 60 detik)."
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleComposeStickerAudio(e),
								className: "space-y-3 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[var(--md-on-surface-variant)] mb-1",
										children: "1. Media Visual (JPG, PNG, GIF, WebP, MP4, WebM)"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "truncate",
												children: saVisual ? `${saVisual.fileName} (${(saVisual.sizeBytes / 1024).toFixed(1)} KB)` : "Pilih gambar / stiker WebP / video…"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0" }),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "file",
												accept: "image/*,image/webp,video/*",
												onChange: async (e) => {
													const f = e.target.files?.[0];
													if (!f) return;
													if (f.size > 26214400) {
														setErrorMsg("Ukuran file visual melebihi batas 25 MB.");
														return;
													}
													const b64 = await readFileAsBase64(f);
													const ext = f.name.split(".").pop()?.toLowerCase() || "";
													const isVid = f.type.startsWith("video/") || /\.(mp4|mov|webm|gif)$/i.test(f.name);
													const inferredVisualMime = f.type || (ext === "webp" ? "image/webp" : ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : isVid ? "video/mp4" : "image/jpeg");
													setSaVisual({
														fileName: f.name,
														mimeType: inferredVisualMime,
														base64: b64,
														sizeBytes: f.size,
														isVideo: isVid
													});
													if (!isVid && saAudioSource === "KEEP") setSaAudioSource("FILE");
												},
												className: "hidden"
											})
										]
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "2. Sumber & Mode Audio"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 mb-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setSaAudioSource("FILE"),
													className: `rounded px-2.5 py-1 text-xs font-semibold ${saAudioSource === "FILE" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
													children: "Upload Audio (Replace)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setSaAudioSource("URL"),
													className: `rounded px-2.5 py-1 text-xs font-semibold ${saAudioSource === "URL" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
													children: "URL Audio Legal"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setSaAudioSource("KEEP"),
													className: `rounded px-2.5 py-1 text-xs font-semibold ${saAudioSource === "KEEP" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
													children: "Pertahankan Audio Video Asli"
												})
											]
										}),
										saAudioSource === "FILE" && /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "truncate",
													children: saAudioFile ? `${saAudioFile.fileName} (${(saAudioFile.sizeBytes / 1024).toFixed(1)} KB)` : "Pilih MP3 / OGG / OPUS / WAV / M4A…"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0" }),
												/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "file",
													accept: "audio/*,.mp3,.ogg,.opus,.wav,.m4a,.aac",
													onChange: async (e) => {
														const f = e.target.files?.[0];
														if (!f) return;
														if (f.size > 26214400) {
															setErrorMsg("Ukuran file audio melebihi batas 25 MB.");
															return;
														}
														const b64 = await readFileAsBase64(f);
														const ext = f.name.split(".").pop()?.toLowerCase() || "";
														const inferredAudioMime = f.type || (ext === "ogg" || ext === "opus" ? "audio/ogg" : ext === "m4a" ? "audio/mp4" : ext === "wav" ? "audio/wav" : ext === "aac" ? "audio/aac" : "audio/mpeg");
														setSaAudioFile({
															fileName: f.name,
															mimeType: inferredAudioMime,
															base64: b64,
															sizeBytes: f.size
														});
													},
													className: "hidden"
												})
											]
										}),
										saAudioSource === "URL" && /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "url",
											value: saAudioUrl,
											onChange: (e) => setSaAudioUrl(e.target.value),
											placeholder: "https://domain-legal.example/audio.mp3",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
										}),
										saAudioSource === "KEEP" && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Audio asli dari video visual akan dipertahankan dan di-encode ulang menjadi AAC dalam kontainer MP4."
										})
									] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 gap-2.5 sm:grid-cols-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Rasio Aspek"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: saAspectRatio,
												onChange: (e) => setSaAspectRatio(e.target.value),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "1:1",
														children: "1:1 (Square)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "9:16",
														children: "9:16 (Vertikal)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "16:9",
														children: "16:9 (Landscape)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "ORIGINAL",
														children: "Original"
													})
												]
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Kualitas"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: saQuality,
												onChange: (e) => setSaQuality(e.target.value),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "COMPACT",
														children: "Compact (512p)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "STANDARD",
														children: "Standard (720p)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "HIGH",
														children: "High (1080p)"
													})
												]
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Maks Durasi (1-60s)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 1,
												max: 60,
												value: saDurationSec,
												onChange: (e) => setSaDurationSec(Number(e.target.value) || 15),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
											})] })
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2.5 sm:grid-cols-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: saTitle,
											onChange: (e) => setSaTitle(e.target.value),
											placeholder: "Judul / Caption video",
											className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: saSendTarget,
											onChange: (e) => setSaSendTarget(e.target.value),
											placeholder: "Opsional: kirim ke 628xxx / JID",
											className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
										})]
									}),
									saProgressNote && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 font-mono text-[11px] text-[var(--md-primary)]",
										children: saProgressNote
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "submit",
										disabled: busy || !saVisual,
										className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: "Buat Video MP4 Sticker Audio"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Preview Video MP4 & Riwayat (",
									saRecords.length,
									")"
								]
							}),
							latestSa && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("video", {
									controls: true,
									playsInline: true,
									src: buildAuthenticatedMediaUrl(latestSa.downloadUrl),
									className: "max-h-64 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-black"
								}, latestSa.id), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: latestSa.title
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
											children: [
												latestSa.mimeType,
												" · ",
												latestSa.videoCodec,
												"+",
												latestSa.audioCodec,
												" · ",
												latestSa.width,
												"x",
												latestSa.height,
												" · ",
												latestSa.durationSec,
												"s · ",
												latestSa.sizeLabel
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy || !saSendTarget.trim(),
											onClick: () => void handleSendStickerAudio(latestSa.id),
											className: "inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Send, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Kirim WA" })]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
											href: buildAuthenticatedMediaUrl(latestSa.downloadUrl, { download: true }),
											className: "inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Unduh MP4" })]
										})]
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: saRecords.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada video MP4 Sticker Audio dibuat."
								}) : saRecords.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 p-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setLatestSa(item),
										className: "min-w-0 text-left flex-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-medium text-[var(--md-on-surface)] truncate",
											children: item.title
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
											children: [
												item.durationSec,
												"s · ",
												item.aspectRatio,
												" · ",
												item.quality,
												" · ",
												item.sizeLabel
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("a", {
										href: buildAuthenticatedMediaUrl(item.downloadUrl, { download: true }),
										className: "shrink-0 font-mono text-[11px] text-[var(--md-primary)]",
										children: "MP4"
									})]
								}, item.id))
							})
						]
					})
				]
			}),
			tab === "group" && groupSettings && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 max-w-3xl space-y-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)]",
						children: "Group Protection, Auto-Warn & Jadwal Buka/Tutup Grup"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
						children: [
							"Mendukung perintah cepat Owner di grup: ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#bukagrup"
							}),
							", ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#tutupgrup"
							}),
							", ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#resetwarn"
							}),
							", ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#antispam"
							}),
							", ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[var(--md-primary)]",
								children: "#antilink"
							}),
							"."
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-3 rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3.5 py-2.5 text-xs text-[var(--md-on-surface)]",
						children: [
							"Ingin kelola 30 fitur lengkap (TagAll, HideTag, Poll, Pin, AntiToxic, Auto-Reply/React, Statistik Grup & Local ChatBackup terenkripsi)? Buka",
							" ",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-semibold text-[var(--md-primary)]",
								children: "Fitur & Kontrol → Tab Grup & Moderasi"
							}),
							"."
						]
					})
				] }), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSaveGroup(e),
					className: "space-y-4 text-xs",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid gap-2.5 sm:grid-cols-2",
							children: [
								["exemptGroupAdmins", "Whitelist Admin Grup Otomatis"],
								["antiSpam", "Anti-Spam Grup (#antispam)"],
								["antiFlood", "Anti-Flood Protection"],
								["antiMediaSpam", "Anti-Sticker / Media Spam"],
								["quietModeEnabled", "Quiet Mode (Jam Hening Grup)"],
								["antiLink", "Anti-Link Grup (#antilink)"],
								["antiVirtex", "Anti-Virtex & Bug Unicode"],
								["antiBadWord", "Filter Kata Kasar Grup"],
								["autoWarnEnabled", "Auto-Warn Pelanggar Grup"],
								["autoKickOnMaxWarn", "Auto-Kick Saat Batas Warn"],
								["welcomeEnabled", "Welcome Member Baru (#welcome)"],
								["goodbyeEnabled", "Goodbye Member Keluar (#goodbye)"],
								["groupScheduleEnabled", "Jadwal Buka/Tutup Grup Otomatis"]
							].map(([key, label]) => /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: label }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: Boolean(groupSettings[key]),
									onChange: (e) => setGroupSettings((prev) => prev ? {
										...prev,
										[key]: e.target.checked
									} : prev),
									className: "accent-[var(--md-primary)]"
								})]
							}, key))
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-3 sm:grid-cols-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Maks pesan / 10 dtk"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 3,
										max: 30,
										value: groupSettings.maxMessagesPer10s,
										onChange: (e) => setGroupSettings((prev) => prev ? {
											...prev,
											maxMessagesPer10s: Number(e.target.value)
										} : prev),
										className: "w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Maks media / 30 dtk"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 2,
										max: 20,
										value: groupSettings.maxMediaPer30s ?? 4,
										onChange: (e) => setGroupSettings((prev) => prev ? {
											...prev,
											maxMediaPer30s: Number(e.target.value) || 4
										} : prev),
										className: "w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
									})]
								}),
								groupSettings.quietModeEnabled && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)] text-[11px]",
										children: "Hening"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "time",
												value: groupSettings.quietStartTime ?? "23:00",
												onChange: (e) => setGroupSettings((prev) => prev ? {
													...prev,
													quietStartTime: e.target.value
												} : prev),
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-zinc-500",
												children: "–"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "time",
												value: groupSettings.quietEndTime ?? "05:00",
												onChange: (e) => setGroupSettings((prev) => prev ? {
													...prev,
													quietEndTime: e.target.value
												} : prev),
												className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]"
											})
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Maks karakter virtex"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 500,
										max: 2e4,
										step: 250,
										value: groupSettings.maxMessageChars ?? 4e3,
										onChange: (e) => setGroupSettings((prev) => prev ? {
											...prev,
											maxMessageChars: Number(e.target.value)
										} : prev),
										className: "w-20 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-on-surface-variant)]",
										children: "Batas warn (auto-kick)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 1,
										max: 10,
										value: groupSettings.maxWarnings ?? 3,
										onChange: (e) => setGroupSettings((prev) => prev ? {
											...prev,
											maxWarnings: Number(e.target.value)
										} : prev),
										className: "w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid gap-3 sm:grid-cols-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "block space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Daftar Kata Kasar (pisah koma)" }), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 2,
									value: (groupSettings.badWords ?? []).join(", "),
									onChange: (e) => setGroupSettings((prev) => prev ? {
										...prev,
										badWords: e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
									} : prev),
									placeholder: "contoh: spammer, penipu, judol",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "block space-y-1 text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Domain / Link Terlarang (pisah koma)" }), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 2,
									value: (groupSettings.blockedDomains ?? []).join(", "),
									onChange: (e) => setGroupSettings((prev) => prev ? {
										...prev,
										blockedDomains: e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
									} : prev),
									placeholder: "contoh: bit.ly, t.me, scam-site.com",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
								})]
							})]
						}),
						groupSettings.groupScheduleEnabled && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-3 rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-surface-dim)] p-3.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-primary)]",
									children: "Jadwal Buka / Tutup Grup Otomatis (Bot wajib admin grup)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-3 sm:grid-cols-3",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "space-y-1 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jam Buka Grup" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "time",
												value: groupSettings.groupOpenTime ?? "07:00",
												onChange: (e) => setGroupSettings((prev) => prev ? {
													...prev,
													groupOpenTime: e.target.value
												} : prev),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "space-y-1 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jam Tutup Grup" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "time",
												value: groupSettings.groupCloseTime ?? "22:00",
												onChange: (e) => setGroupSettings((prev) => prev ? {
													...prev,
													groupCloseTime: e.target.value
												} : prev),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "col-span-2 sm:col-span-1 space-y-1 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Zona Waktu" }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: groupSettings.groupScheduleTimezoneOffset ?? 420,
												onChange: (e) => setGroupSettings((prev) => prev ? {
													...prev,
													groupScheduleTimezoneOffset: Number(e.target.value)
												} : prev),
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]",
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
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5 text-[var(--md-on-surface-variant)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "ID / JID Grup Terjadwal (pisah koma / baris)" }),
										joinedGroups.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: "",
											onChange: (e) => {
												const chosen = e.target.value;
												if (!chosen) return;
												setGroupSettings((prev) => {
													if (!prev) return prev;
													const cur = prev.scheduledGroupJids ?? [];
													if (cur.some((item) => areSameGroupIdentity(item, chosen))) return prev;
													return {
														...prev,
														scheduledGroupJids: [...cur, chosen]
													};
												});
											},
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[11px] text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "",
												children: "-- Tambah cepat dari grup WhatsApp terhubung --"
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
										/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
											rows: 2,
											value: (groupSettings.scheduledGroupJids ?? []).join("\n"),
											onChange: (e) => setGroupSettings((prev) => prev ? {
												...prev,
												scheduledGroupJids: e.target.value.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
											} : prev),
											placeholder: "group:120363042123456789 atau 120363042123456789@g.us",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 font-mono text-[var(--md-on-surface)]"
										})
									]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "block text-[var(--md-on-surface-variant)]",
							children: [
								"Template Welcome (",
								"{user}",
								", ",
								"{group}",
								")"
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: groupSettings.welcomeTemplate,
							onChange: (e) => setGroupSettings((prev) => prev ? {
								...prev,
								welcomeTemplate: e.target.value
							} : prev),
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "block text-[var(--md-on-surface-variant)]",
							children: [
								"Template Goodbye (",
								"{user}",
								", ",
								"{group}",
								")"
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: groupSettings.goodbyeTemplate,
							onChange: (e) => setGroupSettings((prev) => prev ? {
								...prev,
								goodbyeTemplate: e.target.value
							} : prev),
							className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2.5 pt-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "submit",
								disabled: busy,
								className: "min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: "Simpan Pengaturan Grup"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: busy,
								onClick: async () => {
									try {
										const res = await controlApiClient.resetGroupWarning("");
										setNoticeMsg(`Semua peringatan grup berhasil direset (${res.cleared} data).`);
									} catch (err) {
										setErrorMsg(err instanceof Error ? err.message : "Gagal mereset peringatan grup.");
									}
								},
								className: "min-h-[40px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 font-medium text-[var(--md-on-surface-variant)] hover:border-[#FBBF24]/60 hover:text-[#92400E] dark:hover:text-[#FBBF24]",
								children: "Reset Semua Peringatan"
							})]
						})
					]
				})]
			}),
			tab === "ai" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base font-bold text-[var(--md-on-surface)]",
									children: "Pengaturan AI Global (Terenkripsi AES-256-GCM)"
								})]
							}), (() => {
								const st = aiProviderTab === "gemini" ? aiSettings?.geminiGlobalStatus?.status ?? aiSettings?.providers.gemini?.status : aiSettings?.providers[aiProviderTab]?.status;
								if (!st) return null;
								const badgeMap = {
									ready: {
										label: "Siap",
										cls: "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"
									},
									missing_key: {
										label: "API Key belum tersedia",
										cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
									},
									invalid_key: {
										label: "API Key invalid",
										cls: "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]"
									},
									quota_exceeded: {
										label: "Kuota penuh",
										cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
									},
									unavailable: {
										label: "Layanan tidak tersedia",
										cls: "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]"
									},
									disabled: {
										label: "Dinonaktifkan",
										cls: "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"
									}
								};
								const badge = badgeMap[st] ?? badgeMap.missing_key;
								return /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `rounded border px-2 py-0.5 font-mono text-[11px] ${badge.cls}`,
									children: badge.label
								});
							})()]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
							children: [
								"Satu ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "Gemini API Key"
								}),
								" yang disimpan di sini berlaku global dan langsung dipakai oleh ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "#ai"
								}),
								",",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "Smart Auto-Reply Gemini"
								}),
								", dan",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "AI Assistant"
								}),
								" tanpa perlu mengatur ulang per fitur atau menyetel environment variable manual."
							]
						}),
						aiSettings?.lanRestricted && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200",
							children: "Mode Dashboard LAN aktif: pengelolaan, pengujian, tampilan potongan, dan penghapusan API Key hanya dapat dilakukan langsung dari perangkat host Owner."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
							children: [
								"gemini",
								"openai",
								"openrouter",
								"custom"
							].map((prov) => {
								const isCfg = Boolean(aiSettings?.providers[prov]?.configured);
								return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => handleSwitchAiProviderTab(prov),
									className: `rounded-md px-3 py-1.5 font-mono font-semibold ${aiProviderTab === prov ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
									children: [
										prov.toUpperCase(),
										" ",
										isCfg ? "✓" : ""
									]
								}, prov);
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveAiProvider(e),
							className: "space-y-3 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Aktifkan AI Provider (",
										aiProviderTab.toUpperCase(),
										" sebagai provider utama)"
									] }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "checkbox",
										checked: aiEnabled,
										onChange: (e) => setAiEnabled(e.target.checked),
										className: "accent-[var(--md-primary)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 space-y-1",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Status Key Tersimpan:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono font-semibold text-[var(--md-primary)]",
												children: aiSettings?.lanRestricted ? aiSettings.providers[aiProviderTab]?.configured ? "Tersimpan (tersembunyi di LAN)" : "Belum diset" : aiSettings?.providers[aiProviderTab]?.hasKey ? aiSettings.providers[aiProviderTab].maskedKey : aiProviderTab === "gemini" && aiSettings?.usingEnvFallback ? "ENV:GEMINI_****" : "Belum ada key dienkripsi"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Sumber Konfigurasi:" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[var(--md-on-surface)]",
												children: (() => {
													const src = aiSettings?.providers[aiProviderTab]?.source;
													if (src === "encrypted_store") return aiSettings?.keystoreBacked ? "Terenkripsi AES-256-GCM (Keystore)" : "Terenkripsi AES-256-GCM (Lokal)";
													if (src === "env") return "Environment Server";
													return "Belum diset";
												})()
											})]
										}),
										aiSettings?.providers[aiProviderTab]?.lastError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "pt-1 text-[11px] text-[#9F1239] dark:text-[#FB7185]",
											children: aiSettings.providers[aiProviderTab].lastError
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: "API Key Baru (opsional, disandikan sebelum disimpan & tidak pernah diekspos ke backup)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "password",
									disabled: Boolean(aiSettings?.lanRestricted),
									value: aiApiKeyInput,
									onChange: (e) => setAiApiKeyInput(e.target.value),
									placeholder: aiSettings?.lanRestricted ? "Hanya tersedia di perangkat host Owner" : `Masukkan API Key ${aiProviderTab.toUpperCase()}...`,
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] disabled:opacity-50"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: "Model"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: aiModelInput,
									onChange: (e) => setAiModelInput(e.target.value),
									placeholder: "gemini-4-hydrogen / gpt-4o-mini / ...",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
								})] }),
								aiProviderTab === "custom" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: "Custom Base URL (OpenAI-compatible HTTPS)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "url",
									value: aiBaseUrlInput,
									onChange: (e) => setAiBaseUrlInput(e.target.value),
									placeholder: "https://api.example.com/v1",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: "System Prompt Default"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 2,
									value: aiSystemPrompt,
									onChange: (e) => setAiSystemPrompt(e.target.value),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											disabled: busy || Boolean(aiSettings?.lanRestricted) && aiApiKeyInput.trim().length > 0,
											className: "flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
											children: "Simpan & Aktifkan Provider"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy || Boolean(aiSettings?.lanRestricted),
											onClick: () => void handleTestAiProvider(),
											className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 font-semibold text-[var(--md-primary)] disabled:opacity-40",
											children: "Test Koneksi AI"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy || Boolean(aiSettings?.lanRestricted),
											onClick: () => void handleDeleteAiKey(),
											className: `rounded-lg border px-3 py-2 disabled:opacity-40 ${confirmDeleteKey ? "border-[#FB7185] bg-[#FB7185] font-semibold text-white" : "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
											children: confirmDeleteKey ? "Konfirmasi Hapus" : "Hapus Key"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy || Boolean(aiSettings?.lanRestricted),
											onClick: () => void handleResetAi(),
											title: "Reset semua pengaturan AI",
											className: `inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 disabled:opacity-40 ${confirmResetAi ? "border-amber-500 bg-amber-500/20 font-semibold text-amber-800 dark:text-amber-200" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" }), confirmResetAi && /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Konfirmasi Reset" })]
										})
									]
								}),
								(confirmDeleteKey || confirmResetAi) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: confirmDeleteKey ? `Klik "Konfirmasi Hapus" sekali lagi untuk menghapus API key ${aiProviderTab.toUpperCase()}.` : "Klik \"Konfirmasi Reset\" sekali lagi untuk menghapus semua API key dan mengembalikan pengaturan AI ke default." }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => {
											setConfirmDeleteKey(false);
											setConfirmResetAi(false);
										},
										className: "ml-2 underline text-[var(--md-on-surface)]",
										children: "Batal"
									})]
								})
							]
						}),
						aiTestResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `rounded-lg border px-3 py-2 text-xs ${aiTestResult.ok ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono font-semibold",
								children: [
									aiTestResult.ok ? "KONEKSI BERHASIL" : "KONEKSI GAGAL",
									" · ",
									aiTestResult.provider,
									" (",
									aiTestResult.model,
									") · ",
									aiTestResult.latencyMs,
									" ms"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1",
								children: aiTestResult.message
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: "AI Assistant Playground (`#ai` / Auto-Reply Helper)"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: [
								"Menggunakan provider AI aktif yang telah Anda konfigurasi (atau fallback server ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "GEMINI_API_KEY"
								}),
								" bila tersedia). Semua fitur WA utama tetap berjalan normal tanpa AI."
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleRunAi(e),
							className: "space-y-3 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: aiMode,
									onChange: (e) => setAiMode(e.target.value),
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DRAFT_REPLY",
											children: "Draft Balasan Chat"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WHATSAPP_QA",
											children: "Tanya Jawab WhatsApp (`#ai`)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "SUMMARIZE",
											children: "Ringkas Percakapan / Log"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "SUGGEST_WORKFLOW",
											children: "Saran Aturan Automation Studio"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "TROUBLESHOOT",
											children: "Troubleshoot Runtime (Konteks Tersanitasi)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DIAGNOSE",
											children: "Diagnosa Kesehatan Sistem (Konteks Tersanitasi)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ACTIVITY_ANALYSIS",
											children: "Analisis Aktivitas & Telemetri"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "PLUGIN_ASSIST",
											children: "Bantuan Keamanan & Izin Plugin"
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 4,
									required: true,
									value: aiPrompt,
									onChange: (e) => setAiPrompt(e.target.value),
									placeholder: "Tulis konteks pesan, pertanyaan, atau kebutuhan otomasi...",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy,
									className: "rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: "Jalankan AI Assistant"
								})
							]
						}),
						aiResponse && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs space-y-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									"Status:",
									" ",
									aiResponse.configured ? `Aktif (${aiResponse.provider ?? "gemini"} · ${aiResponse.model})` : "Belum Dikonfigurasi / Nonaktif"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
								className: "whitespace-pre-wrap font-sans text-[var(--md-on-surface)] leading-relaxed",
								children: aiResponse.output
							})]
						})
					]
				})]
			})
		]
	});
};
export { QrPdfAiToolsView };
