import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { $ as PagedLoaderController, Dt as ShieldBan, Et as ShieldCheck, Nt as RotateCcw, Pt as RefreshCw, Rt as Play, at as groupMediaByDate, cn as Download, ct as normalizeContactRecord, dt as paginateAndFilterMedia, et as formatFriendlyFetchError, ft as savePersistedContactsMediaState, gt as Users, it as groupContactsByMode, jt as Search, lt as normalizeMediaRecord, nt as getMediaKindLabel, o as formatIndonesianDateTime, ot as groupMediaByKind, rt as getPersistedContactsMediaState, st as isSafeMediaUrl, tt as getContactAvatarInitials, ut as paginateAndFilterContacts, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { z as backendReliability } from "./apiBase-BYb2wMRv.js";
import { n as CircleAlert, t as ScanEye } from "./scan-eye-BgUGm5X-.js";
import { t as Calendar } from "./calendar-CYWihsfl.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as FileText } from "./file-text-BOaMTNd3.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Image } from "./image-ozqALbc_.js";
import { t as ImageOff } from "./image-off-DNZ0MNES.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as Music } from "./music-Cx6rmwuQ.js";
import { t as Star } from "./star-DzFoGrTI.js";
import { t as Video } from "./video-D7gE_fZ9.js";
import { t as X } from "./x-D50sVOrZ.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FolderOpen = createLucideIcon("folder-open", [["path", {
	d: "m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2",
	key: "usdka0"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LayoutGrid = createLucideIcon("layout-grid", [
	["rect", {
		width: "7",
		height: "7",
		x: "3",
		y: "3",
		rx: "1",
		key: "1g98yp"
	}],
	["rect", {
		width: "7",
		height: "7",
		x: "14",
		y: "3",
		rx: "1",
		key: "6d4xhi"
	}],
	["rect", {
		width: "7",
		height: "7",
		x: "14",
		y: "14",
		rx: "1",
		key: "nxv5o0"
	}],
	["rect", {
		width: "7",
		height: "7",
		x: "3",
		y: "14",
		rx: "1",
		key: "1bb6yr"
	}]
]);
// src/components/ContactsMediaView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function safeCallUrlBuilder(fn, id, arg) {
	if (typeof fn !== "function" || !id) return null;
	try {
		const url = fn(id, arg);
		return isSafeMediaUrl(url) ? url : null;
	} catch {
		return null;
	}
}
function formatCompactDate(tsMs, lang) {
	if (!Number.isFinite(tsMs) || tsMs <= 0) return lang === "id" ? "Tanpa tanggal" : "Undated";
	try {
		return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", {
			day: "2-digit",
			month: "short",
			hour: "2-digit",
			minute: "2-digit"
		}).format(new Date(tsMs));
	} catch {
		return formatIndonesianDateTime(tsMs);
	}
}
function getCurrentScrollY() {
	if (typeof window === "undefined") return 0;
	return window.scrollY || document.documentElement?.scrollTop || 0;
}
function restoreScrollY(y) {
	if (typeof window === "undefined") return;
	const safeY = Number.isFinite(y) && y >= 0 ? y : 0;
	window.requestAnimationFrame(() => {
		window.scrollTo({
			top: safeY,
			behavior: "auto"
		});
	});
}
function useDebouncedValue(value, delayMs) {
	const [debounced, setDebounced] = import_react.useState(value);
	import_react.useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delayMs);
		return () => clearTimeout(timer);
	}, [value, delayMs]);
	return debounced;
}
var MediaThumbCard = import_react.memo(({ item, lang, thumbUrl, inlineUrl, downloadUrl, onOpenPreview }) => {
	const cardRef = import_react.useRef(null);
	const [inView, setInView] = import_react.useState(() => typeof IntersectionObserver === "undefined");
	const [imgStage, setImgStage] = import_react.useState("thumb");
	const [retryTick, setRetryTick] = import_react.useState(0);
	import_react.useEffect(() => {
		setImgStage("thumb");
	}, [
		item.id,
		thumbUrl,
		inlineUrl
	]);
	import_react.useEffect(() => {
		if (inView || typeof IntersectionObserver === "undefined") return;
		const el = cardRef.current;
		if (!el) return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				setInView(true);
				observer.disconnect();
			}
		}, { rootMargin: "240px 0px" });
		observer.observe(el);
		return () => observer.disconnect();
	}, [inView]);
	const activeImageSrc = import_react.useMemo(() => {
		if (!inView || imgStage === "broken") return null;
		if (item.kind === "IMAGE") {
			const candidate = imgStage === "thumb" ? thumbUrl || inlineUrl : inlineUrl && inlineUrl !== thumbUrl ? inlineUrl : null;
			if (!candidate) return null;
			return retryTick > 0 ? `${candidate}${candidate.includes("?") ? "&" : "?"}r=${retryTick}` : candidate;
		}
		if (item.kind === "VIDEO") {
			if (imgStage !== "thumb" || !thumbUrl) return null;
			return retryTick > 0 ? `${thumbUrl}${thumbUrl.includes("?") ? "&" : "?"}r=${retryTick}` : thumbUrl;
		}
		return null;
	}, [
		inView,
		imgStage,
		item.kind,
		thumbUrl,
		inlineUrl,
		retryTick
	]);
	const handleImageError = () => {
		if (item.kind === "IMAGE" && imgStage === "thumb" && inlineUrl && inlineUrl !== thumbUrl) {
			setImgStage("fallback");
			return;
		}
		setImgStage("broken");
	};
	const handleRetryThumb = (e) => {
		e.stopPropagation();
		setImgStage("thumb");
		setRetryTick((t) => t + 1);
	};
	const kindBadgeText = item.kind === "IMAGE" ? lang === "id" ? "FOTO" : "IMG" : item.kind === "VIDEO" ? "VID" : item.kind === "AUDIO" ? "AUD" : item.kind === "DOCUMENT" ? "DOC" : "FILE";
	const titleText = item.caption || item.fileName;
	const timestamp = item.capturedAtMs || item.originalTimestampMs || 0;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
		ref: cardRef,
		"data-media-card": item.id,
		className: "group flex flex-col overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] transition-colors hover:border-[var(--md-primary)]/60",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
			type: "button",
			onClick: () => onOpenPreview(item),
			"aria-label": lang === "id" ? `Lihat media ${titleText}` : `Preview media ${titleText}`,
			className: "relative aspect-square w-full overflow-hidden bg-[var(--md-surface-container)] text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[var(--md-primary)]",
			children: [
				item.kind === "IMAGE" && activeImageSrc ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
					src: activeImageSrc,
					alt: item.fileName,
					loading: "lazy",
					decoding: "async",
					onError: handleImageError,
					className: "h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
				}) : item.kind === "IMAGE" && imgStage === "broken" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx(ImageOff, {
							className: "h-6 w-6 text-[var(--md-on-surface-variant)]",
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-[11px] leading-tight text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Thumbnail tidak tersedia" : "Thumbnail unavailable"
						}),
						(thumbUrl || inlineUrl) && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							role: "button",
							tabIndex: 0,
							onClick: handleRetryThumb,
							onKeyDown: (e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									setImgStage("thumb");
									setRetryTick((t) => t + 1);
								}
							},
							className: "inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-2.5 w-2.5",
								"aria-hidden": "true"
							}), lang === "id" ? "Coba lagi" : "Retry"]
						})
					]
				}) : item.kind === "IMAGE" ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex h-full w-full items-center justify-center bg-[var(--md-surface-container)]",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(Image, {
						className: "h-6 w-6 text-black/[0.14] dark:text-white/[0.14]",
						"aria-hidden": "true"
					})
				}) : item.kind === "VIDEO" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "relative flex h-full w-full items-center justify-center bg-[var(--md-surface-container)]",
					children: [activeImageSrc ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
						src: activeImageSrc,
						alt: item.fileName,
						loading: "lazy",
						decoding: "async",
						onError: handleImageError,
						className: "h-full w-full object-cover"
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col items-center gap-1.5 text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Video, {
							className: "h-7 w-7 text-[var(--md-primary)]/80",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-[11px] font-medium uppercase tracking-wider text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Ketuk untuk putar" : "Tap to play"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/35",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "flex h-10 w-10 items-center justify-center rounded-full border border-[#F8FAFC]/30 bg-[var(--md-surface-dim)]/80 text-[var(--md-on-surface)]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Play, {
								className: "ml-0.5 h-4 w-4 fill-current",
								"aria-hidden": "true"
							})
						})
					})]
				}) : item.kind === "AUDIO" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--md-surface-container)] p-3 text-center",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex h-11 w-11 items-center justify-center rounded-full border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(Music, {
							className: "h-5 w-5",
							"aria-hidden": "true"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "line-clamp-2 text-[11px] font-medium text-[var(--md-on-surface)]",
						children: item.fileName
					})]
				}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--md-surface-container)] p-3 text-center",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(FileText, {
							className: "h-5 w-5",
							"aria-hidden": "true"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "line-clamp-2 text-[11px] font-medium text-[var(--md-on-surface)]",
						children: item.fileName
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("span", {
					className: "absolute left-2 top-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]",
					children: kindBadgeText
				}),
				item.source === "VIEW_ONCE" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
					title: "View Once",
					className: "absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-[var(--md-primary)]/50 bg-[var(--md-surface-dim)]/85 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--md-primary)]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ScanEye, {
						className: "h-3 w-3",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "1x" })]
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex items-start justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] px-2.5 py-2",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "min-w-0 flex-1",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "truncate text-xs font-medium text-[var(--md-on-surface)]",
					title: titleText,
					children: titleText
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "mt-0.5 truncate text-[11px] text-[var(--md-on-surface-variant)]",
					children: [
						item.senderName,
						" · ",
						formatCompactDate(timestamp, lang)
					]
				})]
			}), downloadUrl && /* @__PURE__ */ import_jsx_runtime.jsx("a", {
				href: downloadUrl,
				download: item.fileName,
				"aria-label": lang === "id" ? `Unduh ${item.fileName}` : `Download ${item.fileName}`,
				title: lang === "id" ? "Unduh" : "Download",
				className: "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] transition-colors hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]",
				children: /* @__PURE__ */ import_jsx_runtime.jsx(Download, {
					className: "h-3.5 w-3.5",
					"aria-hidden": "true"
				})
			})]
		})]
	});
});
MediaThumbCard.displayName = "MediaThumbCard";
var ContactGridCard = import_react.memo(({ contact, lang, sensorNomor, isBlack, isWhite, isPriority, onToggleList }) => {
	const initials = getContactAvatarInitials(contact);
	const formattedPhone = formatPhoneWithSensor(contact.phoneNumber, sensorNomor);
	const showNotify = typeof contact.notify === "string" && contact.notify.trim().length > 0 && contact.notify.trim() !== contact.name.trim();
	return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
		"data-contact-card": contact.jid,
		className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 transition-colors hover:border-[var(--md-primary)]/45",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex items-start gap-3",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				"aria-hidden": "true",
				className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] font-display text-xs font-semibold text-[var(--md-primary)]",
				children: initials
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "min-w-0 flex-1",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
						className: "truncate text-sm font-semibold text-[var(--md-on-surface)]",
						title: contact.name,
						children: contact.name
					}),
					showNotify && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
						title: contact.notify,
						children: ["~", contact.notify]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-variant)]",
						children: formattedPhone
					})
				]
			})]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-center gap-1.5 border-t border-black/[0.07] dark:border-white/[0.064] pt-2.5",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => onToggleList("blackList", contact.phoneNumber),
					"aria-pressed": isBlack,
					className: `inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${isBlack ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldBan, {
						className: "h-3 w-3 shrink-0",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Blacklist" })]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => onToggleList("whiteList", contact.phoneNumber),
					"aria-pressed": isWhite,
					className: `inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${isWhite ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
						className: "h-3 w-3 shrink-0",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Whitelist" })]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => onToggleList("priorityNumbers", contact.phoneNumber),
					"aria-pressed": isPriority,
					className: `inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${isPriority ? "border-amber-400/80 bg-amber-400/15 text-amber-700 dark:text-amber-300" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-amber-400/50 hover:text-[var(--md-on-surface)]"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Star, {
						className: "h-3 w-3 shrink-0",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Prioritas" : "Priority" })]
				})
			]
		})]
	});
});
ContactGridCard.displayName = "ContactGridCard";
var MediaPreviewModal = ({ item, lang, inlineUrl, downloadUrl, onClose }) => {
	const [mediaFailed, setMediaFailed] = import_react.useState(false);
	import_react.useEffect(() => {
		setMediaFailed(false);
	}, [item.id]);
	import_react.useEffect(() => {
		if (typeof window === "undefined") return;
		const onKeyDown = (e) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onClose]);
	const timestamp = item.capturedAtMs || item.originalTimestampMs || 0;
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		role: "dialog",
		"aria-modal": "true",
		"aria-label": item.fileName,
		onClick: onClose,
		className: "fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			onClick: (e) => e.stopPropagation(),
			className: "flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] shadow-2xl",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "truncate font-display text-sm font-semibold text-[var(--md-on-surface)]",
							children: item.fileName
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								item.senderName,
								" · ",
								item.sizeLabel,
								" · ",
								item.mimeType
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": lang === "id" ? "Tutup pratinjau" : "Close preview",
						className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex min-h-[220px] max-h-[62vh] items-center justify-center overflow-auto bg-[var(--md-surface-dim)] p-4",
					children: !inlineUrl || mediaFailed ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col items-center gap-2 py-8 text-center text-[var(--md-on-surface-variant)]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(ImageOff, {
								className: "h-8 w-8",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-medium text-[var(--md-on-surface)]",
								children: lang === "id" ? "Pratinjau media tidak dapat dimuat." : "Media preview could not be loaded."
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "File mungkin sudah dihapus dari penyimpanan atau mode preview tidak menyediakan biner asli." : "The file may have been removed from storage or preview mode has no local binary."
							})
						]
					}) : item.kind === "IMAGE" ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
						src: inlineUrl,
						alt: item.fileName,
						onError: () => setMediaFailed(true),
						className: "max-h-[56vh] max-w-full rounded-lg object-contain"
					}) : item.kind === "VIDEO" ? /* @__PURE__ */ import_jsx_runtime.jsx("video", {
						src: inlineUrl,
						controls: true,
						playsInline: true,
						preload: "metadata",
						onError: () => setMediaFailed(true),
						className: "max-h-[56vh] w-full rounded-lg bg-black"
					}) : item.kind === "AUDIO" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex w-full max-w-md flex-col items-center gap-4 py-6",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex h-14 w-14 items-center justify-center rounded-full border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Music, {
								className: "h-7 w-7",
								"aria-hidden": "true"
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsx("audio", {
							src: inlineUrl,
							controls: true,
							onError: () => setMediaFailed(true),
							className: "w-full"
						})]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col items-center gap-3 py-8 text-center",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(FileText, {
							className: "h-10 w-10 text-[var(--md-on-surface-variant)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface)]",
							children: item.fileName
						})]
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col gap-3 border-t border-black/[0.08] dark:border-white/[0.08] px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0 space-y-1 text-xs",
						children: [item.caption && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "line-clamp-2 text-[var(--md-on-surface)]",
							children: item.caption
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: timestamp > 0 ? formatIndonesianDateTime(timestamp) : lang === "id" ? "Tanpa tanggal" : "Undated" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "·" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.source === "VIEW_ONCE" ? "View Once" : "Status Story" }),
								item.forwardedToOwner && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1 text-[var(--md-primary)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), lang === "id" ? "Diteruskan ke owner" : "Forwarded to owner"]
								})
							]
						})]
					}), downloadUrl && /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
						href: downloadUrl,
						download: item.fileName,
						className: "inline-flex min-h-[36px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Unduh Media" : "Download" })]
					})]
				})
			]
		})
	});
};
var ContactsMediaView = ({ botId = "default", config, contacts, capturedMedia, busy, onSyncContacts, onUpdateConfig, getMediaFileUrl, getMediaThumbnailUrl, fetchContactsPage, fetchMediaPage, initialTab }) => {
	const safeConfig = config ?? {};
	const lang = safeConfig.language === "en" ? "en" : "id";
	const sensorNomor = Boolean(safeConfig.sensorNomor);
	const blackList = import_react.useMemo(() => Array.isArray(safeConfig.blackList) ? safeConfig.blackList : [], [safeConfig.blackList]);
	const whiteList = import_react.useMemo(() => Array.isArray(safeConfig.whiteList) ? safeConfig.whiteList : [], [safeConfig.whiteList]);
	const priorityNumbers = import_react.useMemo(() => Array.isArray(safeConfig.priorityNumbers) ? safeConfig.priorityNumbers : [], [safeConfig.priorityNumbers]);
	const blackSet = import_react.useMemo(() => new Set(blackList), [blackList]);
	const whiteSet = import_react.useMemo(() => new Set(whiteList), [whiteList]);
	const prioritySet = import_react.useMemo(() => new Set(priorityNumbers), [priorityNumbers]);
	const safeFallbackContacts = import_react.useMemo(() => Array.isArray(contacts) ? contacts : [], [contacts]);
	const safeFallbackMedia = import_react.useMemo(() => Array.isArray(capturedMedia) ? capturedMedia : [], [capturedMedia]);
	const persistedInit = import_react.useMemo(() => {
		const saved = getPersistedContactsMediaState(botId);
		if (initialTab === "media" || initialTab === "contacts") return {
			...saved,
			activeTab: initialTab
		};
		return saved;
	}, [botId, initialTab]);
	const [activeTab, setActiveTab] = import_react.useState(persistedInit.activeTab);
	const [mediaSearch, setMediaSearch] = import_react.useState(persistedInit.mediaSearch);
	const [mediaKind, setMediaKind] = import_react.useState(persistedInit.mediaKind);
	const [mediaSource, setMediaSource] = import_react.useState(persistedInit.mediaSource);
	const [mediaGroupMode, setMediaGroupMode] = import_react.useState(persistedInit.mediaGroupMode);
	const debouncedMediaSearch = useDebouncedValue(mediaSearch, 280);
	const [previewItem, setPreviewItem] = import_react.useState(null);
	const [contactsSearch, setContactsSearch] = import_react.useState(persistedInit.contactsSearch);
	const [contactsGroup, setContactsGroup] = import_react.useState(persistedInit.contactsGroup);
	const [contactsLetter, setContactsLetter] = import_react.useState(persistedInit.contactsLetter);
	const [contactsGroupMode, setContactsGroupMode] = import_react.useState(persistedInit.contactsGroupMode);
	const debouncedContactsSearch = useDebouncedValue(contactsSearch, 280);
	const [syncError, setSyncError] = import_react.useState(null);
	const [syncingLocal, setSyncingLocal] = import_react.useState(false);
	const initialMediaState = import_react.useMemo(() => {
		if (fetchMediaPage) return {
			items: [],
			meta: null,
			loadingInitial: true,
			loadingMore: false,
			error: null,
			hasMore: false,
			nextOffset: null,
			loadedOffsets: [],
			requestKey: ""
		};
		const page = paginateAndFilterMedia(safeFallbackMedia, {
			limit: 30,
			offset: 0,
			q: persistedInit.mediaSearch,
			kind: persistedInit.mediaKind,
			source: persistedInit.mediaSource
		});
		return {
			items: page.items.map((raw) => normalizeMediaRecord(raw)).filter((x) => x !== null),
			meta: {
				total: page.total,
				filteredTotal: page.filteredTotal,
				kindCounts: page.kindCounts,
				availableKinds: page.availableKinds,
				sourceCounts: page.sourceCounts
			},
			loadingInitial: false,
			loadingMore: false,
			error: null,
			hasMore: page.hasMore,
			nextOffset: page.nextOffset,
			loadedOffsets: [0],
			requestKey: "initial-fallback"
		};
	}, [
		fetchMediaPage,
		persistedInit.mediaKind,
		persistedInit.mediaSearch,
		persistedInit.mediaSource,
		safeFallbackMedia
	]);
	const initialContactsState = import_react.useMemo(() => {
		if (fetchContactsPage) return {
			items: [],
			meta: null,
			loadingInitial: false,
			loadingMore: false,
			error: null,
			hasMore: false,
			nextOffset: null,
			loadedOffsets: [],
			requestKey: ""
		};
		const page = paginateAndFilterContacts(safeFallbackContacts, {
			limit: 40,
			offset: 0,
			q: persistedInit.contactsSearch,
			group: persistedInit.contactsGroup,
			letter: persistedInit.contactsLetter
		}, {
			blackList,
			whiteList,
			priorityNumbers
		});
		return {
			items: page.items,
			meta: {
				total: page.total,
				filteredTotal: page.filteredTotal,
				counts: page.counts,
				letters: page.letters
			},
			loadingInitial: false,
			loadingMore: false,
			error: null,
			hasMore: page.hasMore,
			nextOffset: page.nextOffset,
			loadedOffsets: [0],
			requestKey: "initial-fallback"
		};
	}, [
		blackList,
		fetchContactsPage,
		persistedInit.contactsGroup,
		persistedInit.contactsLetter,
		persistedInit.contactsSearch,
		priorityNumbers,
		safeFallbackContacts,
		whiteList
	]);
	const [mediaState, setMediaState] = import_react.useState(initialMediaState);
	const [contactsState, setContactsState] = import_react.useState(initialContactsState);
	const scrollByTabRef = import_react.useRef({
		media: persistedInit.mediaScrollTop,
		contacts: persistedInit.contactsScrollTop
	});
	const activeTabRef = import_react.useRef(activeTab);
	activeTabRef.current = activeTab;
	const fallbackMediaRef = import_react.useRef(safeFallbackMedia);
	fallbackMediaRef.current = safeFallbackMedia;
	const fallbackContactsRef = import_react.useRef(safeFallbackContacts);
	fallbackContactsRef.current = safeFallbackContacts;
	const listsRef = import_react.useRef({
		blackList,
		whiteList,
		priorityNumbers
	});
	listsRef.current = {
		blackList,
		whiteList,
		priorityNumbers
	};
	const mediaLoaderRef = import_react.useRef(null);
	if (!mediaLoaderRef.current) mediaLoaderRef.current = new PagedLoaderController((item) => item.id, (next) => setMediaState(next));
	const contactsLoaderRef = import_react.useRef(null);
	if (!contactsLoaderRef.current) contactsLoaderRef.current = new PagedLoaderController((item) => item.jid, (next) => setContactsState(next));
	import_react.useEffect(() => {
		savePersistedContactsMediaState(botId, {
			activeTab,
			mediaSearch,
			mediaKind,
			mediaSource,
			mediaGroupMode,
			contactsSearch,
			contactsGroup,
			contactsLetter,
			contactsGroupMode
		});
	}, [
		activeTab,
		botId,
		contactsGroup,
		contactsGroupMode,
		contactsLetter,
		contactsSearch,
		mediaGroupMode,
		mediaKind,
		mediaSearch,
		mediaSource
	]);
	import_react.useEffect(() => {
		const initialY = activeTabRef.current === "media" ? scrollByTabRef.current.media : scrollByTabRef.current.contacts;
		if (initialY > 0) restoreScrollY(initialY);
		const mediaLoader = mediaLoaderRef.current;
		const contactsLoader = contactsLoaderRef.current;
		return () => {
			const y = getCurrentScrollY();
			if (activeTabRef.current === "media") scrollByTabRef.current.media = y;
			else scrollByTabRef.current.contacts = y;
			savePersistedContactsMediaState(botId, {
				mediaScrollTop: scrollByTabRef.current.media,
				contactsScrollTop: scrollByTabRef.current.contacts
			});
			mediaLoader?.cancel();
			contactsLoader?.cancel();
		};
	}, [botId]);
	const mediaRequestKey = `${botId}|media|${debouncedMediaSearch.trim().toLowerCase()}|${mediaKind}|${mediaSource}`;
	const contactsRequestKey = `${botId}|contacts|${debouncedContactsSearch.trim().toLowerCase()}|${contactsGroup}|${contactsLetter}`;
	const runMediaFetch = import_react.useCallback(async (offset, signal) => {
		const query = {
			limit: 30,
			offset,
			q: debouncedMediaSearch.trim() || void 0,
			kind: mediaKind,
			source: mediaSource
		};
		const rawRes = fetchMediaPage ? await fetchMediaPage(query, signal) : paginateAndFilterMedia(fallbackMediaRef.current, query);
		const safeItems = Array.isArray(rawRes?.items) ? rawRes.items.map((entry) => normalizeMediaRecord(entry)).filter((entry) => entry !== null) : [];
		const total = typeof rawRes?.total === "number" && Number.isFinite(rawRes.total) ? rawRes.total : safeItems.length;
		const filteredTotal = typeof rawRes?.filteredTotal === "number" && Number.isFinite(rawRes.filteredTotal) ? rawRes.filteredTotal : safeItems.length;
		const availableKinds = Array.isArray(rawRes?.availableKinds) ? rawRes.availableKinds.filter((k) => typeof k === "string" && k.trim().length > 0) : [];
		const kindCounts = rawRes?.kindCounts && typeof rawRes.kindCounts === "object" ? rawRes.kindCounts : {};
		const sourceCounts = rawRes?.sourceCounts && typeof rawRes.sourceCounts === "object" ? rawRes.sourceCounts : {};
		const hasMore = Boolean(rawRes?.hasMore);
		const nextOffset = typeof rawRes?.nextOffset === "number" && Number.isFinite(rawRes.nextOffset) ? rawRes.nextOffset : null;
		return {
			items: safeItems,
			meta: {
				total,
				filteredTotal,
				kindCounts,
				availableKinds,
				sourceCounts
			},
			hasMore,
			nextOffset
		};
	}, [
		debouncedMediaSearch,
		fetchMediaPage,
		mediaKind,
		mediaSource
	]);
	const runContactsFetch = import_react.useCallback(async (offset, signal) => {
		const query = {
			limit: 40,
			offset,
			q: debouncedContactsSearch.trim() || void 0,
			group: contactsGroup,
			letter: contactsLetter || void 0
		};
		const rawRes = fetchContactsPage ? await fetchContactsPage(query, signal) : paginateAndFilterContacts(fallbackContactsRef.current, query, listsRef.current);
		const safeItems = Array.isArray(rawRes?.items) ? rawRes.items.map((entry, idx) => normalizeContactRecord(entry, offset + idx)).filter((entry) => entry !== null) : [];
		const total = typeof rawRes?.total === "number" && Number.isFinite(rawRes.total) ? rawRes.total : safeItems.length;
		const filteredTotal = typeof rawRes?.filteredTotal === "number" && Number.isFinite(rawRes.filteredTotal) ? rawRes.filteredTotal : safeItems.length;
		const counts = rawRes?.counts ?? {
			all: total,
			named: 0,
			unnamed: 0,
			priority: 0,
			whitelist: 0,
			blacklist: 0
		};
		const letters = Array.isArray(rawRes?.letters) ? rawRes.letters : [];
		const hasMore = Boolean(rawRes?.hasMore);
		const nextOffset = typeof rawRes?.nextOffset === "number" && Number.isFinite(rawRes.nextOffset) ? rawRes.nextOffset : null;
		return {
			items: safeItems,
			meta: {
				total,
				filteredTotal,
				counts,
				letters
			},
			hasMore,
			nextOffset
		};
	}, [
		contactsGroup,
		contactsLetter,
		debouncedContactsSearch,
		fetchContactsPage
	]);
	import_react.useEffect(() => {
		if (activeTab !== "media") return;
		mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, { lang });
	}, [
		activeTab,
		lang,
		mediaRequestKey,
		runMediaFetch
	]);
	import_react.useEffect(() => {
		if (activeTab !== "contacts") return;
		contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, { lang });
	}, [
		activeTab,
		contactsRequestKey,
		lang,
		runContactsFetch
	]);
	import_react.useEffect(() => {
		if (!fetchMediaPage && !fetchContactsPage) return;
		let prevReady = backendReliability.getSnapshot().ready;
		return backendReliability.subscribe((snap) => {
			const becameReady = !prevReady && snap.ready;
			prevReady = snap.ready;
			if (!becameReady) return;
			if (activeTabRef.current === "media" && mediaLoaderRef.current?.getState().error) mediaLoaderRef.current.loadInitial(mediaRequestKey, runMediaFetch, {
				force: true,
				lang
			});
			else if (activeTabRef.current === "contacts" && contactsLoaderRef.current?.getState().error) contactsLoaderRef.current.loadInitial(contactsRequestKey, runContactsFetch, {
				force: true,
				lang
			});
		});
	}, [
		contactsRequestKey,
		fetchContactsPage,
		fetchMediaPage,
		lang,
		mediaRequestKey,
		runContactsFetch,
		runMediaFetch
	]);
	import_react.useEffect(() => {
		if (fetchMediaPage) return;
		mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, {
			force: true,
			lang
		});
	}, [
		fetchMediaPage,
		lang,
		mediaRequestKey,
		runMediaFetch,
		safeFallbackMedia
	]);
	import_react.useEffect(() => {
		if (fetchContactsPage) return;
		contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
			force: true,
			lang
		});
	}, [
		fetchContactsPage,
		lang,
		contactsRequestKey,
		runContactsFetch,
		safeFallbackContacts
	]);
	const mediaSentinelRef = import_react.useRef(null);
	const contactsSentinelRef = import_react.useRef(null);
	const handleLoadMoreMedia = import_react.useCallback(() => {
		mediaLoaderRef.current?.loadNextPage(mediaRequestKey, runMediaFetch, { lang });
	}, [
		lang,
		mediaRequestKey,
		runMediaFetch
	]);
	const handleLoadMoreContacts = import_react.useCallback(() => {
		contactsLoaderRef.current?.loadNextPage(contactsRequestKey, runContactsFetch, { lang });
	}, [
		contactsRequestKey,
		lang,
		runContactsFetch
	]);
	import_react.useEffect(() => {
		if (activeTab !== "media" || !mediaState.hasMore || mediaState.loadingMore || mediaState.loadingInitial) return;
		if (typeof IntersectionObserver === "undefined") return;
		const el = mediaSentinelRef.current;
		if (!el) return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((e) => e.isIntersecting)) handleLoadMoreMedia();
		}, { rootMargin: "280px 0px" });
		observer.observe(el);
		return () => observer.disconnect();
	}, [
		activeTab,
		handleLoadMoreMedia,
		mediaState.hasMore,
		mediaState.loadingInitial,
		mediaState.loadingMore
	]);
	import_react.useEffect(() => {
		if (activeTab !== "contacts" || !contactsState.hasMore || contactsState.loadingMore || contactsState.loadingInitial) return;
		if (typeof IntersectionObserver === "undefined") return;
		const el = contactsSentinelRef.current;
		if (!el) return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((e) => e.isIntersecting)) handleLoadMoreContacts();
		}, { rootMargin: "280px 0px" });
		observer.observe(el);
		return () => observer.disconnect();
	}, [
		activeTab,
		contactsState.hasMore,
		contactsState.loadingInitial,
		contactsState.loadingMore,
		handleLoadMoreContacts
	]);
	const handleSwitchTab = import_react.useCallback((nextTab) => {
		if (nextTab === activeTab) return;
		const currentY = getCurrentScrollY();
		if (activeTab === "media") {
			scrollByTabRef.current.media = currentY;
			mediaLoaderRef.current?.cancel();
		} else {
			scrollByTabRef.current.contacts = currentY;
			contactsLoaderRef.current?.cancel();
		}
		savePersistedContactsMediaState(botId, {
			activeTab: nextTab,
			mediaScrollTop: scrollByTabRef.current.media,
			contactsScrollTop: scrollByTabRef.current.contacts
		});
		setActiveTab(nextTab);
		restoreScrollY(nextTab === "media" ? scrollByTabRef.current.media : scrollByTabRef.current.contacts);
	}, [activeTab, botId]);
	const handleRefreshMedia = import_react.useCallback(() => {
		mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, {
			force: true,
			lang
		});
	}, [
		lang,
		mediaRequestKey,
		runMediaFetch
	]);
	const handleRefreshContacts = import_react.useCallback(() => {
		setSyncError(null);
		contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
			force: true,
			lang
		});
	}, [
		contactsRequestKey,
		lang,
		runContactsFetch
	]);
	const handleSyncContactsClick = import_react.useCallback(async () => {
		setSyncError(null);
		setSyncingLocal(true);
		try {
			await onSyncContacts();
			await contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
				force: true,
				lang
			});
		} catch (err) {
			setSyncError(formatFriendlyFetchError(err, lang));
		} finally {
			setSyncingLocal(false);
		}
	}, [
		contactsRequestKey,
		lang,
		onSyncContacts,
		runContactsFetch
	]);
	const handleToggleList = import_react.useCallback((target, phoneNumber) => {
		const current = Array.isArray(safeConfig[target]) ? safeConfig[target] : [];
		const next = current.includes(phoneNumber) ? current.filter((n) => n !== phoneNumber) : [...current, phoneNumber];
		onUpdateConfig({ [target]: next }).catch((err) => {
			setSyncError(formatFriendlyFetchError(err, lang));
		});
	}, [
		lang,
		onUpdateConfig,
		safeConfig
	]);
	const mediaSections = import_react.useMemo(() => {
		if (mediaState.items.length === 0) return [];
		if (mediaGroupMode === "DATE") return groupMediaByDate(mediaState.items, lang);
		if (mediaGroupMode === "KIND") return groupMediaByKind(mediaState.items, lang);
		return [{
			key: "all-media",
			label: lang === "id" ? "Semua Media" : "All Media",
			items: mediaState.items
		}];
	}, [
		lang,
		mediaGroupMode,
		mediaState.items
	]);
	const contactSections = import_react.useMemo(() => groupContactsByMode(contactsState.items, contactsGroupMode, lang), [
		contactsGroupMode,
		contactsState.items,
		lang
	]);
	const availableKinds = mediaState.meta?.availableKinds ?? [];
	const kindCounts = mediaState.meta?.kindCounts ?? {};
	const sourceCounts = mediaState.meta?.sourceCounts ?? {};
	const showSourceFilter = (sourceCounts.STATUS_STORY ?? 0) > 0 && (sourceCounts.VIEW_ONCE ?? 0) > 0 || mediaSource !== "ALL";
	const mediaTotalDisplay = mediaState.meta?.total ?? safeFallbackMedia.length;
	const mediaFilteredDisplay = mediaState.meta?.filteredTotal ?? mediaState.items.length;
	const hasActiveMediaFilters = mediaSearch.trim().length > 0 || mediaKind !== "ALL" || mediaSource !== "ALL";
	const contactsCounts = contactsState.meta?.counts;
	const contactsTotalDisplay = contactsState.meta?.total ?? safeFallbackContacts.length;
	const contactsFilteredDisplay = contactsState.meta?.filteredTotal ?? contactsState.items.length;
	const availableLetters = contactsState.meta?.letters ?? [];
	const hasActiveContactFilters = contactsSearch.trim().length > 0 || contactsGroup !== "ALL" || contactsLetter.length > 0;
	const contactGroupChips = import_react.useMemo(() => {
		const chips = [{
			id: "ALL",
			label: lang === "id" ? "Semua" : "All",
			count: contactsCounts?.all ?? contactsTotalDisplay
		}];
		if ((contactsCounts?.named ?? 0) > 0 || contactsGroup === "NAMED") chips.push({
			id: "NAMED",
			label: lang === "id" ? "Tersimpan" : "Saved",
			count: contactsCounts?.named ?? 0
		});
		if ((contactsCounts?.unnamed ?? 0) > 0 || contactsGroup === "UNNAMED") chips.push({
			id: "UNNAMED",
			label: lang === "id" ? "Tanpa Nama" : "Unnamed",
			count: contactsCounts?.unnamed ?? 0
		});
		if ((contactsCounts?.priority ?? 0) > 0 || contactsGroup === "PRIORITY") chips.push({
			id: "PRIORITY",
			label: lang === "id" ? "Prioritas" : "Priority",
			count: contactsCounts?.priority ?? 0
		});
		if ((contactsCounts?.whitelist ?? 0) > 0 || contactsGroup === "WHITELIST") chips.push({
			id: "WHITELIST",
			label: "Whitelist",
			count: contactsCounts?.whitelist ?? 0
		});
		if ((contactsCounts?.blacklist ?? 0) > 0 || contactsGroup === "BLACKLIST") chips.push({
			id: "BLACKLIST",
			label: "Blacklist",
			count: contactsCounts?.blacklist ?? 0
		});
		return chips;
	}, [
		contactsCounts,
		contactsGroup,
		contactsTotalDisplay,
		lang
	]);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		"data-view": "contacts-media",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 sm:p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Media & Kontak" : "Media & Contacts"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: lang === "id" ? "Kelola media tersimpan dan daftar kontak WhatsApp secara bertahap." : "Browse captured WhatsApp media and synced contacts with incremental loading."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "tablist",
						"aria-label": lang === "id" ? "Pilih tampilan Media atau Kontak" : "Select Media or Contacts view",
						className: "grid w-full grid-cols-2 gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 sm:w-auto sm:min-w-[290px]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							role: "tab",
							id: "tab-media",
							"data-tab": "media",
							"aria-selected": activeTab === "media",
							"aria-controls": "panel-media",
							onClick: () => handleSwitchTab("media"),
							className: `inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === "media" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-sm" : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"}`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Image, {
									className: "h-3.5 w-3.5 shrink-0",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "MEDIA" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `rounded px-1.5 py-0.5 font-mono text-[11px] ${activeTab === "media" ? "bg-black/25 text-[var(--md-on-surface)]" : "bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
									children: mediaTotalDisplay.toLocaleString()
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							role: "tab",
							id: "tab-contacts",
							"data-tab": "contacts",
							"aria-selected": activeTab === "contacts",
							"aria-controls": "panel-contacts",
							onClick: () => handleSwitchTab("contacts"),
							className: `inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === "contacts" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-sm" : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"}`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
									className: "h-3.5 w-3.5 shrink-0",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "KONTAK" : "CONTACTS" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `rounded px-1.5 py-0.5 font-mono text-[11px] ${activeTab === "contacts" ? "bg-black/25 text-[var(--md-on-surface)]" : "bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
									children: contactsTotalDisplay.toLocaleString()
								})
							]
						})]
					})]
				})
			}),
			activeTab === "media" && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "panel-media",
				role: "tabpanel",
				"aria-labelledby": "tab-media",
				className: "space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "relative flex-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
									className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "search",
									value: mediaSearch,
									onChange: (e) => setMediaSearch(e.target.value),
									placeholder: lang === "id" ? "Cari media (nama file, caption, pengirim, tipe)…" : "Search media (filename, caption, sender, type)…",
									"aria-label": lang === "id" ? "Cari media" : "Search media",
									className: "min-h-[40px] w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-9 text-xs text-[var(--md-on-surface)] placeholder-[#A1A1AA]/70 focus:border-[var(--md-primary)] focus:outline-none"
								}),
								mediaSearch && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setMediaSearch(""),
									"aria-label": lang === "id" ? "Hapus pencarian media" : "Clear media search",
									className: "absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									})
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5",
								role: "group",
								"aria-label": lang === "id" ? "Kelompokkan media" : "Group media by",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setMediaGroupMode("DATE"),
										className: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${mediaGroupMode === "DATE" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Calendar, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tanggal" : "Date" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setMediaGroupMode("KIND"),
										className: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${mediaGroupMode === "KIND" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(FolderOpen, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Jenis" : "Type" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setMediaGroupMode("FLAT"),
										className: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${mediaGroupMode === "FLAT" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(LayoutGrid, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Grid" })]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: handleRefreshMedia,
								disabled: mediaState.loadingInitial,
								className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)] disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
									className: `h-3.5 w-3.5 ${mediaState.loadingInitial ? "animate-spin" : ""}`,
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Segarkan" : "Refresh" })]
							})]
						})]
					}),
					(availableKinds.length > 0 || showSourceFilter || hasActiveMediaFilters) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-1.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setMediaKind("ALL"),
									"aria-pressed": mediaKind === "ALL",
									className: `inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${mediaKind === "ALL" ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Semua" : "All" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] opacity-80",
										children: mediaTotalDisplay
									})]
								}),
								availableKinds.map((kind) => {
									const active = mediaKind === kind;
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setMediaKind(kind),
										"aria-pressed": active,
										className: `inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${active ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: getMediaKindLabel(kind, lang) }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[11px] opacity-80",
											children: kindCounts[kind] ?? 0
										})]
									}, kind);
								}),
								showSourceFilter && /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									"aria-label": lang === "id" ? "Filter sumber media" : "Filter media source",
									value: mediaSource,
									onChange: (e) => setMediaSource(e.target.value),
									className: "min-h-[32px] rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ALL",
											children: lang === "id" ? "Semua Sumber" : "All Sources"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: "STATUS_STORY",
											children: [
												"Status Story (",
												sourceCounts.STATUS_STORY ?? 0,
												")"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("option", {
											value: "VIEW_ONCE",
											children: [
												"View Once (",
												sourceCounts.VIEW_ONCE ?? 0,
												")"
											]
										})
									]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? `Menampilkan ${mediaState.items.length} dari ${mediaFilteredDisplay} media` : `Showing ${mediaState.items.length} of ${mediaFilteredDisplay} items`
						})]
					}),
					mediaState.error && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "alert",
						className: "flex flex-col gap-3 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, {
								className: "mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Gagal memuat daftar media" : "Failed to load media"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 text-[var(--md-on-surface-variant)]",
								children: mediaState.error
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: mediaState.items.length > 0 ? handleLoadMoreMedia : handleRefreshMedia,
							className: "inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Coba Lagi" : "Retry" })]
						})]
					}),
					mediaState.loadingInitial && mediaState.items.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-busy": "true",
						"aria-label": lang === "id" ? "Memuat media…" : "Loading media…",
						className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
						children: Array.from({ length: 10 }).map((_, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "aspect-square w-full animate-pulse bg-[var(--md-surface-container)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1.5 border-t border-black/[0.08] dark:border-white/[0.08] p-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-3 w-3/4 animate-pulse rounded bg-[var(--md-surface-container)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-2.5 w-1/2 animate-pulse rounded bg-[var(--md-surface-container)]" })]
							})]
						}, `media-skel-${idx}`))
					}) : !mediaState.error && mediaState.items.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-6 py-12 text-center",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Image, {
								className: "h-8 w-8 text-[var(--md-on-surface-variant)]/70",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "max-w-md space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold text-[var(--md-on-surface)]",
									children: hasActiveMediaFilters ? lang === "id" ? "Media tidak ditemukan" : "No matching media" : lang === "id" ? "Belum ada media tersimpan" : "No captured media yet"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: hasActiveMediaFilters ? lang === "id" ? "Coba ubah kata kunci pencarian atau reset filter kategori." : "Try adjusting your search query or resetting category filters." : lang === "id" ? "Media dari Status Story dan View Once yang diunduh otomatis oleh bot akan muncul di sini." : "Media downloaded from Status Stories and View Once messages will appear here."
								})]
							}),
							hasActiveMediaFilters && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									setMediaSearch("");
									setMediaKind("ALL");
									setMediaSource("ALL");
								},
								className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Reset Filter" : "Reset Filters" })]
							})
						]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-5",
						children: [mediaSections.map((section) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2.5",
							children: [mediaGroupMode !== "FLAT" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.056] pb-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface)]",
									children: section.label
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: section.items.length
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
								children: section.items.map((item) => {
									const thumbUrl = safeCallUrlBuilder(getMediaThumbnailUrl, item.id, 320);
									const inlineUrl = safeCallUrlBuilder(getMediaFileUrl, item.id, false);
									const downloadUrl = safeCallUrlBuilder(getMediaFileUrl, item.id, true);
									return /* @__PURE__ */ import_jsx_runtime.jsx(MediaThumbCard, {
										item,
										lang,
										thumbUrl,
										inlineUrl,
										downloadUrl,
										onOpenPreview: setPreviewItem
									}, item.id);
								})
							})]
						}, section.key)), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							ref: mediaSentinelRef,
							className: "flex flex-col items-center gap-2 pt-2",
							children: [
								mediaState.loadingMore && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
										className: "h-4 w-4 animate-spin text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Memuat media berikutnya…" : "Loading more media…" })]
								}),
								mediaState.hasMore && !mediaState.loadingMore && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: handleLoadMoreMedia,
									className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? `Muat Lebih Banyak (${mediaFilteredDisplay - mediaState.items.length} tersisa)` : `Load More (${mediaFilteredDisplay - mediaState.items.length} remaining)` })
								}),
								!mediaState.hasMore && mediaState.items.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? `Semua ${mediaState.items.length} media telah ditampilkan.` : `All ${mediaState.items.length} media items loaded.`
								})
							]
						})]
					})
				]
			}),
			activeTab === "contacts" && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "panel-contacts",
				role: "tabpanel",
				"aria-labelledby": "tab-contacts",
				className: "space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "relative flex-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
									className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "search",
									value: contactsSearch,
									onChange: (e) => setContactsSearch(e.target.value),
									placeholder: lang === "id" ? "Cari kontak (nama, notify, atau nomor)…" : "Search contacts (name, notify, or number)…",
									"aria-label": lang === "id" ? "Cari kontak" : "Search contacts",
									className: "min-h-[40px] w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-9 text-xs text-[var(--md-on-surface)] placeholder-[#A1A1AA]/70 focus:border-[var(--md-primary)] focus:outline-none"
								}),
								contactsSearch && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setContactsSearch(""),
									"aria-label": lang === "id" ? "Hapus pencarian kontak" : "Clear contact search",
									className: "absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									})
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5",
									role: "group",
									"aria-label": lang === "id" ? "Kelompokkan kontak" : "Group contacts by",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setContactsGroupMode("LETTER"),
											className: `min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${contactsGroupMode === "LETTER" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: "A–Z"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setContactsGroupMode("SAVED_STATUS"),
											className: `min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${contactsGroupMode === "SAVED_STATUS" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: lang === "id" ? "Status" : "Status"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setContactsGroupMode("FLAT"),
											className: `min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${contactsGroupMode === "FLAT" ? "bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: "Grid"
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleRefreshContacts,
									disabled: contactsState.loadingInitial,
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
										className: `h-3.5 w-3.5 ${contactsState.loadingInitial ? "animate-spin" : ""}`,
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Segarkan" : "Refresh" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy || syncingLocal,
									onClick: () => void handleSyncContactsClick(),
									className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110 disabled:opacity-45",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
										className: `h-3.5 w-3.5 ${busy || syncingLocal ? "animate-spin" : ""}`,
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Sinkronisasi Kontak" : "Sync Contacts" })]
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap items-center gap-1.5",
							children: contactGroupChips.map((chip) => {
								const active = contactsGroup === chip.id;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setContactsGroup(chip.id),
									"aria-pressed": active,
									className: `inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${active ? "border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: chip.label }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] opacity-80",
										children: chip.count.toLocaleString()
									})]
								}, chip.id);
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? `Menampilkan ${contactsState.items.length} dari ${contactsFilteredDisplay} kontak` : `Showing ${contactsState.items.length} of ${contactsFilteredDisplay} contacts`
						})]
					}),
					availableLetters.length > 1 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1.5",
						role: "group",
						"aria-label": lang === "id" ? "Filter huruf awal kontak" : "Filter contacts by initial letter",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setContactsLetter(""),
							"aria-pressed": contactsLetter === "",
							className: `min-h-[26px] rounded px-2 text-[11px] font-semibold transition-colors ${contactsLetter === "" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"}`,
							children: lang === "id" ? "Semua" : "All"
						}), availableLetters.map(({ letter, count }) => {
							const active = contactsLetter === letter;
							return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								title: `${letter} (${count})`,
								onClick: () => setContactsLetter(active ? "" : letter),
								"aria-pressed": active,
								className: `min-h-[26px] min-w-[26px] rounded px-1.5 font-mono text-[11px] font-semibold transition-colors ${active ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"}`,
								children: letter
							}, letter);
						})]
					}),
					(contactsState.error || syncError) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "alert",
						className: "flex flex-col gap-3 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, {
								className: "mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Gagal memuat atau menyinkronkan kontak" : "Failed to load or sync contacts"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 text-[var(--md-on-surface-variant)]",
								children: contactsState.error || syncError
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: contactsState.error && contactsState.items.length > 0 ? handleLoadMoreContacts : handleRefreshContacts,
							className: "inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Coba Lagi" : "Retry" })]
						})]
					}),
					contactsState.loadingInitial && contactsState.items.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-busy": "true",
						"aria-label": lang === "id" ? "Memuat kontak…" : "Loading contacts…",
						className: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
						children: Array.from({ length: 9 }).map((_, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-10 w-10 animate-pulse rounded-lg bg-[var(--md-surface-container)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex-1 space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-3.5 w-2/3 animate-pulse rounded bg-[var(--md-surface-container)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-2.5 w-1/2 animate-pulse rounded bg-[var(--md-surface-container)]" })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-7 w-full animate-pulse rounded bg-[var(--md-surface-container)]" })]
						}, `contact-skel-${idx}`))
					}) : !contactsState.error && contactsState.items.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-6 py-12 text-center",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
								className: "h-8 w-8 text-[var(--md-on-surface-variant)]/70",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "max-w-md space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold text-[var(--md-on-surface)]",
									children: hasActiveContactFilters ? lang === "id" ? "Kontak tidak ditemukan" : "No matching contacts" : lang === "id" ? "Belum ada kontak tersinkron" : "No synced contacts yet"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: hasActiveContactFilters ? lang === "id" ? "Coba ubah kata kunci pencarian atau reset filter huruf/grup." : "Try adjusting your search query or resetting letter/group filters." : lang === "id" ? "Hubungkan WhatsApp lalu tekan Sinkronisasi Kontak untuk menampilkan daftar kontak Anda." : "Connect WhatsApp and tap Sync Contacts to populate your contact directory."
								})]
							}),
							hasActiveContactFilters && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									setContactsSearch("");
									setContactsGroup("ALL");
									setContactsLetter("");
								},
								className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Reset Filter" : "Reset Filters" })]
							})
						]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-5",
						children: [contactSections.map((section) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2.5",
							children: [contactsGroupMode !== "FLAT" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.056] pb-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface)]",
									children: section.label
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: section.items.length
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
								children: section.items.map((contact) => /* @__PURE__ */ import_jsx_runtime.jsx(ContactGridCard, {
									contact,
									lang,
									sensorNomor,
									isBlack: blackSet.has(contact.phoneNumber),
									isWhite: whiteSet.has(contact.phoneNumber),
									isPriority: prioritySet.has(contact.phoneNumber),
									onToggleList: handleToggleList
								}, contact.jid))
							})]
						}, section.key)), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							ref: contactsSentinelRef,
							className: "flex flex-col items-center gap-2 pt-2",
							children: [
								contactsState.loadingMore && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
										className: "h-4 w-4 animate-spin text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Memuat kontak berikutnya…" : "Loading more contacts…" })]
								}),
								contactsState.hasMore && !contactsState.loadingMore && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: handleLoadMoreContacts,
									className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? `Muat Lebih Banyak (${contactsFilteredDisplay - contactsState.items.length} tersisa)` : `Load More (${contactsFilteredDisplay - contactsState.items.length} remaining)` })
								}),
								!contactsState.hasMore && contactsState.items.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? `Semua ${contactsState.items.length} kontak telah ditampilkan.` : `All ${contactsState.items.length} contacts loaded.`
								})
							]
						})]
					})
				]
			}),
			previewItem && /* @__PURE__ */ import_jsx_runtime.jsx(MediaPreviewModal, {
				item: previewItem,
				lang,
				inlineUrl: safeCallUrlBuilder(getMediaFileUrl, previewItem.id, false),
				downloadUrl: safeCallUrlBuilder(getMediaFileUrl, previewItem.id, true),
				onClose: () => setPreviewItem(null)
			})
		]
	});
};
export { ContactsMediaView };
