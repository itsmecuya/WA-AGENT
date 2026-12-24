import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { At as Send, C as ConfirmActionModal, Ft as Radio, N as controlApiClient, Rt as Play, o as formatIndonesianDateTime, pn as CalendarClock, s as formatIndonesianDateTimeWithZone } from "./index-C9LcbYVl.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as FileText } from "./file-text-BOaMTNd3.js";
import { t as Pause } from "./pause-BYhK33e5.js";
import { t as Pencil } from "./pencil-ykgFqvfE.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as Upload } from "./upload-vm91JJlE.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BookmarkPlus = createLucideIcon("bookmark-plus", [
	["path", {
		d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z",
		key: "1fy3hk"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "7",
		y2: "13",
		key: "1cppfj"
	}],
	["line", {
		x1: "15",
		x2: "9",
		y1: "10",
		y2: "10",
		key: "1gty7f"
	}]
]);
// src/components/SchedulerBroadcastView.tsx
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
		reader.onerror = () => reject(/* @__PURE__ */ new Error("Gagal membaca file lampiran."));
		reader.readAsDataURL(file);
	});
}
function getZonedDateTimeParts(epochMs, timeZone) {
	const d = new Date(epochMs);
	const shortDayMap = {
		Sun: 0,
		Mon: 1,
		Tue: 2,
		Wed: 3,
		Thu: 4,
		Fri: 5,
		Sat: 6
	};
	try {
		const dtf = new Intl.DateTimeFormat("en-US", {
			timeZone,
			year: "numeric",
			month: "numeric",
			day: "numeric",
			weekday: "short",
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23"
		});
		const map = /* @__PURE__ */ new Map();
		for (const p of dtf.formatToParts(d)) if (p.type !== "literal") map.set(p.type, p.value);
		const hourRaw = Number(map.get("hour"));
		return {
			year: Number(map.get("year")) || d.getUTCFullYear(),
			month: Number(map.get("month")) || d.getUTCMonth() + 1,
			day: Number(map.get("day")) || d.getUTCDate(),
			weekday: shortDayMap[map.get("weekday") || ""] ?? d.getUTCDay(),
			hour: hourRaw === 24 ? 0 : Number.isFinite(hourRaw) ? hourRaw : 0,
			minute: Number(map.get("minute")) || 0
		};
	} catch {
		return {
			year: d.getFullYear(),
			month: d.getMonth() + 1,
			day: d.getDate(),
			weekday: d.getDay(),
			hour: d.getHours(),
			minute: d.getMinutes()
		};
	}
}
function zonedWallTimeToMs(year, month1To12, day, hour, minute, timeZone) {
	const guess = Date.UTC(year, month1To12 - 1, day, hour, minute, 0, 0);
	const zp = getZonedDateTimeParts(guess, timeZone);
	return guess - (Date.UTC(zp.year, zp.month - 1, zp.day, zp.hour, zp.minute, 0, 0) - guess);
}
function toDatetimeLocalInZone(epochMs, timeZone) {
	const p = getZonedDateTimeParts(epochMs, timeZone);
	const pad = (n) => String(n).padStart(2, "0");
	return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
function computeNextScheduledAtMs(mode, timeOfDay, daysOfWeek, timeZone) {
	const [hhRaw, mmRaw] = timeOfDay.split(":");
	const hh = Number.isFinite(Number(hhRaw)) ? Number(hhRaw) : 8;
	const mm = Number.isFinite(Number(mmRaw)) ? Number(mmRaw) : 0;
	const nowMs = Date.now();
	const base = getZonedDateTimeParts(nowMs, timeZone);
	const allowedDays = daysOfWeek.length > 0 ? daysOfWeek : [base.weekday];
	for (let offset = 0; offset <= 8; offset += 1) {
		const probe = new Date(Date.UTC(base.year, base.month - 1, base.day + offset, 12, 0, 0));
		const candidateMs = zonedWallTimeToMs(probe.getUTCFullYear(), probe.getUTCMonth() + 1, probe.getUTCDate(), hh, mm, timeZone);
		if (candidateMs <= nowMs) continue;
		if (mode === "DAILY") return candidateMs;
		const dow = getZonedDateTimeParts(candidateMs, timeZone).weekday;
		if (allowedDays.includes(dow)) return candidateMs;
	}
	return nowMs + (mode === "WEEKLY" ? 7 : 1) * 24 * 60 * 60 * 1e3;
}
var SchedulerBroadcastView = ({ language, isMock, contacts = [], reliabilityAdapter, onSyncConfigState }) => {
	const [tab, setTab] = import_react.useState("scheduler");
	const [pluginsSnap, setPluginsSnap] = import_react.useState(null);
	const [joinedGroups, setJoinedGroups] = import_react.useState([]);
	const [templates, setTemplates] = import_react.useState([]);
	const [profiles, setProfiles] = import_react.useState([]);
	const [broadcasts, setBroadcasts] = import_react.useState([]);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [busy, setBusy] = import_react.useState(false);
	const [pendingDelete, setPendingDelete] = import_react.useState(null);
	const [editingTaskId, setEditingTaskId] = import_react.useState(null);
	const [title, setTitle] = import_react.useState("");
	const [targetType, setTargetType] = import_react.useState("CHAT");
	const [targetJid, setTargetJid] = import_react.useState("");
	const [scheduleMode, setScheduleMode] = import_react.useState("ONCE");
	const [timezone, setTimezone] = import_react.useState("Asia/Jakarta");
	const [dateTimeInput, setDateTimeInput] = import_react.useState("");
	const [timeOfDay, setTimeOfDay] = import_react.useState("08:00");
	const [intervalMinutes, setIntervalMinutes] = import_react.useState(60);
	const [daysOfWeek, setDaysOfWeek] = import_react.useState([
		1,
		2,
		3,
		4,
		5
	]);
	const [mediaType, setMediaType] = import_react.useState("TEXT");
	const [messageText, setMessageText] = import_react.useState("");
	const [attachmentName, setAttachmentName] = import_react.useState("");
	const [attachmentMime, setAttachmentMime] = import_react.useState("");
	const [attachmentBase64, setAttachmentBase64] = import_react.useState("");
	const [quietHoursStart, setQuietHoursStart] = import_react.useState("");
	const [quietHoursEnd, setQuietHoursEnd] = import_react.useState("");
	const [tplName, setTplName] = import_react.useState("");
	const [tplCategory, setTplCategory] = import_react.useState("UMUM");
	const [tplContent, setTplContent] = import_react.useState("");
	const [profName, setProfName] = import_react.useState("");
	const [profDesc, setProfDesc] = import_react.useState("");
	const [bcTitle, setBcTitle] = import_react.useState("Broadcast CUYARA");
	const [bcTargets, setBcTargets] = import_react.useState("");
	const [bcMessage, setBcMessage] = import_react.useState("");
	const [bcMinDelaySec, setBcMinDelaySec] = import_react.useState(5);
	const [bcMaxDelaySec, setBcMaxDelaySec] = import_react.useState(15);
	const syncNativeScheduleAlarms = import_react.useCallback((snap) => {
		if (!reliabilityAdapter?.isNativeAndroid || !snap) return;
		const now = Date.now();
		const descriptors = snap.scheduledTasks.filter((t) => t.enabled && !t.paused && typeof t.scheduledAtMs === "number" && t.scheduledAtMs > now && t.status !== "SENT" && t.status !== "EXPIRED").slice(0, 20).map((t) => ({
			alarmId: `sched_${t.id}`,
			title: `Jadwal WA: ${t.title}`,
			body: `Pengiriman ke ${t.targetJid}`,
			triggerAtMs: t.scheduledAtMs,
			category: "SCHEDULE",
			accountId: "scheduler"
		}));
		reliabilityAdapter.syncStudentAlarms(descriptors, "scheduler");
	}, [reliabilityAdapter]);
	const loadAll = import_react.useCallback(async () => {
		if (isMock) return;
		try {
			const [plug, tpls, profs, bcs, groups] = await Promise.all([
				controlApiClient.getLegacyPluginsSnapshot(),
				controlApiClient.listTemplates(),
				controlApiClient.listProfiles(),
				controlApiClient.listBroadcasts(),
				controlApiClient.listJoinedGroups().catch(() => [])
			]);
			setPluginsSnap(plug);
			syncNativeScheduleAlarms(plug);
			setTemplates(tpls);
			setProfiles(profs);
			setBroadcasts(bcs);
			setJoinedGroups(Array.isArray(groups) ? groups : []);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data scheduler.");
		}
	}, [isMock, syncNativeScheduleAlarms]);
	import_react.useEffect(() => {
		loadAll();
	}, [loadAll]);
	const handleAttachmentPick = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (file.size > 0xc00000) {
			setErrorMsg("Ukuran lampiran jadwal maksimal 12 MB.");
			return;
		}
		const b64 = await readFileAsBase64(file);
		setAttachmentBase64(b64);
		setAttachmentName(file.name);
		setAttachmentMime(file.type || "application/octet-stream");
		if (file.type.startsWith("image/")) setMediaType("IMAGE");
		else if (file.type.startsWith("video/")) setMediaType("VIDEO");
		else if (file.type.startsWith("audio/")) setMediaType("AUDIO");
		else setMediaType("DOCUMENT");
	};
	const resetSchedulerForm = () => {
		setEditingTaskId(null);
		setTitle("");
		setTargetType("CHAT");
		setTargetJid("");
		setScheduleMode("ONCE");
		setTimezone("Asia/Jakarta");
		setDateTimeInput("");
		setMessageText("");
		setAttachmentBase64("");
		setAttachmentName("");
		setAttachmentMime("");
		setMediaType("TEXT");
		setQuietHoursStart("");
		setQuietHoursEnd("");
	};
	const handleEditTask = (task) => {
		const tz = task.timezone || "Asia/Jakarta";
		setEditingTaskId(task.id);
		setTitle(task.title);
		if (task.targetJid === "status@broadcast") {
			setTargetType("STORY");
			setTargetJid("");
		} else if (task.targetJid.endsWith("@g.us")) {
			setTargetType("GROUP");
			setTargetJid(task.targetJid);
		} else {
			setTargetType("CHAT");
			setTargetJid(task.targetJid);
		}
		setTimezone(tz);
		const rec = task.recurrence;
		if (rec === "DAILY") setScheduleMode("DAILY");
		else if (rec === "WEEKLY") setScheduleMode("WEEKLY");
		else if (rec === "INTERVAL") setScheduleMode("INTERVAL");
		else setScheduleMode("ONCE");
		if (task.scheduledAtMs) {
			setDateTimeInput(toDatetimeLocalInZone(task.scheduledAtMs, tz));
			const parts = getZonedDateTimeParts(task.scheduledAtMs, tz);
			const pad = (n) => String(n).padStart(2, "0");
			setTimeOfDay(`${pad(parts.hour)}:${pad(parts.minute)}`);
		}
		setIntervalMinutes(task.intervalMinutes || 60);
		if (Array.isArray(task.daysOfWeek) && task.daysOfWeek.length > 0) setDaysOfWeek(task.daysOfWeek);
		setMessageText(task.messagePayload || "");
		setMediaType(task.mediaKind || "TEXT");
		setAttachmentName(task.mediaFileName || "");
		setAttachmentMime(task.mediaMimeType || "");
		setAttachmentBase64("");
		setQuietHoursStart(task.quietHoursEnabled ? task.quietStart : "");
		setQuietHoursEnd(task.quietHoursEnabled ? task.quietEnd : "");
		setErrorMsg(null);
		setNoticeMsg(`Mengedit jadwal "${task.title}". Ubah isian lalu klik Simpan.`);
	};
	const handleSaveTask = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const effectiveTz = timezone || "Asia/Jakarta";
			let scheduledAtMs = null;
			if (scheduleMode === "ONCE") {
				if (dateTimeInput.trim()) {
					const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dateTimeInput.trim());
					if (m) scheduledAtMs = zonedWallTimeToMs(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), effectiveTz);
					else {
						const parsed = new Date(dateTimeInput);
						if (Number.isNaN(parsed.getTime())) throw new Error("Waktu eksekusi satu kali tidak valid.");
						scheduledAtMs = parsed.getTime();
					}
				}
			} else if (scheduleMode === "DAILY" || scheduleMode === "WEEKLY") scheduledAtMs = computeNextScheduledAtMs(scheduleMode, timeOfDay, daysOfWeek, effectiveTz);
			const next = await controlApiClient.upsertScheduledTask({
				id: editingTaskId ?? void 0,
				title: title.trim() || "Jadwal Pesan",
				enabled: true,
				paused: false,
				targetJid: targetType === "STORY" ? "status@broadcast" : targetJid.trim(),
				messagePayload: messageText,
				intervalMinutes: scheduleMode === "INTERVAL" ? Math.max(1, intervalMinutes) : 60,
				quietHoursEnabled: Boolean(quietHoursStart.trim() && quietHoursEnd.trim()),
				quietStart: quietHoursStart.trim() || "22:00",
				quietEnd: quietHoursEnd.trim() || "06:00",
				scheduleKind: scheduleMode === "ONCE" ? "ONE_TIME" : "RECURRING",
				scheduledAtMs,
				timezone: effectiveTz,
				recurrence: scheduleMode === "ONCE" ? "NONE" : scheduleMode,
				daysOfWeek: scheduleMode === "WEEKLY" ? daysOfWeek : void 0,
				mediaKind: mediaType === "TEXT" ? null : mediaType,
				mediaFileName: attachmentName || null,
				mediaMimeType: attachmentMime || null,
				mediaBase64: attachmentBase64 || void 0
			});
			setPluginsSnap(next);
			syncNativeScheduleAlarms(next);
			const wasEdit = Boolean(editingTaskId);
			resetSchedulerForm();
			setNoticeMsg(wasEdit ? "Jadwal pesan diperbarui." : "Jadwal pesan tersimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan jadwal.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveTemplate = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		try {
			setTemplates(await controlApiClient.upsertTemplate({
				name: tplName,
				category: tplCategory,
				content: tplContent
			}));
			setTplName("");
			setTplContent("");
			setNoticeMsg("Template pesan tersimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan template.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveProfile = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		try {
			setProfiles(await controlApiClient.saveProfile(profName, profDesc));
			setProfName("");
			setProfDesc("");
			setNoticeMsg("Profil konfigurasi saat ini tersimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan profil.");
		} finally {
			setBusy(false);
		}
	};
	const handleRunBroadcast = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const targets = bcTargets.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
			const minMs = Math.max(800, Math.round(bcMinDelaySec * 1e3));
			const maxMs = Math.max(minMs, Math.round(bcMaxDelaySec * 1e3));
			const job = await controlApiClient.runBroadcast({
				title: bcTitle,
				targets,
				messageText: bcMessage,
				delayMs: Math.round((minMs + maxMs) / 2),
				minDelayMs: minMs,
				maxDelayMs: maxMs
			});
			setBroadcasts((prev) => [job, ...prev]);
			setNoticeMsg(`Broadcast selesai: ${job.note}`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Broadcast gagal.");
		} finally {
			setBusy(false);
		}
	};
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Scheduler, Templates & Broadcast"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "mt-2 text-sm text-[var(--md-on-surface-variant)]",
			children: "Penjadwalan pesan (`#kirimchat`, `#jadwal`), template, dan broadcast memerlukan runtime backend aktif."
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
						children: language === "id" ? "Scheduler, Template, Profil & Broadcast" : "Scheduler, Templates, Profiles & Broadcast"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
						children: [
							"Mendukung perintah WhatsApp `#kirimchat` & `#jadwal`, lampiran media, pause/resume, dan variabel ",
							"{tanggal}",
							", ",
							"{jam}",
							"."
						]
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setTab("scheduler"),
								className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === "scheduler" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(CalendarClock, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
									"Scheduler (",
									pluginsSnap?.scheduledTasks.length ?? 0,
									")"
								] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setTab("templates"),
								className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === "templates" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(FileText, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Templates & Profiles" })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setTab("broadcast"),
								className: `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === "broadcast" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Radio, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Broadcast" })]
							})
						]
					})]
				}), (errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: `mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]"}`,
					children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
				})]
			}),
			tab === "scheduler" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: editingTaskId ? "Edit Jadwal Pesan" : "Buat Tugas Terjadwal"
						}), editingTaskId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: resetSchedulerForm,
							className: "text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
							children: "Batal Edit"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleSaveTask(e),
						className: "mt-4 space-y-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: title,
								onChange: (e) => setTitle(e.target.value),
								placeholder: "Judul jadwal (misal: Pengingat Pagi)",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: targetType,
									onChange: (e) => setTargetType(e.target.value),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "CHAT",
											children: "Personal Chat"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "GROUP",
											children: "Group Chat (@g.us)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "STORY",
											children: "WhatsApp Story"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: scheduleMode,
									onChange: (e) => setScheduleMode(e.target.value),
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ONCE",
											children: "Sekali (Tanggal & Jam)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DAILY",
											children: "Harian (Daily)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WEEKLY",
											children: "Mingguan (Weekly)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "INTERVAL",
											children: "Interval Menit"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Zona Waktu"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
								value: timezone,
								onChange: (e) => setTimezone(e.target.value),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "Asia/Jakarta",
										children: "WIB — Asia/Jakarta (Default)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "Asia/Makassar",
										children: "WITA — Asia/Makassar"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "Asia/Jayapura",
										children: "WIT — Asia/Jayapura"
									})
								]
							})] }),
							targetType !== "STORY" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										required: true,
										value: targetJid,
										onChange: (e) => setTargetJid(e.target.value),
										placeholder: targetType === "GROUP" ? "120363xxxx@g.us" : "6281234567890",
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
									}),
									targetType === "CHAT" && contacts.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: "",
										onChange: (e) => {
											if (e.target.value) setTargetJid(e.target.value);
										},
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "",
											children: "-- Pilih dari kontak tersinkron --"
										}), contacts.slice(0, 60).map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: c.phoneNumber,
											children: [
												c.name,
												" (",
												c.phoneNumber,
												")"
											]
										}, c.phoneNumber))]
									}),
									targetType === "GROUP" && joinedGroups.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: "",
										onChange: (e) => {
											if (e.target.value) setTargetJid(e.target.value);
										},
										className: "w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "",
											children: "-- Pilih dari grup WhatsApp terhubung --"
										}), joinedGroups.map((g) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: g.transportJid || g.groupId,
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
							scheduleMode === "ONCE" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Tanggal & Jam Eksekusi"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "datetime-local",
								required: true,
								value: dateTimeInput,
								onChange: (e) => setDateTimeInput(e.target.value),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
							})] }),
							(scheduleMode === "DAILY" || scheduleMode === "WEEKLY") && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Jam Eksekusi (HH:mm)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "time",
								value: timeOfDay,
								onChange: (e) => setTimeOfDay(e.target.value),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
							})] }),
							scheduleMode === "WEEKLY" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap gap-1.5 text-[11px]",
								children: [
									"Min",
									"Sen",
									"Sel",
									"Rab",
									"Kam",
									"Jum",
									"Sab"
								].map((lbl, idx) => {
									const active = daysOfWeek.includes(idx);
									return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setDaysOfWeek((prev) => active ? prev.filter((d) => d !== idx) : [...prev, idx]),
										className: `rounded border px-2 py-1 ${active ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-on-surface)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"}`,
										children: lbl
									}, lbl);
								})
							}),
							scheduleMode === "INTERVAL" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Interval (menit)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "number",
								min: 1,
								max: 1440,
								value: intervalMinutes,
								onChange: (e) => setIntervalMinutes(Number(e.target.value)),
								className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: quietHoursStart,
									onChange: (e) => setQuietHoursStart(e.target.value),
									placeholder: "Quiet start (misal 23:00)",
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: quietHoursEnd,
									onChange: (e) => setQuietHoursEnd(e.target.value),
									placeholder: "Quiet end (misal 05:00)",
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 4,
								required: !attachmentBase64,
								value: messageText,
								onChange: (e) => setMessageText(e.target.value),
								placeholder: "Isi pesan / caption (dukung {tanggal}, {jam}, {hari})",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-2 truncate",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: attachmentName || "Lampirkan Foto / Video / Audio / PDF (Opsional)" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "file",
									onChange: (e) => void handleAttachmentPick(e),
									className: "hidden"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "submit",
								disabled: busy,
								className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: "Simpan Tugas Terjadwal"
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Antrean Tugas Terjadwal (",
									pluginsSnap?.scheduledTasks.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: "Cmd: #kirimchat 628xxx|YYYY-MM-DD HH:mm|pesan"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: (pluginsSnap?.scheduledTasks ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-5 text-xs text-[var(--md-on-surface-variant)]",
								children: "Belum ada tugas terjadwal."
							}) : pluginsSnap?.scheduledTasks.map((task) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-3.5 space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
												children: task.title
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "ml-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
												children: [
													task.recurrence && task.recurrence !== "NONE" ? task.recurrence : task.scheduleKind || "RECURRING",
													" ",
													"· ",
													task.mediaKind || "TEXT"
												]
											}),
											task.paused && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "ml-2 rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
												children: "PAUSED"
											})
										] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													onClick: () => void controlApiClient.sendScheduledTaskNow(task.id).then(setPluginsSnap).catch((e) => setErrorMsg(e instanceof Error ? e.message : "Gagal kirim")),
													className: "inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] text-[var(--md-primary)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Send, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Kirim Sekarang" })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => void controlApiClient.pauseScheduledTask(task.id, !task.paused).then(setPluginsSnap),
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)]",
													"aria-label": task.paused ? "Resume" : "Pause",
													children: task.paused ? /* @__PURE__ */ import_jsx_runtime.jsx(Play, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Pause, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => handleEditTask(task),
													"aria-label": `Edit jadwal ${task.title}`,
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => setPendingDelete({
														kind: "task",
														id: task.id,
														label: task.title || task.targetJid
													}),
													"aria-label": `Hapus jadwal ${task.title}`,
													className: "rounded border border-[#FB7185]/40 bg-[#FB7185]/10 p-1 text-[#9F1239] dark:text-[#FB7185]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[var(--md-on-surface-variant)] line-clamp-2",
										children: task.messagePayload
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Target: ", task.targetJid] }),
											task.scheduledAtMs ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
												"Jadwal:",
												" ",
												formatIndonesianDateTimeWithZone(task.scheduledAtMs, { timeZone: task.timezone || "Asia/Jakarta" })
											] }) : /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
												"Interval: ",
												task.intervalMinutes,
												" menit"
											] }),
											task.lastResultNote && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[var(--md-primary)]",
												children: task.lastResultNote
											})
										]
									})
								]
							}, task.id))
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "pt-2 border-t border-black/[0.08] dark:border-white/[0.08]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Riwayat Pengiriman Jadwal (",
									pluginsSnap?.scheduleHistory?.length ?? 0,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-2 max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: (pluginsSnap?.scheduleHistory ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-3.5 text-xs text-[var(--md-on-surface-variant)]",
									children: "Belum ada riwayat pengiriman pesan terjadwal."
								}) : pluginsSnap.scheduleHistory.slice(0, 30).map((h) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 p-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `mr-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${h.status === "SENT" ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : h.status === "EXPIRED" ? "bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]"}`,
												children: h.status
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-semibold text-[var(--md-on-surface)]",
												children: h.taskTitle
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "ml-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: ["→ ", h.targetJid]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
										children: formatIndonesianDateTimeWithZone(h.executedAtMs, { timeZone: "Asia/Jakarta" })
									})]
								}, h.id))
							})]
						})
					]
				})]
			}),
			tab === "templates" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: [
								"Template Pesan (",
								templates.length,
								")"
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveTemplate(e),
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										required: true,
										value: tplName,
										onChange: (e) => setTplName(e.target.value),
										placeholder: "Nama template",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: tplCategory,
										onChange: (e) => setTplCategory(e.target.value),
										placeholder: "Kategori",
										className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 3,
									required: true,
									value: tplContent,
									onChange: (e) => setTplContent(e.target.value),
									placeholder: "Isi template (bisa gunakan {nama}, {tanggal}, {jam})",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									className: "w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: "Simpan Template"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: templates.map((t) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: [
											t.name,
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													"[",
													t.category,
													"]"
												]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setMessageText(t.content);
												setBcMessage(t.content);
												setNoticeMsg(`Template "${t.name}" disalin ke form Scheduler & Broadcast.`);
											},
											className: "text-[11px] text-[var(--md-primary)]",
											children: "Pakai"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setPendingDelete({
												kind: "template",
												id: t.id,
												label: t.name
											}),
											"aria-label": `Hapus template ${t.name}`,
											className: "text-[#9F1239] dark:text-[#FB7185]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: t.content
								})]
							}, t.id))
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookmarkPlus, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[var(--md-on-surface)]",
								children: [
									"Profil Konfigurasi (",
									profiles.length,
									")"
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveProfile(e),
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: profName,
									onChange: (e) => setProfName(e.target.value),
									placeholder: "Nama profil (misal: Mode Kerja / Mode Tidur)",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: profDesc,
									onChange: (e) => setProfDesc(e.target.value),
									placeholder: "Deskripsi profil",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									className: "w-full rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)]",
									children: "Simpan Konfigurasi Aktif sebagai Profil"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: profiles.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
								children: "Belum ada profil konfigurasi tersimpan."
							}) : profiles.map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 p-3 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: p.name
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: p.description
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: async () => {
											await controlApiClient.applyProfile(p.id);
											await onSyncConfigState();
											setNoticeMsg(`Profil "${p.name}" diterapkan.`);
										},
										className: "rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-primary)]",
										children: "Terapkan"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setPendingDelete({
											kind: "profile",
											id: p.id,
											label: p.name
										}),
										"aria-label": `Hapus profil ${p.name}`,
										className: "text-[#9F1239] dark:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
									})]
								})]
							}, p.id))
						})
					]
				})]
			}),
			tab === "broadcast" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: "Broadcast Terkendali (Rate-Limited)"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleRunBroadcast(e),
						className: "mt-4 space-y-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: bcTitle,
								onChange: (e) => setBcTitle(e.target.value),
								placeholder: "Judul Broadcast",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 4,
								required: true,
								value: bcTargets,
								onChange: (e) => setBcTargets(e.target.value),
								placeholder: "Daftar nomor/JID dipisah baris baru atau koma (maks 50 target)\n6281234567890\n120363xxxx@g.us",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 font-mono text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								rows: 4,
								required: true,
								value: bcMessage,
								onChange: (e) => setBcMessage(e.target.value),
								placeholder: "Isi pesan broadcast...",
								className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs text-[var(--md-on-surface)]"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-medium text-[var(--md-on-surface)]",
											children: "Jeda Acak Aman (Anti-Ban)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono text-[11px] text-[var(--md-primary)]",
											children: [
												bcMinDelaySec,
												"–",
												Math.max(bcMinDelaySec, bcMaxDelaySec),
												" detik / pesan"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 gap-2.5 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "space-y-1 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Min (detik)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 1,
												max: 60,
												value: bcMinDelaySec,
												onChange: (e) => {
													const v = Math.max(1, Math.min(60, Number(e.target.value) || 1));
													setBcMinDelaySec(v);
													if (bcMaxDelaySec < v) setBcMaxDelaySec(v);
												},
												className: "w-full rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "space-y-1 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Max (detik)" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: 1,
												max: 60,
												value: bcMaxDelaySec,
												onChange: (e) => {
													const v = Math.max(bcMinDelaySec, Math.min(60, Number(e.target.value) || bcMinDelaySec));
													setBcMaxDelaySec(v);
												},
												className: "w-full rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
											})]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap gap-1.5 pt-0.5",
										children: [
											{
												label: "Cepat (2–5s)",
												min: 2,
												max: 5
											},
											{
												label: "Aman (5–15s)",
												min: 5,
												max: 15
											},
											{
												label: "Ekstra Aman (10–25s)",
												min: 10,
												max: 25
											}
										].map((p) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setBcMinDelaySec(p.min);
												setBcMaxDelaySec(p.max);
											},
											className: `rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${bcMinDelaySec === p.min && bcMaxDelaySec === p.max ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: p.label
										}, p.label))
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "submit",
								disabled: busy,
								className: "w-full min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
								children: "Jalankan Broadcast Aman"
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: [
							"Riwayat Broadcast (",
							broadcasts.length,
							")"
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
						children: broadcasts.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
							children: "Belum ada riwayat broadcast."
						}) : broadcasts.map((job) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-3.5 text-xs space-y-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: job.title
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[var(--md-primary)]",
										children: job.status
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: job.note
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
									children: formatIndonesianDateTime(job.createdAtMs)
								})
							]
						}, job.id))
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingDelete),
				title: pendingDelete?.kind === "task" ? "Hapus Jadwal Pesan?" : pendingDelete?.kind === "template" ? "Hapus Template Pesan?" : "Hapus Profil Konfigurasi?",
				description: pendingDelete ? `"${pendingDelete.label}" akan dihapus permanen dari daftar.` : "",
				confirmLabel: "Ya, Hapus",
				busy,
				onCancel: () => setPendingDelete(null),
				onConfirm: () => {
					if (!pendingDelete) return;
					(async () => {
						setBusy(true);
						setErrorMsg(null);
						try {
							if (pendingDelete.kind === "task") setPluginsSnap(await controlApiClient.deleteScheduledTask(pendingDelete.id));
							else if (pendingDelete.kind === "template") setTemplates(await controlApiClient.deleteTemplate(pendingDelete.id));
							else setProfiles(await controlApiClient.deleteProfile(pendingDelete.id));
							setPendingDelete(null);
						} catch (err) {
							setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus item.");
						} finally {
							setBusy(false);
						}
					})();
				}
			})
		]
	});
};
export { SchedulerBroadcastView };
