import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { C as ConfirmActionModal, Ct as Smartphone, Mt as RotateCw, N as controlApiClient, Nt as RotateCcw, _n as Bell, s as formatIndonesianDateTimeWithZone, xn as AlarmClock } from "./index-C9LcbYVl.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Clock } from "./clock-D67shP_E.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Pencil } from "./pencil-ykgFqvfE.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as Save } from "./save-DHvXHLz_.js";
import { t as Square } from "./square-CJ0bCxnL.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as X } from "./x-D50sVOrZ.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ListTodo = createLucideIcon("list-todo", [
	["path", {
		d: "M13 5h8",
		key: "a7qcls"
	}],
	["path", {
		d: "M13 12h8",
		key: "h98zly"
	}],
	["path", {
		d: "M13 19h8",
		key: "c3s6r1"
	}],
	["path", {
		d: "m3 17 2 2 4-4",
		key: "1jhpwq"
	}],
	["rect", {
		x: "3",
		y: "4",
		width: "6",
		height: "6",
		rx: "1",
		key: "cif1o7"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SquareCheckBig = createLucideIcon("square-check-big", [["path", {
	d: "M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344",
	key: "2acyp4"
}], ["path", {
	d: "m9 11 3 3L22 4",
	key: "1pflzl"
}]]);
// src/components/PersonalReminderTodoView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function todayYmdInJakarta() {
	try {
		const parts = new Intl.DateTimeFormat("en-CA", {
			timeZone: "Asia/Jakarta",
			year: "numeric",
			month: "2-digit",
			day: "2-digit"
		}).formatToParts(/* @__PURE__ */ new Date());
		const map = new Map(parts.map((p) => [p.type, p.value]));
		return `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
	} catch {
		return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
	}
}
var PersonalReminderTodoView = ({ language, isMock, botId = "default", contacts = [], reliabilityAdapter }) => {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(() => !isMock);
	const [mutating, setMutating] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [pendingConfirm, setPendingConfirm] = import_react.useState(null);
	const [ownerJidInput, setOwnerJidInput] = import_react.useState("");
	const [defaultChannel, setDefaultChannel] = import_react.useState("BOTH");
	const [timeZoneInput, setTimeZoneInput] = import_react.useState("Asia/Jakarta");
	const [editingReminderId, setEditingReminderId] = import_react.useState(null);
	const [remTitle, setRemTitle] = import_react.useState("");
	const [remMessage, setRemMessage] = import_react.useState("");
	const [remDateYmd, setRemDateYmd] = import_react.useState(() => todayYmdInJakarta());
	const [remTimeHhMm, setRemTimeHhMm] = import_react.useState("09:00");
	const [remRepeat, setRemRepeat] = import_react.useState("ONCE");
	const [remChannel, setRemChannel] = import_react.useState("BOTH");
	const [remTargetJid, setRemTargetJid] = import_react.useState("");
	const [remSnoozeDefault, setRemSnoozeDefault] = import_react.useState(10);
	const [reminderFilter, setReminderFilter] = import_react.useState("ALL");
	const [editingTodoId, setEditingTodoId] = import_react.useState(null);
	const [todoTitle, setTodoTitle] = import_react.useState("");
	const [todoNotes, setTodoNotes] = import_react.useState("");
	const [todoPriority, setTodoPriority] = import_react.useState("NORMAL");
	const [todoDueDate, setTodoDueDate] = import_react.useState("");
	const [todoDueTime, setTodoDueTime] = import_react.useState("");
	const [todoFilter, setTodoFilter] = import_react.useState("ALL");
	const syncNativeAlarms = import_react.useCallback((snap) => {
		if (!reliabilityAdapter) return;
		if (!reliabilityAdapter.getStatus().isNativeAndroid) return;
		const nowMs = Date.now();
		for (const rem of snap.reminders) {
			const alarmId = `personal_rem_${rem.id}`;
			if (rem.status !== "COMPLETED" && (rem.channel === "ANDROID_LOCAL" || rem.channel === "BOTH") && rem.nextTriggerAtMs > nowMs - 6e4) reliabilityAdapter.scheduleStudentAlarm({
				alarmId,
				title: `CUYARA Reminder: ${rem.title}`,
				body: rem.message || rem.title,
				triggerAtMs: Math.max(nowMs + 1500, rem.nextTriggerAtMs),
				category: "SCHEDULE",
				accountId: botId || "default"
			});
			else reliabilityAdapter.cancelStudentAlarm(alarmId);
		}
	}, [botId, reliabilityAdapter]);
	const applySnapshot = import_react.useCallback((next) => {
		setSnapshot(next);
		setOwnerJidInput(next.ownerNotificationJid || "");
		setDefaultChannel(next.defaultChannel || "BOTH");
		setTimeZoneInput(next.timeZone || "Asia/Jakarta");
		syncNativeAlarms(next);
	}, [syncNativeAlarms]);
	const loadData = import_react.useCallback(async () => {
		if (isMock) {
			setLoading(false);
			return;
		}
		setLoading(true);
		setErrorMsg(null);
		try {
			const snap = await controlApiClient.getPersonalReminders();
			applySnapshot(snap);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data Personal Reminder & To-Do.");
		} finally {
			setLoading(false);
		}
	}, [applySnapshot, isMock]);
	import_react.useEffect(() => {
		loadData();
	}, [loadData, botId]);
	const handleSaveSettings = async (e) => {
		e.preventDefault();
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = await controlApiClient.updatePersonalReminderSettings({
				ownerNotificationJid: ownerJidInput.trim(),
				defaultChannel,
				timeZone: timeZoneInput
			});
			applySnapshot(next);
			setNoticeMsg("Pengaturan notifikasi Personal Reminder berhasil disimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
		} finally {
			setMutating(false);
		}
	};
	const resetReminderForm = () => {
		setEditingReminderId(null);
		setRemTitle("");
		setRemMessage("");
		setRemDateYmd(todayYmdInJakarta());
		setRemTimeHhMm("09:00");
		setRemRepeat("ONCE");
		setRemChannel(snapshot?.defaultChannel ?? "BOTH");
		setRemTargetJid("");
		setRemSnoozeDefault(10);
	};
	const startEditReminder = (rem) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setEditingReminderId(rem.id);
		setRemTitle(rem.title);
		setRemMessage(rem.message);
		setRemDateYmd(rem.scheduleDateYmd);
		setRemTimeHhMm(rem.scheduleTimeHhMm);
		setRemRepeat(rem.repeat);
		setRemChannel(rem.channel);
		setRemTargetJid(rem.targetJid);
		setRemSnoozeDefault(rem.snoozeMinutesDefault || 10);
	};
	const handleSaveReminder = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!remTitle.trim()) {
			setErrorMsg("Judul pengingat wajib diisi.");
			return;
		}
		setMutating(true);
		try {
			const res = await controlApiClient.upsertPersonalReminder({
				id: editingReminderId ?? void 0,
				title: remTitle.trim(),
				message: remMessage.trim(),
				scheduleDateYmd: remDateYmd,
				scheduleTimeHhMm: remTimeHhMm,
				repeat: remRepeat,
				timeZone: timeZoneInput || "Asia/Jakarta",
				channel: remChannel,
				targetJid: remTargetJid.trim(),
				snoozeMinutesDefault: remSnoozeDefault
			});
			applySnapshot(res.snapshot);
			setNoticeMsg(editingReminderId ? `Pengingat "${res.item.title}" diperbarui.` : `Pengingat "${res.item.title}" dijadwalkan.`);
			resetReminderForm();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleSnoozeReminder = async (rem, minutes) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.snoozePersonalReminder(rem.id, minutes);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" ditunda ${minutes} menit.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menunda pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleCompleteReminder = async (rem) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.completePersonalReminder(rem.id);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" ditandai selesai.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyelesaikan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleReactivateReminder = async (rem) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.reactivatePersonalReminder(rem.id);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" diaktifkan kembali.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengaktifkan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const resetTodoForm = () => {
		setEditingTodoId(null);
		setTodoTitle("");
		setTodoNotes("");
		setTodoPriority("NORMAL");
		setTodoDueDate("");
		setTodoDueTime("");
	};
	const startEditTodo = (todo) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setEditingTodoId(todo.id);
		setTodoTitle(todo.title);
		setTodoNotes(todo.notes);
		setTodoPriority(todo.priority);
		setTodoDueDate(todo.dueDateYmd);
		setTodoDueTime(todo.dueTimeHhMm);
	};
	const handleSaveTodo = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!todoTitle.trim()) {
			setErrorMsg("Judul tugas to-do wajib diisi.");
			return;
		}
		setMutating(true);
		try {
			const res = await controlApiClient.upsertPersonalTodo({
				id: editingTodoId ?? void 0,
				title: todoTitle.trim(),
				notes: todoNotes.trim(),
				priority: todoPriority,
				dueDateYmd: todoDueDate,
				dueTimeHhMm: todoDueTime
			});
			applySnapshot(res.snapshot);
			setNoticeMsg(editingTodoId ? `To-Do "${res.item.title}" diperbarui.` : `To-Do "${res.item.title}" ditambahkan.`);
			resetTodoForm();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan to-do.");
		} finally {
			setMutating(false);
		}
	};
	const handleToggleTodo = async (todo) => {
		setMutating(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.togglePersonalTodo(todo.id);
			applySnapshot(res.snapshot);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui status to-do.");
		} finally {
			setMutating(false);
		}
	};
	const executeConfirmedAction = async () => {
		if (!pendingConfirm) return;
		const act = pendingConfirm;
		setPendingConfirm(null);
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (act.kind === "deleteReminder") {
				const res = await controlApiClient.deletePersonalReminder(act.id);
				reliabilityAdapter?.cancelStudentAlarm(`personal_rem_${act.id}`);
				applySnapshot(res.snapshot);
				setNoticeMsg(`Pengingat "${act.label}" dihapus.`);
			} else if (act.kind === "deleteTodo") {
				const res = await controlApiClient.deletePersonalTodo(act.id);
				applySnapshot(res.snapshot);
				setNoticeMsg(`To-Do "${act.label}" dihapus.`);
			} else if (act.kind === "clearCompletedTodos") {
				const res = await controlApiClient.clearCompletedPersonalTodos();
				applySnapshot(res.snapshot);
				setNoticeMsg(`${res.cleared} to-do selesai dibersihkan.`);
			} else if (act.kind === "clearLogs") {
				const next = await controlApiClient.clearPersonalReminderLogs();
				applySnapshot(next);
				setNoticeMsg("Log pengiriman pengingat dibersihkan.");
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memproses tindakan.");
		} finally {
			setMutating(false);
		}
	};
	const filteredReminders = import_react.useMemo(() => {
		const list = snapshot?.reminders ?? [];
		if (reminderFilter === "ACTIVE") return list.filter((r) => r.status !== "COMPLETED");
		if (reminderFilter === "COMPLETED") return list.filter((r) => r.status === "COMPLETED");
		return list;
	}, [snapshot?.reminders, reminderFilter]);
	const filteredTodos = import_react.useMemo(() => {
		const list = snapshot?.todos ?? [];
		if (todoFilter === "OPEN") return list.filter((t) => !t.completed);
		if (todoFilter === "DONE") return list.filter((t) => t.completed);
		return list;
	}, [snapshot?.todos, todoFilter]);
	const activeRemindersCount = (snapshot?.reminders ?? []).filter((r) => r.status !== "COMPLETED").length;
	const openTodosCount = (snapshot?.todos ?? []).filter((t) => !t.completed).length;
	const doneTodosCount = (snapshot?.todos ?? []).filter((t) => t.completed).length;
	if (isMock) return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
			children: "Reminder & To-Do Pribadi"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-sm text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Jalankan runtime Node.js lokal agar pengingat #ingat dan daftar #todo tersimpan persisten dan dapat mengirim notifikasi WhatsApp/Android." : "Start the local Node.js runtime to persist personal reminders (#ingat) and to-dos (#todo) with WhatsApp/Android notifications."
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
									/* @__PURE__ */ import_jsx_runtime.jsx(AlarmClock, { className: "h-4 w-4 text-[var(--md-primary)]" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
										children: language === "id" ? "Personal Reminder & To-Do" : "Personal Reminder & To-Do"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
										children: "100% Lokal · Tanpa Gemini Key"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: language === "id" ? "Kelola pengingat pribadi (#ingat) dengan snooze & pengulangan serta daftar tugas (#todo) yang tersimpan persisten dan anti notifikasi ganda." : "Manage personal reminders (#ingat) with snooze & recurrence plus persistent personal tasks (#todo) with duplicate prevention."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap items-center gap-2 shrink-0",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: loading || mutating,
								onClick: () => void loadData(),
								className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Muat Ulang" : "Reload" })]
							})
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Pengingat Aktif"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-display text-xl font-bold text-[var(--md-on-surface)]",
									children: activeRemindersCount
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "To-Do Terbuka"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-display text-xl font-bold text-[var(--md-primary)]",
									children: openTodosCount
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "To-Do Selesai"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-display text-xl font-bold text-[var(--md-primary)]",
									children: doneTodosCount
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Zona Waktu Default"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-mono text-sm font-semibold text-[var(--md-on-surface)]",
									children: snapshot?.timeZone || "Asia/Jakarta"
								})]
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
					loading && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Memuat Reminder & To-Do..." })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handleSaveSettings(e),
						className: "grid gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 md:grid-cols-12",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[11px] text-[var(--md-on-surface-variant)]",
										children: "Nomor Owner Notifikasi WhatsApp (Opsional)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: ownerJidInput,
										onChange: (e) => setOwnerJidInput(e.target.value),
										placeholder: "Kosong = gunakan nomor pemilik bot terhubung (atau isi 628xxx)",
										className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
									}),
									contacts.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: "",
										onChange: (e) => {
											if (e.target.value) setOwnerJidInput(e.target.value);
										},
										className: "mt-1.5 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "",
											children: "-- Pilih cepat dari kontak tersinkron --"
										}), contacts.slice(0, 50).map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: c.phoneNumber,
											children: [
												c.name,
												" (",
												c.phoneNumber,
												")"
											]
										}, c.phoneNumber))]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Kanal Notifikasi Default"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: defaultChannel,
									onChange: (e) => setDefaultChannel(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "BOTH",
											children: "WhatsApp Owner + Notifikasi Android"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WHATSAPP_OWNER",
											children: "WhatsApp Owner Saja"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ANDROID_LOCAL",
											children: "Notifikasi Android Lokal Saja"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Zona Waktu"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: timeZoneInput,
									onChange: (e) => setTimeZoneInput(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "Asia/Jakarta",
											children: "Asia/Jakarta (WIB)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "Asia/Makassar",
											children: "Asia/Makassar (WITA)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "Asia/Jayapura",
											children: "Asia/Jayapura (WIT)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "UTC",
											children: "UTC"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "md:col-span-2 flex items-end",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: mutating,
									className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Simpan" })]
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "md:col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/[0.06] dark:border-white/[0.056] pt-2.5 text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Perintah WhatsApp:" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
										children: "#ingat 15:00 bayar listrik"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
										children: "#ingat daily 07:00 minum air"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
										children: "#ingat snooze 1 15"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]",
										children: "#todo tambah beli kebutuhan rumah"
									})
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-5 lg:col-span-7",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bell, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: editingReminderId ? "Edit Pengingat" : "Tambah Pengingat Pribadi"
								})]
							}), editingReminderId && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: resetReminderForm,
								className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Batal Edit" })]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveReminder(e),
							className: "grid gap-3 sm:grid-cols-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs text-[var(--md-on-surface-variant)]",
										children: "Judul Pengingat"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										required: true,
										value: remTitle,
										onChange: (e) => setRemTitle(e.target.value),
										placeholder: "Contoh: Bayar listrik bulanan",
										className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs text-[var(--md-on-surface-variant)]",
										children: "Isi Pesan Tambahan (Opsional)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: remMessage,
										onChange: (e) => setRemMessage(e.target.value),
										placeholder: "Detail atau nominal pengingat...",
										className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Tanggal"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "date",
									value: remDateYmd,
									onChange: (e) => setRemDateYmd(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Jam (WIB)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "time",
									value: remTimeHhMm,
									onChange: (e) => setRemTimeHhMm(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Pengulangan"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: remRepeat,
									onChange: (e) => setRemRepeat(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ONCE",
											children: "Sekali (ONCE)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "DAILY",
											children: "Harian (DAILY)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WEEKLY",
											children: "Mingguan (WEEKLY)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "MONTHLY",
											children: "Bulanan (MONTHLY)"
										})
									]
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Kanal Pengingat"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: remChannel,
									onChange: (e) => setRemChannel(e.target.value),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "BOTH",
											children: "WhatsApp + Android Alarm"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WHATSAPP_OWNER",
											children: "WhatsApp Owner Saja"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ANDROID_LOCAL",
											children: "Android Notifikasi Saja"
										})
									]
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Snooze Default (Menit)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 1,
									max: 1440,
									value: remSnoozeDefault,
									onChange: (e) => setRemSnoozeDefault(Math.max(1, Number(e.target.value) || 10)),
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Override Nomor WA (Opsional)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: remTargetJid,
									onChange: (e) => setRemTargetJid(e.target.value),
									placeholder: "Kosong = nomor owner",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "sm:col-span-2",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: mutating,
										className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: [editingReminderId ? /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: editingReminderId ? "Simpan Perubahan Pengingat" : "Jadwalkan Pengingat" })]
									})
								})
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Daftar Pengingat (",
									filteredReminders.length,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]",
								children: [
									"ALL",
									"ACTIVE",
									"COMPLETED"
								].map((f) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setReminderFilter(f),
									className: `rounded px-2 py-0.5 font-mono font-semibold ${reminderFilter === f ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: f === "ALL" ? "Semua" : f === "ACTIVE" ? "Aktif" : "Selesai"
								}, f))
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: filteredReminders.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
								children: [
									"Belum ada pengingat pada filter ini. Tambahkan di atas atau ketik",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "font-mono text-[var(--md-primary)]",
										children: "#ingat 15:00 bayar listrik"
									}),
									" di WhatsApp."
								]
							}) : filteredReminders.map((rem) => {
								const isCompleted = rem.status === "COMPLETED";
								return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: `p-3.5 space-y-2 ${editingReminderId === rem.id ? "bg-[var(--md-primary-container)]/10" : ""}`,
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0 space-y-1",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex flex-wrap items-center gap-1.5",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: `rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${rem.status === "ACTIVE" ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : rem.status === "SNOOZED" ? "bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
															children: rem.status
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]",
															children: rem.repeat
														}),
														/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
															className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "h-2.5 w-2.5" }), rem.channel]
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
															className: `text-xs font-bold ${isCompleted ? "line-through text-[var(--md-on-surface-variant)]" : "text-[var(--md-on-surface)]"}`,
															children: rem.title
														})
													]
												}),
												rem.message && rem.message !== rem.title && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-on-surface-variant)] break-words",
													children: rem.message
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "inline-flex items-center gap-1 text-[var(--md-on-surface)]",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx(Clock, { className: "h-3 w-3 text-[var(--md-primary)]" }),
															rem.scheduleDateYmd,
															" ",
															rem.scheduleTimeHhMm,
															" (",
															rem.timeZone,
															")"
														]
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
														"· Terpicu ",
														rem.triggerCount,
														"x"
													] })]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1 shrink-0",
											children: [
												!isCompleted && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [[
													5,
													10,
													30
												].map((mins) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleSnoozeReminder(rem, mins),
													title: `Snooze +${mins} menit`,
													className: "rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-50",
													children: [
														"+",
														mins,
														"m"
													]
												}, mins)), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleCompleteReminder(rem),
													className: "rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 disabled:opacity-50",
													children: "Selesai"
												})] }),
												isCompleted && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleReactivateReminder(rem),
													className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan" })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: mutating,
													onClick: () => startEditReminder(rem),
													"aria-label": `Edit pengingat ${rem.title}`,
													className: "p-1.5 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: mutating,
													onClick: () => setPendingConfirm({
														kind: "deleteReminder",
														id: rem.id,
														label: rem.title
													}),
													"aria-label": `Hapus pengingat ${rem.title}`,
													className: "p-1.5 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
												})
											]
										})]
									})
								}, rem.id);
							})
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-5 lg:col-span-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ListTodo, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
									children: editingTodoId ? "Edit To-Do Pribadi" : "Tambah To-Do Pribadi"
								})]
							}), editingTodoId && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: resetTodoForm,
								className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Batal" })]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveTodo(e),
							className: "space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Judul Tugas"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: todoTitle,
									onChange: (e) => setTodoTitle(e.target.value),
									placeholder: "Contoh: Beli kebutuhan rumah",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs text-[var(--md-on-surface-variant)]",
									children: "Catatan (Opsional)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
									rows: 2,
									value: todoNotes,
									onChange: (e) => setTodoNotes(e.target.value),
									placeholder: "Detail singkat atau daftar barang...",
									className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Prioritas"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: todoPriority,
											onChange: (e) => setTodoPriority(e.target.value),
											className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 text-xs text-[var(--md-on-surface)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "LOW",
													children: "LOW"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "NORMAL",
													children: "NORMAL"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "HIGH",
													children: "HIGH"
												})
											]
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Tenggat (Opsional)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "date",
											value: todoDueDate,
											onChange: (e) => setTodoDueDate(e.target.value),
											className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 font-mono text-[11px] text-[var(--md-on-surface)]"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[11px] text-[var(--md-on-surface-variant)]",
											children: "Jam (Opsional)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "time",
											value: todoDueTime,
											onChange: (e) => setTodoDueTime(e.target.value),
											className: "mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 font-mono text-[11px] text-[var(--md-on-surface)]"
										})] })
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: mutating,
									className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: [editingTodoId ? /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: editingTodoId ? "Simpan Perubahan To-Do" : "Tambah To-Do" })]
								})
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: [
									"Daftar To-Do (",
									filteredTodos.length,
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [doneTodosCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({ kind: "clearCompletedTodos" }),
									className: "text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: [
										"Hapus Selesai (",
										doneTodosCount,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]",
									children: [
										"ALL",
										"OPEN",
										"DONE"
									].map((f) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setTodoFilter(f),
										className: `rounded px-2 py-0.5 font-mono font-semibold ${todoFilter === f ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: f === "ALL" ? "Semua" : f === "OPEN" ? "Belum" : "Selesai"
									}, f))
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: filteredTodos.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
								children: [
									"Belum ada tugas to-do. Tambahkan di atas atau kirim",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "font-mono text-[var(--md-primary)]",
										children: "#todo tambah beli kebutuhan rumah"
									}),
									"."
								]
							}) : filteredTodos.map((todo) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: `flex items-start gap-2.5 p-3.5 ${editingTodoId === todo.id ? "bg-[var(--md-primary-container)]/10" : ""}`,
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: mutating,
										onClick: () => void handleToggleTodo(todo),
										"aria-label": `Tandai ${todo.title}`,
										className: "mt-0.5 text-[var(--md-primary)] hover:text-[var(--md-primary)]",
										children: todo.completed ? /* @__PURE__ */ import_jsx_runtime.jsx(SquareCheckBig, { className: "h-4 w-4 text-[var(--md-primary)]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Square, { className: "h-4 w-4" })
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 flex-1 space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${todo.priority === "HIGH" ? "bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]" : todo.priority === "NORMAL" ? "bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)]"}`,
													children: todo.priority
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `text-xs font-semibold break-words ${todo.completed ? "line-through text-[var(--md-on-surface-variant)]" : "text-[var(--md-on-surface)]"}`,
													children: todo.title
												})]
											}),
											todo.notes && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-variant)] break-words",
												children: todo.notes
											}),
											(todo.dueDateYmd || todo.dueTimeHhMm) && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
												children: [
													"Target: ",
													todo.dueDateYmd || "-",
													" ",
													todo.dueTimeHhMm || ""
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1 shrink-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: mutating,
											onClick: () => startEditTodo(todo),
											"aria-label": `Edit to-do ${todo.title}`,
											className: "p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Pencil, { className: "h-3.5 w-3.5" })
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: mutating,
											onClick: () => setPendingConfirm({
												kind: "deleteTodo",
												id: todo.id,
												label: todo.title
											}),
											"aria-label": `Hapus to-do ${todo.title}`,
											className: "p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
										})]
									})
								]
							}, todo.id))
						})]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
						children: [
							"Log Pengiriman Pengingat (",
							snapshot?.logs.length ?? 0,
							")"
						]
					}), (snapshot?.logs.length ?? 0) > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						disabled: mutating,
						onClick: () => setPendingConfirm({ kind: "clearLogs" }),
						className: "text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:underline",
						children: "Bersihkan Log"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-60 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
					children: (snapshot?.logs ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
						children: "Belum ada riwayat pemicu pengingat."
					}) : snapshot.logs.slice(0, 40).map((log) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-3 text-xs space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-1.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${log.status === "DELIVERED" ? "bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : log.status === "LOCAL_TRIGGERED" ? "bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]" : "bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185]"}`,
										children: log.status
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[var(--md-primary)]",
										children: log.channel
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: log.title
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: formatIndonesianDateTimeWithZone(log.triggeredAtMs, { timeZone: snapshot?.timeZone || "Asia/Jakarta" })
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: log.detail
						})]
					}, log.id))
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.kind === "clearLogs" ? "Bersihkan Log Pengingat?" : pendingConfirm?.kind === "clearCompletedTodos" ? "Hapus Semua To-Do Selesai?" : pendingConfirm?.kind === "deleteTodo" ? "Hapus To-Do?" : "Hapus Pengingat?",
				description: pendingConfirm?.kind === "clearLogs" ? "Seluruh riwayat pengiriman pengingat akan dihapus permanen." : pendingConfirm?.kind === "clearCompletedTodos" ? "Seluruh tugas to-do yang sudah selesai akan dihapus permanen." : pendingConfirm && "label" in pendingConfirm ? `Konfirmasi penghapusan "${pendingConfirm.label}". Tindakan ini tidak dapat dibatalkan.` : "",
				confirmLabel: "Ya, Hapus",
				cancelLabel: "Batal",
				busy: mutating,
				onConfirm: () => void executeConfirmedAction(),
				onCancel: () => setPendingConfirm(null)
			})
		]
	});
};
export { PersonalReminderTodoView };
