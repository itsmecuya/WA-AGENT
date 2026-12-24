import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { Et as ShieldCheck, H as createDefaultPreviewStatus, It as Power, Ot as ShieldAlert, Pt as RefreshCw, Qt as Globe, U as createSystemReliabilityBridge, Ut as MapPin, W as detectOemDiagnosticProfile, Xt as Info, _n as Bell, _t as User, f as formatInstalledVersionLabel, h as isPreReleaseVersion, m as getReleaseChannelLabel, p as getInstalledAppVersionInfo, sn as ExternalLink, un as Cpu, w as AppMark, wt as SlidersHorizontal, yn as BatteryCharging } from "./index-C9LcbYVl.js";
import { t as CodeXml } from "./code-xml-Dkuxh3jG.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
// src/components/AboutView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CUYARA_YOUTUBE_URL = "https://www.youtube.com/@ITSME-CUYA";
var CUYARA_INSTAGRAM_URL = "https://www.instagram.com/itsme.cuya/";
var CUYARA_GITHUB_PROFILE_URL = "https://github.com/itsmecuya";
var CUYARA_DEVELOPER_HUB_URL = "https://itsmecuya.vercel.app/";
var CUYARA_SAWERIA_URL = "https://saweria.co/halocuya";
var CUYARA_TRAKTEER_URL = "https://trakteer.id/itsme.cuya";
var AboutView = ({ language = "id", reliabilityStatus, reliabilityAdapter, onOpenBackgroundSetup }) => {
	const isId = language === "id";
	const fallbackAdapter = import_react.useMemo(() => createSystemReliabilityBridge(), []);
	const activeAdapter = reliabilityAdapter ?? fallbackAdapter;
	const activeStatus = reliabilityStatus ?? createDefaultPreviewStatus();
	const installedInfo = import_react.useMemo(() => getInstalledAppVersionInfo(), []);
	const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
	const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
	const oemProfile = import_react.useMemo(() => detectOemDiagnosticProfile(activeStatus.manufacturer, activeStatus.brand), [activeStatus.manufacturer, activeStatus.brand]);
	const guideSteps = isId ? oemProfile.guideStepsId : oemProfile.guideStepsEn;
	const [diagnosticNotice, setDiagnosticNotice] = import_react.useState(null);
	const getDiagnosticBadge = (state) => {
		if (state === "ACTIVE") return {
			label: isId ? "AKTIF" : "ACTIVE",
			className: "border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"
		};
		if (state === "INACTIVE") return {
			label: isId ? "BELUM AKTIF" : "INACTIVE",
			className: "border border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]"
		};
		return {
			label: isId ? "TIDAK DAPAT DIVERIFIKASI" : "CANNOT VERIFY",
			className: "border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"
		};
	};
	const triggerDiagnosticSetting = (action, settingLabel, targetIntent) => {
		action();
		if (activeStatus.isNativeAndroid) setDiagnosticNotice({
			title: isId ? `Membuka ${settingLabel}` : `Opening ${settingLabel}`,
			detail: isId ? `Intent ${targetIntent} diluncurkan. Status diperiksa ulang otomatis saat kembali.` : `Launched ${targetIntent}. Status will re-check automatically on return.`
		});
		else setDiagnosticNotice({
			title: isId ? `Pengujian ${settingLabel} Membutuhkan Perangkat Android` : `${settingLabel} Requires Native Android Device`,
			detail: isId ? `Browser Preview tidak dapat membuka Settings sistem (${targetIntent}) atau mengubah izin Android secara otomatis.` : `Browser Preview cannot launch OS Settings (${targetIntent}) or grant native permissions automatically.`
		});
	};
	const checkStates = activeStatus.checkStates;
	const autostartBadge = getDiagnosticBadge(checkStates.autostart);
	const batteryBadge = getDiagnosticBadge(checkStates.batteryOptimization);
	const notificationsBadge = getDiagnosticBadge(checkStates.notifications);
	const autoRevokeBadge = getDiagnosticBadge(checkStates.autoRevoke);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "grid grid-cols-1 gap-6 lg:grid-cols-12",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-6 space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(User, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-semibold uppercase tracking-wide text-[var(--md-on-surface)]",
							children: "DEVELOPER PROFILE"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-display text-xl font-bold text-[var(--md-on-surface)]",
								children: "SURYA ALFARIZKY"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-sm font-medium text-[var(--md-primary)]",
								children: "@ITSME.CUYA"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "inline-flex items-center gap-1.5 text-sm text-[var(--md-on-surface-variant)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(MapPin, {
									className: "h-4 w-4 text-[var(--md-on-surface-variant)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Bandar Lampung, Indonesia" })]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
							children: "Developer Social Media & Platforms"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_YOUTUBE_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "YouTube",
									title: "YouTube (@ITSME-CUYA)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[#FF0000]/75 active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("path", {
											fill: "#FF0000",
											d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("path", {
											fill: "#FFFFFF",
											d: "M9.545 15.568V8.432L15.818 12l-6.273 3.568z"
										})]
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_INSTAGRAM_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Instagram",
									title: "Instagram (@ITSME.CUYA)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)] active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
												x: "2",
												y: "2",
												width: "20",
												height: "20",
												rx: "5",
												stroke: "#A855F7",
												strokeWidth: "2"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
												cx: "12",
												cy: "12",
												r: "4",
												stroke: "#F8FAFC",
												strokeWidth: "2"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
												cx: "17.5",
												cy: "6.5",
												r: "1.2",
												fill: "#C084FC"
											})
										]
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_DEVELOPER_HUB_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Developer Hub",
									title: "Developer Hub (itsmecuya.vercel.app)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)] active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Globe, {
										className: "h-5 w-5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_GITHUB_PROFILE_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "GitHub",
									title: "GitHub (itsmecuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)] active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5 fill-[#F8FAFC]",
										"aria-hidden": "true",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" })
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_SAWERIA_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Saweria",
									title: "Saweria (halocuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[#FAAF18] active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
											x: "2.5",
											y: "2.5",
											width: "19",
											height: "19",
											rx: "5",
											fill: "#FAAF18"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("path", {
											d: "M15.6 8.3c-.7-.8-1.9-1.2-3.4-1.2-2.2 0-3.6 1-3.6 2.6 0 1.7 1.4 2.3 3.4 2.7 1.5.3 2.1.6 2.1 1.3 0 .8-.8 1.3-2 1.3-1.2 0-2.2-.4-3-1.1l-1.3 1.6c1 1 2.4 1.5 4.2 1.5 2.5 0 4.2-1.1 4.2-3 0-1.7-1.2-2.4-3.4-2.8-1.5-.3-2.1-.6-2.1-1.2 0-.6.6-1 1.6-1 1 0 1.8.3 2.4.8l.9-1.5z",
											fill: "#030303"
										})]
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: CUYARA_TRAKTEER_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Trakteer",
									title: "Trakteer (itsme.cuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] transition-all duration-150 hover:border-[#BE1E2D] active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
												x: "2.5",
												y: "2.5",
												width: "19",
												height: "19",
												rx: "5",
												fill: "#BE1E2D"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("path", {
												d: "M8.5 11.2c0-2.1 1.5-3.7 3.5-3.7s3.5 1.6 3.5 3.7c0 .8-.5 1.4-1.2 1.6l-2.3 5.7-2.3-5.7c-.7-.2-1.2-.8-1.2-1.6z",
												fill: "#FFFFFF"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
												cx: "12",
												cy: "10.2",
												r: "1.2",
												fill: "#BE1E2D"
											})
										]
									})
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CodeXml, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
							children: "Developer & Application Identity"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
						size: 44,
						glow: true
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
					className: "space-y-3 text-sm",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.048] pb-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: "Application Name"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: "CUYARA Core"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.048] pb-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: isId ? "Versi Terpasang" : "Installed Version"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
								className: "flex items-center gap-2 font-mono text-xs text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: formatInstalledVersionLabel(installedInfo) }), isPrerelease && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/12 px-1.5 py-0.5 text-[11px] font-semibold uppercase text-[#92400E] dark:text-[#FBBF24]",
									children: releaseChannel
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.048] pb-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: "Application ID"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: "font-mono text-xs text-[var(--md-on-surface)]",
								children: installedInfo.packageName
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.048] pb-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: "Kotlin Namespace"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: "font-mono text-xs text-[var(--md-on-surface)]",
								children: "com.cuyara.core"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.048] pb-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: "Public Distribution"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: "font-mono text-xs text-[var(--md-on-surface)]",
								children: "itsmecuya/CUYARA-Core · Source: itsmecuya/SC-CUYARA-Core"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)]",
								children: "Target Architecture"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: "font-mono text-xs text-[var(--md-on-surface)]",
								children: "Kotlin · Compose M3 · Javet · arm64-v8a"
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-12 space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Cpu, {
									className: "h-4 w-4 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Diagnostik OEM Auto-Start & Background Service" : "OEM Auto-Start & Background Task Diagnostic"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
								children: isId ? "Deteksi pengaturan spesifik pabrikan (seperti Xiaomi/Redmi MIUI, ColorOS, FuntouchOS) dan buka halaman setelan Android langsung lewat Intent agar BotForegroundService tetap aktif." : "Detects manufacturer-specific Auto-Start and background restrictions (e.g., Xiaomi/Redmi MIUI, ColorOS, FuntouchOS) and launches Android Intent settings so BotForegroundService stays alive."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2.5 shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									activeAdapter.refreshStatus?.();
									setDiagnosticNotice({
										title: isId ? "Status Diperiksa Ulang" : "Status Refreshed",
										detail: activeStatus.isNativeAndroid ? isId ? "Membaca status izin latar belakang terbaru dari Android." : "Re-queried live background permission state from Android." : isId ? "Status Web Simulator disegarkan tanpa memalsukan izin native." : "Web Simulator status refreshed without fabricating permissions."
									});
								},
								className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Periksa Ulang" : "Refresh" })]
							}), onOpenBackgroundSetup && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: onOpenBackgroundSetup,
								className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Wizard Setup Wajib" : "Open Setup Wizard" })]
							})]
						})]
					}),
					diagnosticNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "status",
						className: "flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-amber-800 dark:text-[#FDE68A]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Info, {
							className: "mt-0.5 h-4 w-4 shrink-0",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-0.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold",
								children: diagnosticNotice.title
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] opacity-90",
								children: diagnosticNotice.detail
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 sm:grid-cols-2 lg:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: isId ? "Pabrikan & Model Terdeteksi" : "Detected Manufacturer & Model"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-xs font-semibold text-[var(--md-on-surface)] break-words",
									children: [
										activeStatus.manufacturer,
										activeStatus.model && activeStatus.model !== activeStatus.manufacturer ? ` · ${activeStatus.model}` : "",
										" ",
										"(API ",
										activeStatus.androidSdk,
										")"
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: isId ? "Profil Task-Killer OEM" : "OEM Background Profile"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs font-semibold text-[var(--md-primary)]",
									children: oemProfile.displayLabel
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1 sm:col-span-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[var(--md-on-surface-variant)]",
									children: isId ? "Target Android Intent Auto-Start" : "Resolved Auto-Start Intent Target"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-[11px] text-[var(--md-primary)] break-all",
									children: activeStatus.recommendedAutoStartIntent || oemProfile.autoStartIntent
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-4 md:grid-cols-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Power, {
												className: "h-4 w-4 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: isId ? "OEM Auto-Start / Mulai Otomatis" : "OEM Auto-Start / Background Launch"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185]",
												children: isId ? "WAJIB" : "REQUIRED"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${autostartBadge.className}`,
												children: autostartBadge.label
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: isId ? "Menggunakan Intent khusus pabrikan (mis. com.miui.securitycenter pada Xiaomi/Redmi) dengan fallback ke Detail Aplikasi. Status Autostart tidak dapat dibaca universal oleh OS." : "Launches manufacturer-specific Intent with App Info fallback. Autostart cannot be universally read by Android."
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2 pt-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => triggerDiagnosticSetting(() => activeAdapter.openAutostartSettings(), isId ? "Autostart OEM" : "OEM Autostart", activeStatus.recommendedAutoStartIntent || oemProfile.autoStartIntent),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Setelan Auto-Start" : "Open Auto-Start Settings" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => activeAdapter.confirmAutostartEnabled(!activeStatus.autostartConfirmedByUser),
										className: `inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${checkStates.autostart === "ACTIVE" ? "border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: checkStates.autostart === "ACTIVE" ? isId ? "Sudah Diaktifkan (Manual)" : "Confirmed Active" : isId ? "Konfirmasi Aktif" : "Confirm Active" })]
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(BatteryCharging, {
												className: "h-4 w-4 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: isId ? "Pembatasan Baterai & PowerKeeper" : "Battery Optimization & OEM Saver"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185]",
												children: isId ? "WAJIB" : "REQUIRED"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${batteryBadge.className}`,
												children: batteryBadge.label
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-muted)] break-all",
										children: ["Intent: ", activeStatus.recommendedBatteryIntent || oemProfile.batteryIntent]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2 pt-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => triggerDiagnosticSetting(() => activeAdapter.requestDisableBatteryOptimization(), isId ? "Optimasi Baterai Android" : "Battery Optimization", "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Matikan Optimasi Baterai" : "Disable Battery Optimization" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										})]
									}), oemProfile.requiresAggressiveOemAction && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => triggerDiagnosticSetting(() => activeAdapter.openOemBatterySettings(), isId ? "Setelan Baterai OEM" : "OEM Battery Settings", activeStatus.recommendedBatteryIntent || oemProfile.batteryIntent),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Setelan Baterai OEM" : "Open OEM Battery Settings" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										})]
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bell, {
												className: "h-4 w-4 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: isId ? "Notifikasi Foreground Service" : "Foreground Service Notification"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185]",
												children: isId ? "WAJIB" : "REQUIRED"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${notificationsBadge.className}`,
												children: notificationsBadge.label
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: isId ? "Memeriksa izin POST_NOTIFICATIONS (Android 13+) serta status channel cuyara_core_runtime." : "Checks POST_NOTIFICATIONS (Android 13+) and cuyara_core_runtime notification channel status."
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => triggerDiagnosticSetting(() => activeAdapter.requestNotifications(), isId ? "Pengaturan Notifikasi" : "Notification Settings", "android.settings.APP_NOTIFICATION_SETTINGS"),
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Setelan Notifikasi" : "Open Notification Settings" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
										"aria-hidden": "true"
									})]
								}) })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [checkStates.autoRevoke === "ACTIVE" ? /* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
												className: "h-4 w-4 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, {
												className: "h-4 w-4 text-[#92400E] dark:text-[#FBBF24]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "text-sm font-semibold text-[var(--md-on-surface)]",
												children: isId ? "Izin Aplikasi & Anti Auto-Revoke" : "App Permissions & Auto-Revoke"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]",
												children: isId ? "DISARANKAN" : "RECOMMENDED"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${autoRevokeBadge.className}`,
												children: autoRevokeBadge.label
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: isId ? "Membuka Intent ACTION_AUTO_REVOKE_PERMISSIONS / Info Aplikasi agar izin tidak dicabut otomatis. Status sistem hanya terbaca pada Android API 30+." : "Launches ACTION_AUTO_REVOKE_PERMISSIONS / App Info. OS Auto-Revoke status is only readable on Android API 30+."
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => triggerDiagnosticSetting(() => activeAdapter.openAppPermissionsSettings(), isId ? "Izin Aplikasi & Auto-Revoke" : "App Permissions & Auto-Revoke", "android.settings.APPLICATION_DETAILS_SETTINGS / ACTION_AUTO_REVOKE_PERMISSIONS"),
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Izin Aplikasi" : "Open App Permissions" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
										"aria-hidden": "true"
									})]
								}) })]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-semibold text-[var(--md-on-surface)]",
							children: isId ? `Panduan Khusus Perangkat: ${oemProfile.displayLabel}` : `Device-Specific Guide: ${oemProfile.displayLabel}`
						}), /* @__PURE__ */ import_jsx_runtime.jsx("ol", {
							className: "list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
							children: guideSteps.map((step) => /* @__PURE__ */ import_jsx_runtime.jsx("li", { children: step }, step))
						})]
					})
				]
			})
		]
	});
};
export { AboutView, CUYARA_DEVELOPER_HUB_URL, CUYARA_GITHUB_PROFILE_URL, CUYARA_INSTAGRAM_URL, CUYARA_SAWERIA_URL, CUYARA_TRAKTEER_URL, CUYARA_YOUTUBE_URL };
