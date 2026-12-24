import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { B as normalizePhoneNumberInput, Dt as ShieldBan, Et as ShieldCheck, Xt as Info, gt as Users, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { t as Star } from "./star-DzFoGrTI.js";
import { t as Plus } from "./plus-C0fnGjlw.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
// src/components/ListsFilterView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ListsFilterView = ({ config, contacts, onUpdateConfig }) => {
	const lang = config.language;
	const [blackInput, setBlackInput] = import_react.useState("");
	const [whiteInput, setWhiteInput] = import_react.useState("");
	const [priorityInput, setPriorityInput] = import_react.useState("");
	const [blackError, setBlackError] = import_react.useState(null);
	const [whiteError, setWhiteError] = import_react.useState(null);
	const [priorityError, setPriorityError] = import_react.useState(null);
	const priorityNumbers = config.priorityNumbers ?? [];
	const filterModeLabel = config.whiteList.length > 0 ? lang === "id" ? "Mode Whitelist Aktif — Hanya nomor di Whitelist yang statusnya dibaca" : "Whitelist Mode Active — Only numbers in Whitelist are processed" : config.blackList.length > 0 ? lang === "id" ? "Mode Blacklist Aktif — Semua kontak dibaca kecuali yang ada di Blacklist" : "Blacklist Mode Active — All contacts processed except those in Blacklist" : lang === "id" ? "Mode Semua Kontak — Blacklist & Whitelist kosong, semua kontak dibaca" : "All Contacts Mode — Both lists empty, all contacts processed";
	const handleAddNumber = (target, rawValue) => {
		const normalized = normalizePhoneNumberInput(rawValue);
		const setErr = target === "blackList" ? setBlackError : target === "whiteList" ? setWhiteError : setPriorityError;
		if (normalized.length < 7) {
			setErr(lang === "id" ? "Masukkan nomor WhatsApp minimal 7 digit (mis. 6281234567890)." : "Enter a valid phone number (min. 7 digits).");
			return;
		}
		setErr(null);
		const current = config[target] ?? [];
		if (current.includes(normalized)) {
			setErr(lang === "id" ? "Nomor sudah terdaftar di daftar ini." : "Number already in list.");
			return;
		}
		onUpdateConfig({ [target]: [...current, normalized] });
		if (target === "blackList") setBlackInput("");
		else if (target === "whiteList") setWhiteInput("");
		else setPriorityInput("");
	};
	const handleRemoveNumber = (target, num) => {
		const current = config[target] ?? [];
		onUpdateConfig({ [target]: current.filter((item) => item !== num) });
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 flex items-start gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(Info, {
					className: "mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]",
					"aria-hidden": "true"
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "font-semibold text-[var(--md-on-surface)]",
						children: filterModeLabel
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[var(--md-on-surface-variant)]",
						children: lang === "id" ? "Sesuai perilaku CUYARA Core: jika whiteList tidak kosong, hanya nomor whiteList yang dibaca. Nomor Prioritas (#prioritas) meneruskan otomatis chat personal, story, anti-delete, dan anti-edit ke tujuan aktif (#tujuan)." : "Matches CUYARA Core behavior: if whiteList is non-empty, only whiteList numbers are read. Priority numbers (#prioritas) automatically forward personal chats, stories, anti-delete, and anti-edit reports to the active target (#tujuan)."
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 gap-6 lg:grid-cols-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldBan, {
										className: "h-4 w-4 text-[#9F1239] dark:text-[#FB7185]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
										className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
										children: [
											"Blacklist (",
											config.blackList.length,
											")"
										]
									})]
								}), config.blackList.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ blackList: [] }),
									className: "text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("blackList", blackInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: blackInput,
									onChange: (e) => setBlackInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to blacklist",
									className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							blackError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								role: "alert",
								className: "text-xs font-medium text-[#9F1239] dark:text-[#FB7185]",
								children: blackError
							}),
							config.blackList.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Belum ada nomor di Blacklist." : "No numbers in Blacklist."
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
								className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: config.blackList.map((num) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[var(--md-on-surface)]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleRemoveNumber("blackList", num),
										"aria-label": `Remove ${num} from blacklist`,
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
										className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
										children: [
											"Whitelist (",
											config.whiteList.length,
											")"
										]
									})]
								}), config.whiteList.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ whiteList: [] }),
									className: "text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("whiteList", whiteInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: whiteInput,
									onChange: (e) => setWhiteInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to whitelist",
									className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							whiteError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								role: "alert",
								className: "text-xs font-medium text-[#9F1239] dark:text-[#FB7185]",
								children: whiteError
							}),
							config.whiteList.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Belum ada nomor di Whitelist." : "No numbers in Whitelist."
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
								className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: config.whiteList.map((num) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[var(--md-on-surface)]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleRemoveNumber("whiteList", num),
										"aria-label": `Remove ${num} from whitelist`,
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Star, {
										className: "h-4 w-4 text-[#92400E] dark:text-[#FBBF24]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
										children: lang === "id" ? `Prioritas (${priorityNumbers.length})` : `Priority (${priorityNumbers.length})`
									})]
								}), priorityNumbers.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ priorityNumbers: [] }),
									className: "text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("priorityNumbers", priorityInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: priorityInput,
									onChange: (e) => setPriorityInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to priority list",
									className: "min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							priorityError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								role: "alert",
								className: "text-xs font-medium text-[#9F1239] dark:text-[#FB7185]",
								children: priorityError
							}),
							priorityNumbers.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Belum ada nomor Prioritas (#prioritas add nomor)." : "No Priority numbers (#prioritas add number)."
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
								className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
								children: priorityNumbers.map((num) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[#92400E] dark:text-[#FBBF24]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleRemoveNumber("priorityNumbers", num),
										"aria-label": `Remove ${num} from priority list`,
										className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Pilih Cepat dari Kontak Tersinkron" : "Quick Pick from Synced Contacts"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: lang === "id" ? "Tambahkan kontak langsung ke Blacklist, Whitelist, atau Nomor Prioritas." : "Add contacts directly to Blacklist, Whitelist, or Priority list."
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
					children: contacts.map((contact) => {
						const inBlack = config.blackList.includes(contact.phoneNumber);
						const inWhite = config.whiteList.includes(contact.phoneNumber);
						const inPriority = priorityNumbers.includes(contact.phoneNumber);
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3 py-3 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: contact.name
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-[var(--md-on-surface-variant)]",
									children: formatPhoneWithSensor(contact.phoneNumber, config.sensorNomor)
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: inBlack,
										onClick: () => handleAddNumber("blackList", contact.phoneNumber),
										className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[#9F1239] dark:text-[#FB7185] hover:border-[#FB7185]/60 disabled:opacity-40",
										children: inBlack ? "In Blacklist" : "+ Blacklist"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: inWhite,
										onClick: () => handleAddNumber("whiteList", contact.phoneNumber),
										className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60 disabled:opacity-40",
										children: inWhite ? "In Whitelist" : "+ Whitelist"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: inPriority,
										onClick: () => handleAddNumber("priorityNumbers", contact.phoneNumber),
										className: "rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[#92400E] dark:text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-40",
										children: inPriority ? "In Prioritas" : "+ Prioritas"
									})
								]
							})]
						}, contact.jid);
					})
				})]
			})
		]
	});
};
export { ListsFilterView };
