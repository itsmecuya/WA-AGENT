import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { n as CUYARA_REPO_URL, r as loadCuyaraReadme, t as CUYARA_README_BLOB_URL } from "./githubReadme-U_0vn4Np.js";
import { Ht as MessageCircle, Pt as RefreshCw, a as GitHubGlyph, h as isPreReleaseVersion, m as getReleaseChannelLabel, o as formatIndonesianDateTime, p as getInstalledAppVersionInfo, sn as ExternalLink, u as COMMUNITY_WHATSAPP_URL, vn as BellRing } from "./index-C9LcbYVl.js";
import { t as MarkdownRenderer } from "./MarkdownRenderer-D1_e7oLh.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as WifiOff } from "./wifi-off-DKqUA086.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Database } from "./database-BOVeN92d.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileWarning = createLucideIcon("file-warning", [
	["path", {
		d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
		key: "1rqfz7"
	}],
	["path", {
		d: "M12 9v4",
		key: "juzpu7"
	}],
	["path", {
		d: "M12 17h.01",
		key: "p32p05"
	}]
]);
// src/components/GitHubPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var GitHubPage = ({ releaseStatus = null, checkingUpdate = false, onRefreshUpdateCheck, onOpenUpdateModal, onPreviewWelcome }) => {
	const [loading, setLoading] = import_react.useState(true);
	const [refreshing, setRefreshing] = import_react.useState(false);
	const [state, setState] = import_react.useState(null);
	const fetchReadme = import_react.useCallback(async (isManualRefresh = false) => {
		if (isManualRefresh) setRefreshing(true);
		else setLoading(true);
		const result = await loadCuyaraReadme();
		setState(result);
		setLoading(false);
		setRefreshing(false);
	}, []);
	import_react.useEffect(() => {
		fetchReadme(false);
	}, [fetchReadme]);
	const formattedTimestamp = state?.fetchedAtMs != null ? formatIndonesianDateTime(state.fetchedAtMs) : null;
	const installedInfo = getInstalledAppVersionInfo();
	const installedVersionLabel = releaseStatus?.currentVersion ?? installedInfo.versionName;
	const installedVersionCode = releaseStatus?.currentVersionCode ?? installedInfo.versionCode;
	const installedCodeSuffix = installedVersionCode ? ` (Build ${installedVersionCode})` : "";
	const installedPrerelease = isPreReleaseVersion(installedVersionLabel);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-w-0 w-full space-y-4",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5 space-y-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
							className: `h-4 w-4 shrink-0 ${releaseStatus?.hasUpdate ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-sm font-bold text-[var(--md-on-surface)]",
								children: "Pembaruan Aplikasi & Rilis Publik"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: [
									"Versi terpasang:",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono font-semibold text-[var(--md-on-surface)]",
										children: [
											"v",
											installedVersionLabel,
											installedCodeSuffix
										]
									}),
									installedPrerelease ? ` (${getReleaseChannelLabel(installedVersionLabel)})` : "",
									" ",
									"· Rilis terbaru:",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `font-mono font-semibold ${releaseStatus?.hasUpdate ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
										children: releaseStatus?.latestVersion ? `${releaseStatus.latestVersion}${releaseStatus.latestVersionCode ? ` (Build ${releaseStatus.latestVersionCode})` : ""}` : releaseStatus?.status === "no-release" ? "Belum ada release/tag" : releaseStatus?.status === "offline" ? "Offline (cek tertunda)" : "Memeriksa…"
									}),
									releaseStatus?.hasUpdate ? " (Update Tersedia!)" : ""
								]
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid w-full grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center",
						children: [
							onRefreshUpdateCheck && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: onRefreshUpdateCheck,
								disabled: checkingUpdate,
								className: "inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all hover:border-[var(--md-primary)]/60 disabled:opacity-60",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
									className: `h-3.5 w-3.5 text-[var(--md-primary)] ${checkingUpdate ? "animate-spin" : ""}`,
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: checkingUpdate ? "Mengecek…" : "Cek Versi Rilis" })]
							}),
							releaseStatus?.hasUpdate && onOpenUpdateModal ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: onOpenUpdateModal,
								className: "inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[#FBBF24]/60 bg-[#FBBF24]/15 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] transition-all hover:bg-[#FBBF24]/25",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
									"Download Update (",
									releaseStatus.latestVersion,
									")"
								] })
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
								href: releaseStatus?.hasUpdate ? releaseStatus.releaseUrl || "https://github.com/itsmecuya/CUYARA-Core/releases" : CUYARA_REPO_URL,
								target: "_blank",
								rel: "noopener noreferrer",
								className: "inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition-all hover:brightness-110",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buka CUYARA-Core" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
								href: COMMUNITY_WHATSAPP_URL,
								target: "_blank",
								rel: "noopener noreferrer",
								className: "inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[var(--md-primary)] transition-all hover:bg-[var(--md-primary-container)]/20",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(MessageCircle, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Gabung Komunitas" }),
									/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									})
								]
							}),
							onPreviewWelcome && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: onPreviewWelcome,
								className: "inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] transition-all hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Info & Sambutan" })
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-4 py-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2.5 min-w-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(GitHubGlyph, { className: "h-4 w-4 shrink-0 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "truncate font-mono text-xs font-semibold text-[var(--md-on-surface)]",
							children: "itsmecuya/CUYARA-Core · README.md"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "truncate text-[11px] text-[var(--md-on-surface-variant)]",
							children: state?.source === "network" && formattedTimestamp ? `Dimuat langsung dari GitHub (${formattedTimestamp})` : state?.source === "cache-validated" && formattedTimestamp ? `Tervalidasi dari cache (${formattedTimestamp})` : state?.source === "cache-fallback" && formattedTimestamp ? `Menampilkan cache terakhir (${formattedTimestamp})` : "Mengambil dokumen dari raw.githubusercontent.com"
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex min-w-0 max-w-full flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => void fetchReadme(true),
							disabled: loading || refreshing,
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97] disabled:opacity-60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
								className: `h-3.5 w-3.5 text-[var(--md-primary)] ${refreshing ? "animate-spin" : ""}`,
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: refreshing ? "Memuat…" : "Refresh" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
							href: CUYARA_README_BLOB_URL,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "README Asli" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
								className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
								"aria-hidden": "true"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
							href: CUYARA_REPO_URL,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Repository" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
								className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
								"aria-hidden": "true"
							})]
						})
					]
				})]
			}),
			state?.source === "cache-fallback" && state.errorMessage && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				role: "status",
				className: "flex flex-col gap-3 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-2.5 text-xs text-[var(--md-on-surface)]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Database, {
						className: "mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
						children: "Menampilkan Konten Cache Terakhir"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-0.5 text-[var(--md-on-surface-variant)]",
						children: state.errorMessage
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => void fetchReadme(true),
					className: "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#FBBF24]/50 bg-[var(--md-surface-container)] px-3 py-1 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[#FBBF24]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
						className: "h-3 w-3",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Coba Lagi" })]
				})]
			}),
			loading && !state?.markdown ? /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				"aria-busy": "true",
				"aria-label": "Memuat README.md",
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-3 text-sm text-[var(--md-on-surface-variant)]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-4 w-4 animate-spin rounded-full border-2 border-black/[0.08] dark:border-white/[0.08] border-t-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mengambil README.md terbaru dari itsmecuya/CUYARA-Core…" })]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-3 animate-pulse",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-8 w-2/3 rounded-lg bg-[var(--md-surface-container-high)]" }),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-4 w-full rounded bg-[var(--md-surface-container-high)]" }),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-4 w-5/6 rounded bg-[var(--md-surface-container-high)]" }),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-32 w-full rounded-xl bg-[var(--md-surface-container-high)]" }),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-4 w-3/4 rounded bg-[var(--md-surface-container-high)]" })
					]
				})]
			}) : state?.markdown ? /* @__PURE__ */ import_jsx_runtime.jsx("article", {
				"aria-label": "CUYARA Core README",
				className: "min-w-0 w-full overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-8",
				children: /* @__PURE__ */ import_jsx_runtime.jsx(MarkdownRenderer, { markdown: state.markdown })
			}) : /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				role: "alert",
				className: "rounded-xl border border-[#FB7185]/40 bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-3",
					children: [state?.errorKind === "offline" ? /* @__PURE__ */ import_jsx_runtime.jsx(WifiOff, {
						className: "mt-0.5 h-5 w-5 shrink-0 text-[#9F1239] dark:text-[#FB7185]",
						"aria-hidden": "true"
					}) : state?.errorKind === "empty" ? /* @__PURE__ */ import_jsx_runtime.jsx(FileWarning, {
						className: "mt-0.5 h-5 w-5 shrink-0 text-[#92400E] dark:text-[#FBBF24]",
						"aria-hidden": "true"
					}) : /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
						className: "mt-0.5 h-5 w-5 shrink-0 text-[#9F1239] dark:text-[#FB7185]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: state?.errorKind === "offline" ? "Tidak Ada Koneksi Internet" : state?.errorKind === "rate-limit" ? "Batas Permintaan GitHub Tercapai" : state?.errorKind === "empty" ? "README Kosong" : "Gagal Memuat README.md"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-sm text-[var(--md-on-surface-variant)]",
							children: state?.errorMessage ?? "Tidak dapat mengambil file README.md dari repository resmi CUYARA Core dan belum ada cache tersimpan."
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-3 pt-1",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => void fetchReadme(true),
						className: "inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 active:scale-[0.97]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Coba Lagi" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
						href: CUYARA_README_BLOB_URL,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buka README di GitHub" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						})]
					})]
				})]
			})
		]
	});
};
export { GitHubPage };
