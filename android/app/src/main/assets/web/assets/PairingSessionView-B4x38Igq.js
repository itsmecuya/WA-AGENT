import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { Ct as Smartphone, D as ScannableQrSvg, Et as ShieldCheck, M as UI_COPY, Mt as RotateCw, Pt as RefreshCw, T as BotConnectionStateBadge, V as validateWhatsAppPhoneInput, Yt as KeyRound, dn as Copy, fn as Check, j as resolveAuthSessionDisplay, k as hasPersistedBotSession, z as formatPhoneWithSensor } from "./index-C9LcbYVl.js";
import { t as QrCode } from "./qr-code-C7CT17JT.js";
import { t as Square } from "./square-CJ0bCxnL.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as HardDrive } from "./hard-drive-CK0LIoGr.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as X } from "./x-D50sVOrZ.js";
import { t as Clock } from "./clock-D67shP_E.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Phone = createLucideIcon("phone", [["path", {
	d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
	key: "9njp5v"
}]]);
// src/components/PairingSessionView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PairingSessionView = ({ info, infoHydrated = true, config, qrData, busy, pairingMode: controlledPairingMode, onPairingModeChange, phoneNumber: controlledPhoneNumber, onPhoneNumberChange, onStart, onRequestQr, onStop, onReconnect, onRequestPairingCode, onDeleteSession, redirectNotice = null, onDismissRedirectNotice, onBackToDashboard }) => {
	const lang = config.language;
	const copy = UI_COPY[lang];
	const [internalPairingMode, setInternalPairingMode] = import_react.useState("QR");
	const [internalPhoneInput, setInternalPhoneInput] = import_react.useState("");
	const [pairingError, setPairingError] = import_react.useState(null);
	const [isRequestingCode, setIsRequestingCode] = import_react.useState(false);
	const [copiedCode, setCopiedCode] = import_react.useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = import_react.useState(false);
	const [nowMs, setNowMs] = import_react.useState(() => Date.now());
	const phoneInputRef = import_react.useRef(null);
	const qrTabRef = import_react.useRef(null);
	const codeTabRef = import_react.useRef(null);
	const requestLockRef = import_react.useRef(false);
	const hasSavedSession = hasPersistedBotSession(info);
	const authSessionDisplay = resolveAuthSessionDisplay({
		info,
		hydrated: infoHydrated,
		language: lang
	});
	const pairingMode = controlledPairingMode ?? internalPairingMode;
	const phoneInput = controlledPhoneNumber ?? internalPhoneInput;
	import_react.useEffect(() => {
		const expiresAt = info.qrExpiresAtMs;
		if (!expiresAt || info.connectionState === "CONNECTED") return;
		const tick = () => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			const current = Date.now();
			setNowMs(current);
			if (current >= expiresAt && timer !== null) {
				window.clearInterval(timer);
				timer = null;
			}
		};
		let timer = Date.now() < expiresAt ? window.setInterval(tick, 1e3) : null;
		const handleVisibility = () => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			setNowMs(Date.now());
		};
		if (typeof document !== "undefined") document.addEventListener("visibilitychange", handleVisibility);
		return () => {
			if (timer !== null) window.clearInterval(timer);
			if (typeof document !== "undefined") document.removeEventListener("visibilitychange", handleVisibility);
		};
	}, [info.qrExpiresAtMs, info.connectionState]);
	const setPairingMode = (nextMode) => {
		if (controlledPairingMode === void 0) setInternalPairingMode(nextMode);
		onPairingModeChange?.(nextMode);
	};
	const setPhoneInput = (nextPhone) => {
		if (controlledPhoneNumber === void 0) setInternalPhoneInput(nextPhone);
		onPhoneNumberChange?.(nextPhone);
	};
	const phoneValidation = validateWhatsAppPhoneInput(phoneInput, lang);
	const normalizedEnteredPhone = phoneValidation.digits;
	const handleModeSwitch = (nextMode) => {
		setPairingMode(nextMode);
		setPairingError(null);
	};
	const handleTabKeyDown = (e) => {
		if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
			e.preventDefault();
			const nextMode = pairingMode === "QR" ? "PAIRING_CODE" : "QR";
			handleModeSwitch(nextMode);
			if (nextMode === "QR") qrTabRef.current?.focus();
			else codeTabRef.current?.focus();
		}
	};
	const handleTriggerQr = async (refresh) => {
		setPairingError(null);
		try {
			if (onRequestQr) await onRequestQr(refresh);
			else onStart();
		} catch (err) {
			setPairingError(err instanceof Error ? err.message : "Failed to request QR code.");
		}
	};
	const handleGenerateCode = async (e) => {
		e?.preventDefault();
		if (requestLockRef.current || isRequestingCode) return;
		setPairingError(null);
		if (!phoneValidation.valid) {
			setPairingError(phoneValidation.reason || (lang === "id" ? "Masukkan nomor WhatsApp format internasional tanpa tanda + (contoh: 6281234567890)." : "Enter a valid WhatsApp phone number without + (e.g. 6281234567890)."));
			phoneInputRef.current?.focus();
			return;
		}
		requestLockRef.current = true;
		setIsRequestingCode(true);
		try {
			await onRequestPairingCode(normalizedEnteredPhone);
		} catch (err) {
			setPairingError(err instanceof Error ? err.message : "Failed to request pairing code.");
		} finally {
			requestLockRef.current = false;
			setIsRequestingCode(false);
		}
	};
	const handleCopyCode = () => {
		if (!info.lastPairingCode) return;
		if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(info.lastPairingCode).catch(() => void 0);
		setCopiedCode(true);
		window.setTimeout(() => setCopiedCode(false), 1800);
	};
	const qrSecondsRemaining = info.qrExpiresAtMs && qrData ? Math.max(0, Math.ceil((info.qrExpiresAtMs - nowMs) / 1e3)) : null;
	const isQrExpired = info.qrStatus === "expired" || qrSecondsRemaining !== null && qrSecondsRemaining <= 0;
	const getQrLifecycleLabel = () => {
		if (info.connectionState === "CONNECTED") return {
			text: lang === "id" ? "Terhubung" : "Connected",
			toneClass: "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/12 text-[var(--md-primary)]"
		};
		if (info.connectionState === "ERROR" || info.qrStatus === "failed") return {
			text: lang === "id" ? "Login gagal" : "Login failed",
			toneClass: "border-[#F43F5E]/50 bg-[#F43F5E]/12 text-[#9F1239] dark:text-[#FB7185]"
		};
		if (isQrExpired) return {
			text: lang === "id" ? "QR kedaluwarsa" : "QR expired",
			toneClass: "border-[#F43F5E]/50 bg-[#F43F5E]/12 text-[#9F1239] dark:text-[#FB7185]"
		};
		if (info.qrStatus === "refreshed" && qrData) return {
			text: lang === "id" ? "QR diperbarui · Menunggu scan" : "QR refreshed · Waiting scan",
			toneClass: "border-[#F59E0B]/50 bg-[#F59E0B]/12 text-[#92400E] dark:text-[#FBBF24]"
		};
		if (qrData) return {
			text: lang === "id" ? "QR tersedia · Menunggu scan" : "QR available · Waiting scan",
			toneClass: "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 text-[var(--md-primary)]"
		};
		if (info.connectionState === "NETWORK_OFFLINE") return {
			text: lang === "id" ? "Menunggu internet untuk QR…" : "Waiting for network for QR…",
			toneClass: "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#92400E] dark:text-[#FBBF24]"
		};
		if (info.connectionState === "CONNECTING" || info.connectionState === "RECONNECTING") return {
			text: lang === "id" ? "Membuat socket QR…" : "Initializing QR socket…",
			toneClass: "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 text-[var(--md-primary)]"
		};
		return {
			text: lang === "id" ? "Belum ada QR aktif" : "No active QR",
			toneClass: "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]"
		};
	};
	const qrLifecycle = getQrLifecycleLabel();
	const isPairingActive = info.connectionState === "QR_REQUIRED" || info.connectionState === "PAIRING_CODE_REQUIRED" || info.connectionState === "CONNECTING" || info.connectionState === "RECONNECTING" || info.connectionState === "NETWORK_OFFLINE";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			redirectNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				role: "status",
				className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-4 py-3 text-xs text-[var(--md-on-surface)]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-2.5 min-w-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
						className: "mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-0.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold text-[var(--md-on-surface)]",
							children: lang === "id" ? "Perlu Menautkan WhatsApp Terlebih Dahulu" : "WhatsApp Pairing Required First"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[var(--md-on-surface-variant)] leading-relaxed",
							children: redirectNotice
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2",
					children: [onBackToDashboard && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onBackToDashboard,
						className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: lang === "id" ? "Kembali ke Dashboard" : "Back to Dashboard"
					}), onDismissRedirectNotice && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onDismissRedirectNotice,
						"aria-label": "Tutup pesan",
						className: "rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					})]
				})]
			}),
			info.connectionState === "CONNECTED" && info.sessionExists && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-xs text-[#065F46] dark:text-[#34D399]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
						className: "h-4 w-4 shrink-0",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? `WhatsApp sudah terhubung (${info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : "Aktif"}). Sesi tersimpan aman.` : `WhatsApp is connected (${info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : "Active"}). Session saved securely.` })]
				}), onBackToDashboard && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: onBackToDashboard,
					className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
					children: lang === "id" ? "Buka Dashboard" : "Go to Dashboard"
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 gap-6 xl:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 xl:col-span-7 space-y-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Pairing Perangkat WhatsApp" : "WhatsApp Device Pairing"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: lang === "id" ? "Ikuti 3 langkah mudah di bawah untuk menautkan akun WhatsApp Anda dengan aman." : "Follow the 3 simple steps below to link your WhatsApp account securely."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsx(BotConnectionStateBadge, {
								state: info.connectionState,
								isMock: info.isMock,
								language: lang,
								sessionExists: info.sessionExists,
								authSessionStatus: info.authSessionStatus,
								runtimeState: info.runtimeState,
								unifiedConnectionState: info.unifiedConnectionState,
								stoppedByUser: info.stoppedByUser,
								desiredState: info.desiredState
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/80 p-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono font-bold text-[var(--md-primary)]",
											children: "1."
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: lang === "id" ? "Pilih Metode" : "Pick Method"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-0.5 text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "QR Code atau Pairing Code 8 digit." : "QR Code or 8-digit Pairing Code."
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/80 p-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono font-bold text-[var(--md-primary)]",
											children: "2."
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: lang === "id" ? "Minta & Tautkan" : "Request & Link"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-0.5 text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "Buka WA HP → Perangkat Tertaut." : "Open phone WA → Linked Devices."
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/80 p-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono font-bold text-[var(--md-primary)]",
											children: "3."
										}),
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: lang === "id" ? "Otomatis Siap" : "Auto Ready"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-0.5 text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "Sesi disimpan & kembali ke Dashboard." : "Session saved & returns to Dashboard."
										})
									]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-semibold text-[var(--md-on-surface)]",
								children: lang === "id" ? "Metode Login WhatsApp" : "WhatsApp Login Method"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								role: "tablist",
								"aria-label": "WhatsApp Login Method",
								className: "grid grid-cols-2 gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 sm:inline-grid",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									ref: qrTabRef,
									id: "pairing-tab-qr",
									type: "button",
									role: "tab",
									"aria-selected": pairingMode === "QR",
									"aria-controls": "pairing-panel-qr",
									tabIndex: pairingMode === "QR" ? 0 : -1,
									onClick: () => handleModeSwitch("QR"),
									onKeyDown: handleTabKeyDown,
									className: `inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${pairingMode === "QR" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-[0_0_16px_rgba(147,51,234,0.22)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Login dengan QR" : "Login with QR" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									ref: codeTabRef,
									id: "pairing-tab-code",
									type: "button",
									role: "tab",
									"aria-selected": pairingMode === "PAIRING_CODE",
									"aria-controls": "pairing-panel-code",
									tabIndex: pairingMode === "PAIRING_CODE" ? 0 : -1,
									onClick: () => handleModeSwitch("PAIRING_CODE"),
									onKeyDown: handleTabKeyDown,
									className: `inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${pairingMode === "PAIRING_CODE" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-[0_0_16px_rgba(147,51,234,0.22)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Login dengan Pairing Code" : "Login with Pairing Code" })]
								})]
							})]
						}),
						pairingError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							role: "alert",
							className: "flex items-start gap-2 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 p-3 text-xs text-[#9F1239] dark:text-[#FB7185]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
								className: "mt-0.5 h-4 w-4 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: pairingError })]
						}),
						info.lastError && !pairingError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-3 text-xs text-[#9F1239] dark:text-[#FB7185]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
								className: "mt-0.5 h-4 w-4 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: info.lastError })]
						}),
						pairingMode === "QR" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							id: "pairing-panel-qr",
							role: "tabpanel",
							"aria-labelledby": "pairing-tab-qr",
							className: "flex flex-col items-center gap-6 sm:flex-row sm:items-start rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col items-center gap-2 shrink-0",
								children: [qrData ? /* @__PURE__ */ import_jsx_runtime.jsx(ScannableQrSvg, {
									payload: qrData,
									label: "CUYARA Core WhatsApp QR",
									expired: isQrExpired
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex h-[220px] w-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-center",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
										className: "h-9 w-9 text-[var(--md-on-surface-muted)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-2.5 text-xs text-[var(--md-on-surface-variant)]",
										children: lang === "id" ? "Tekan \"Minta QR\" untuk menerima QR code asli dari WhatsApp Web." : "Click \"Request QR\" to receive a live QR code from WhatsApp Web."
									})]
								}), qrSecondsRemaining !== null && qrData && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, {
										className: "h-3 w-3 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), isQrExpired ? lang === "id" ? "QR kedaluwarsa — tekan Refresh QR" : "QR expired — press Refresh QR" : `${lang === "id" ? "Berlaku" : "Valid"} ${qrSecondsRemaining}s`]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 flex-1 space-y-3.5 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap items-center gap-2",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold ${qrLifecycle.toneClass}`,
											children: qrLifecycle.text
										})
									}),
									info.isMock && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-[#92400E] dark:text-[#FBBF24]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
											className: "mt-0.5 h-4 w-4 shrink-0",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Mode Mock Preview aktif. Hubungkan ke Node.js backend untuk QR WhatsApp nyata." : "Mock Preview active. Connect to Node.js backend for real WhatsApp QR." })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("ol", {
										className: "list-decimal pl-4 space-y-1 text-[var(--md-on-surface-variant)] leading-relaxed",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("li", { children: lang === "id" ? "Tekan tombol Minta QR di bawah ini." : "Click Request QR below." }),
											/* @__PURE__ */ import_jsx_runtime.jsx("li", { children: lang === "id" ? "Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat." : "Open WhatsApp on your phone → Linked Devices → Link a Device." }),
											/* @__PURE__ */ import_jsx_runtime.jsx("li", { children: lang === "id" ? "Pindai QR code di samping sebelum waktu habis. Jika kedaluwarsa, klik Refresh QR." : "Scan the QR code before expiry. If expired, click Refresh QR." })
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-2 pt-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy || info.connectionState === "CONNECTED",
												onClick: () => void handleTriggerQr(false),
												className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
													className: "h-3.5 w-3.5",
													"aria-hidden": "true"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: info.connectionState === "ERROR" ? lang === "id" ? "Coba Minta QR Lagi" : "Retry Request QR" : lang === "id" ? "Minta QR" : "Request QR" })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy || info.connectionState === "CONNECTED",
												onClick: () => void handleTriggerQr(true),
												className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
													className: "h-3.5 w-3.5 text-[var(--md-primary)]",
													"aria-hidden": "true"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isQrExpired ? lang === "id" ? "Buat QR Baru" : "New QR" : "Refresh QR" })]
											}),
											isPairingActive && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy,
												onClick: onStop,
												className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F43F5E]/45 bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/10 disabled:opacity-45",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, {
													className: "h-3.5 w-3.5",
													"aria-hidden": "true"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Batalkan Pairing" : "Cancel Pairing" })]
											})
										]
									})
								]
							})]
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							id: "pairing-panel-code",
							role: "tabpanel",
							"aria-labelledby": "pairing-tab-code",
							onSubmit: handleGenerateCode,
							className: "space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-5",
							children: [
								info.isMock && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
										className: "mt-0.5 h-4 w-4 shrink-0",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "[MOCK PREVIEW] Pairing Code dibuat oleh mock adapter, bukan dari server WhatsApp." : "[MOCK PREVIEW] Pairing code is generated by mock adapter, not WhatsApp servers." })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											htmlFor: "pairing-phone-input",
											className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Phone, {
												className: "h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Masukkan nomor WhatsApp (format internasional tanpa +, contoh: 6281234567890)" : "Enter WhatsApp number (international digits without +, e.g. 6281234567890)" })]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "relative",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												ref: phoneInputRef,
												id: "pairing-phone-input",
												type: "tel",
												value: phoneInput,
												onChange: (e) => {
													setPhoneInput(e.target.value);
													if (pairingError) setPairingError(null);
												},
												disabled: busy || isRequestingCode,
												placeholder: "6281234567890",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] py-2.5 pl-3 pr-9 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none disabled:opacity-60"
											}), phoneInput.length > 0 && !isRequestingCode && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setPhoneInput("");
													setPairingError(null);
													phoneInputRef.current?.focus();
												},
												"aria-label": lang === "id" ? "Hapus nomor WhatsApp" : "Clear phone number",
												className: "absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
													className: "h-3.5 w-3.5",
													"aria-hidden": "true"
												})
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Mendukung 628..., 08..., atau +62 8... (otomatis dinormalisasi ke digit internasional)." : "Supports 628..., 08..., or +62 8... (auto-normalized to international digits)." }), normalizedEnteredPhone && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: `font-mono ${phoneValidation.valid ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
												children: [
													lang === "id" ? "Format terkirim" : "Normalized",
													": ",
													normalizedEnteredPhone
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "submit",
											disabled: busy || isRequestingCode || info.connectionState === "CONNECTED",
											className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 whitespace-nowrap",
											children: [isRequestingCode ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
												className: "h-3.5 w-3.5 animate-spin",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isRequestingCode ? lang === "id" ? "Meminta Pairing Code…" : "Requesting Pairing Code…" : lang === "id" ? "Minta Pairing Code" : "Request Pairing Code" })]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy || isRequestingCode || info.connectionState === "PAIRING_CODE_REQUIRED" && !hasSavedSession,
											onClick: onReconnect,
											className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, {
												className: "h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copy.controls.reconnect })]
										}),
										isPairingActive && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: onStop,
											className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F43F5E]/45 bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/10 disabled:opacity-45",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Batalkan Pairing" : "Cancel Pairing" })]
										})
									]
								}),
								isRequestingCode ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2.5 rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-surface-container)] px-4 py-3 text-xs text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
										className: "h-4 w-4 shrink-0 animate-spin text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Menyiapkan WebSocket & enkripsi Noise WhatsApp sebelum meminta Pairing Code…" : "Waiting for WhatsApp WebSocket & Noise handshake before requesting Pairing Code…" })]
								}) : info.connectionState === "PAIRING_CODE_REQUIRED" && info.lastPairingCode ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-surface-container)] px-5 py-4",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]",
												children: info.isMock ? "Mock Preview Code" : "WhatsApp Pairing Code"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 font-mono text-2xl font-bold tracking-[0.2em] text-[var(--md-on-surface)]",
												children: info.lastPairingCode
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 text-[11px] text-[var(--md-primary)]",
												children: lang === "id" ? "Menunggu Anda memasukkan kode ini di WhatsApp HP…" : "Waiting for you to enter this code on WhatsApp phone…"
											})
										] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: handleCopyCode,
											className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
											children: copiedCode ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, {
												className: "h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Disalin" : "Copied" })] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, {
												className: "h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Salin Kode" : "Copy Code" })] })
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: lang === "id" ? "Cara memasukkan kode: Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat → Tautkan dengan Nomor Telepon, lalu ketik kode di atas." : "How to link: Open WhatsApp on your phone → Linked Devices → Link a Device → Link with phone number instead, then enter the code above."
									})]
								}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Masukkan nomor WhatsApp Anda lalu tekan \"Minta Pairing Code\". Kode 8 karakter dari WhatsApp Web akan muncul di sini untuk dimasukkan di menu Perangkat Tertaut." : "Enter your WhatsApp number and click \"Request Pairing Code\". An 8-character code from WhatsApp Web will appear here for Linked Devices."
								})
							]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 xl:col-span-5 flex flex-col justify-between space-y-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
									children: copy.pairing.sessionTitle
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[var(--md-on-surface-variant)]",
									children: lang === "id" ? "Informasi akun, runtime & lokasi penyimpanan sesi" : "Connected account, runtime & session directory"
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
								className: "divide-y divide-black/[0.07] dark:divide-white/[0.064] text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-3 py-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
											className: "text-[var(--md-on-surface-variant)]",
											children: copy.dashboard.connectedNumberLabel
										}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
											className: "font-mono font-semibold text-[var(--md-on-surface)]",
											children: info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : copy.dashboard.notConnected
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-3 py-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
											className: "text-[var(--md-on-surface-variant)]",
											children: lang === "id" ? "Nama Profil" : "Profile Name"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
											className: "text-[var(--md-on-surface)]",
											children: info.connectedName ?? "-"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-3 py-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
											className: "text-[var(--md-on-surface-variant)]",
											children: copy.dashboard.sessionStatusLabel
										}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
											className: authSessionDisplay.toneClass,
											children: authSessionDisplay.label
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-3 py-2.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
											className: "text-[var(--md-on-surface-variant)]",
											children: "Runtime"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
											className: "font-mono text-[var(--md-primary)] text-right truncate max-w-[230px]",
											children: info.runtimeLabel
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "py-2.5 space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("dt", {
											className: "flex items-center gap-1.5 text-[var(--md-on-surface-variant)]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(HardDrive, {
												className: "h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Direktori Auth Sesi" : "Session Auth Directory" })]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
											className: "truncate font-mono text-[11px] text-[var(--md-on-surface)]",
											children: info.sessionDirectory
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-primary-container)]/5 p-3 space-y-1.5 text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "flex items-center gap-1.5 font-semibold text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
											className: "h-3.5 w-3.5 shrink-0",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Aturan Keamanan Sesi" : "Session Security Rules" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: copy.pairing.sessionNotice }),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: copy.pairing.stopKeepSessionNote })
								]
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: busy || info.connectionState === "DISCONNECTED" && info.unifiedConnectionState !== "SESSION_RESTORING",
							onClick: onStop,
							className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[#A1A1AA] disabled:opacity-45",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Square, {
								className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copy.controls.stop })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: busy,
							onClick: () => setDeleteDialogOpen(true),
							className: "ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F43F5E]/45 bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/10",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copy.controls.deleteSession })]
						})]
					})]
				})]
			}),
			deleteDialogOpen && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "delete-wa-session-title",
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 backdrop-blur-sm p-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "w-full max-w-md rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 shadow-2xl space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							id: "delete-wa-session-title",
							className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
							children: copy.pairing.deleteConfirmTitle
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-sm leading-relaxed text-[var(--md-on-surface-variant)]",
							children: copy.pairing.deleteConfirmBody
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
							children: info.sessionDirectory
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-end gap-3 pt-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setDeleteDialogOpen(false),
								className: "min-h-[40px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-black/[0.14] dark:hover:border-white/[0.14]",
								children: copy.pairing.cancel
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setDeleteDialogOpen(false);
									onDeleteSession();
								},
								className: "min-h-[40px] rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[#FB7185] hover:text-[var(--md-surface-dim)]",
								children: copy.pairing.confirmDelete
							})]
						})
					]
				})
			})
		]
	});
};
export { PairingSessionView };
