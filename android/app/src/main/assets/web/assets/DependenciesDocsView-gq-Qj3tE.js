import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { Bt as Package, Et as ShieldCheck, I as AUTOREADSTORY_SOURCE_REPO, N as controlApiClient, hn as BookOpen, sn as ExternalLink, un as Cpu } from "./index-C9LcbYVl.js";
import { t as MarkdownRenderer } from "./MarkdownRenderer-D1_e7oLh.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Cable = createLucideIcon("cable", [
	["path", {
		d: "M17 19a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1z",
		key: "trhst0"
	}],
	["path", {
		d: "M17 21v-2",
		key: "ds4u3f"
	}],
	["path", {
		d: "M19 14V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V10",
		key: "1mo9zo"
	}],
	["path", {
		d: "M21 21v-2",
		key: "eo0ou"
	}],
	["path", {
		d: "M3 5V3",
		key: "1k5hjh"
	}],
	["path", {
		d: "M4 10a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a2 2 0 0 1-2 2z",
		key: "1dd30t"
	}],
	["path", {
		d: "M7 5V3",
		key: "1t1388"
	}]
]);
// src/core/dependencyDocs.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var DEPENDENCY_GROUPS = [
	{
		id: "frontend",
		titleId: "1. Frontend / UI Dependencies",
		titleEn: "1. Frontend / UI Dependencies",
		summaryId: "Dependency antarmuka React + Tailwind yang disajikan langsung oleh server Express lokal (127.0.0.1) ke WebView tanpa menyertakan Baileys di sisi client.",
		summaryEn: "React + Tailwind UI dependencies served directly from the on-device Express server (127.0.0.1) into Android WebView without bundling Baileys on the client.",
		items: [
			{
				name: "react & react-dom (^19.0.1)",
				role: "UI Component Rendering",
				notes: "Antarmuka kontrol lokal untuk pairing QR/Code, Multi-Bot, Studio, dan Store."
			},
			{
				name: "lucide-react (^0.546.0)",
				role: "Vector Icons",
				notes: "Ikon UI status, pairing, kontak, dan log."
			},
			{
				name: "motion (^12.23.24)",
				role: "UI Transitions",
				notes: "Transisi halus dan SplashGate (menghormati prefers-reduced-motion)."
			},
			{
				name: "tailwindcss & @tailwindcss/vite (^4.3.3)",
				role: "Styling System",
				notes: "Tema Obsidian Emerald Core (#030303 / #0D0D12 / #9333EA / #A855F7)."
			},
			{
				name: "vite & typescript",
				role: "Frontend Build Tooling",
				notes: "Kompilasi SPA statis ke dist/ lalu disinkronkan ke assets/web/ APK."
			}
		]
	},
	{
		id: "android-native",
		titleId: "2. Android Native Dependencies",
		titleEn: "2. Android Native Dependencies",
		summaryId: "Komponen Kotlin/Android untuk meng-host ForegroundService, menjaga koneksi jaringan, rendering Bitmap native, dan melindungi sesi auth lokal.",
		summaryEn: "Kotlin/Android components hosting ForegroundService, network recovery hooks, native Bitmap rendering, and local auth directory isolation.",
		items: [
			{
				name: "androidx.core / BotForegroundService (dataSync)",
				role: "Background Execution Stability",
				notes: "Menjalankan Embedded Node.js host langsung di HP dengan penanganan onTimeout Android 15+ yang aman."
			},
			{
				name: "androidx.webkit:webkit & NetworkSecurityConfig (127.0.0.1)",
				role: "Loopback WebView Integration",
				notes: "Memuat UI dari http://127.0.0.1:<port>/ dengan proteksi x-cuyara-local-token per proses."
			},
			{
				name: "Android Bitmap / Canvas / ImageDecoder",
				role: "Native Graphics & Sticker Rendering",
				notes: "Menggantikan ImageMagick untuk #brat, #bratvideo, #toimg, QR logo composite, & normalisasi gambar PDF."
			}
		]
	},
	{
		id: "nodejs-runtime",
		titleId: "3. On-Device Node.js Runtime Dependencies",
		titleEn: "3. On-Device Node.js Runtime Dependencies",
		summaryId: "Engine Node.js tertanam langsung di APK Android (arm64-v8a) — tanpa VPS, tanpa sewa panel, dan tanpa Termux.",
		summaryEn: "Embedded Node.js runtime packaged inside the ARM64 Android APK — zero VPS, zero panel rental, and zero Termux.",
		items: [{
			name: "Javet (com.caoccao.javet:javet-node-android:6.0.4)",
			role: "Embedded Node.js Engine in APK",
			notes: "Menjalankan server-bundle.cjs (Express + WebSocket + MultiBotManager) secara in-process pada arm64-v8a (16 KB ELF aligned)."
		}, {
			name: "AndroidNativeMediaBridge (__cuyaraAndroidHost)",
			role: "Node ↔ Kotlin Native Media Bridge",
			notes: "Mengekspos FFmpegKit async runner dan Android Bitmap Canvas ke runtime Node.js."
		}]
	},
	{
		id: "baileys-runtime",
		titleId: "4. Baileys & Media Engine Dependencies",
		titleEn: "4. Baileys & Media Engine Dependencies",
		summaryId: "Seluruh protokol WhatsApp Multi-Device dan utilitas media berjalan mandiri di dalam bundle runtime Node.js.",
		summaryEn: "Full WhatsApp Multi-Device protocol and media utilities running self-contained inside the Node.js runtime bundle.",
		items: [
			{
				name: "@whiskeysockets/baileys (7.0.2)",
				role: "WhatsApp Multi-Device Protocol",
				notes: "Mendukung QR Pairing, Pairing Code 8 digit, Multi-Bot, @lid resolution, dan 9 channel @newsletter."
			},
			{
				name: "dev.ffmpegkit-maintained:ffmpeg-kit-full (8.1.9)",
				role: "On-Device FFmpeg & FFprobe (LGPL)",
				notes: "Menangani #s/#sticker WebP (statis/animasi), #toimg fallback, voice note OGG Opus, dan probing media lokal."
			},
			{
				name: "qrcode, pdf-lib, jszip, @xmldom/xmldom, read-excel-file, express, ws, pino",
				role: "Pure-JS Tools & Control Server",
				notes: "QR Maker (#qr), PDF Maker (gambar/DOCX/XLSX), Plugin Sandbox (vm), Business Store, dan QRIS."
			}
		]
	},
	{
		id: "optional",
		titleId: "5. Optional & Legacy VPS Compatibility",
		titleEn: "5. Optional & Legacy VPS Compatibility",
		summaryId: "Kode server tetap mendukung mode deployment VPS Linux multi-user bila sewaktu-waktu dibutuhkan sebagai hub jarak jauh.",
		summaryEn: "The backend remains compatible with Linux VPS multi-user hosting if an optional remote deployment is desired.",
		items: [{
			name: "CUYARA_REQUIRE_AUTH=true (VPS Multi-User Mode)",
			role: "Remote Account Login Gate",
			notes: "Aktif otomatis di server VPS produksi; dinonaktifkan secara aman pada runtime lokal HP Android."
		}, {
			name: "LibreOffice soffice (khusus VPS Linux)",
			role: "Legacy .doc Conversion",
			notes: "Opsional di server Linux untuk konversi .doc biner lawas (.docx & .xlsx sudah didukung penuh di Android)."
		}]
	}
];
var NEXT_ANDROID_STEPS = [
	{
		step: "1. Unduh & Pasang APK CUYARA Core",
		detail: "Instal APK arm64-v8a dari GitHub Actions build. Tidak memerlukan VPS, panel hosting, domain, atau Termux."
	},
	{
		step: "2. Beri Izin Notifikasi & Baterai Bebas Batas",
		detail: "Aktifkan izin notifikasi & pengabaian penghematan baterai agar BotForegroundService tahan layar mati pada MIUI/HyperOS/ColorOS/OneUI."
	},
	{
		step: "3. Pairing WhatsApp Langsung di HP",
		detail: "Buka tab Pairing & Session lalu pindai QR Code atau minta 8-digit Pairing Code langsung dari nomor Anda."
	},
	{
		step: "4. Uji Stiker, Anti-Delete, View Once & Multi-Bot",
		detail: "Pastikan pesan masuk/keluar, #s/#toimg/#brat, QR/PDF tools, dan auto-reconnect jaringan berfungsi stabil di perangkat Anda."
	}
];
// src/components/DependenciesDocsView.tsx
var import_jsx_runtime = require_jsx_runtime();
var BRIDGE_METHODS = [
	{
		method: "startBot(): Promise<void>",
		direction: "UI → Android Runtime",
		summary: "Memulai service Node.js + Baileys di perangkat Android."
	},
	{
		method: "stopBot(): Promise<void>",
		direction: "UI → Android Runtime",
		summary: "Menghentikan bot tanpa menghapus folder sesi auth."
	},
	{
		method: "reconnectBot(): Promise<void>",
		direction: "UI → Android Runtime",
		summary: "Memuat ulang koneksi socket dengan auth tersimpan."
	},
	{
		method: "requestPairingCode(phoneNumber): Promise<string>",
		direction: "UI → Android Runtime",
		summary: "Meminta 8-digit pairing code Baileys untuk nomor target."
	},
	{
		method: "receiveQr(listener)",
		direction: "Android Runtime → UI",
		summary: "Mendorong payload QR Baileys ke UI untuk dirender."
	},
	{
		method: "receiveConnectionStatus(listener)",
		direction: "Android Runtime → UI",
		summary: "Mengalirkan perubahan status & info runtime real-time."
	},
	{
		method: "receiveBotLog(listener)",
		direction: "Android Runtime → UI",
		summary: "Mengalirkan log aktivitas & error (tanpa credential)."
	},
	{
		method: "updateBotConfig(patch) / getBotConfig()",
		direction: "Bidirectional",
		summary: "Sinkronisasi seluruh flag, emoji, blacklist, whitelist, & bahasa."
	},
	{
		method: "getContacts() / syncContacts()",
		direction: "Android Runtime → UI",
		summary: "Membaca daftar kontak WhatsApp yang tersinkron (#listkontak)."
	},
	{
		method: "getBotInfo(): Promise<BotRuntimeInfo>",
		direction: "Android Runtime → UI",
		summary: "Mengambil informasi nomor terhubung, status sesi, & metrik."
	}
];
var CAPABILITY_MATRIX = [
	{
		feature: "Multi-Bot WhatsApp Socket (@whiskeysockets/baileys 7.0.2)",
		nodeBackend: "Tersedia (Sesi & socket terisolasi di data/bots/)",
		androidApk: "Tertanam Lokal (Javet 6.0.4 Node.js ARM64 + Express/WS 127.0.0.1 + filesDir/bot_data)"
	},
	{
		feature: "Stiker WebP, #toimg, #brat, #bratvideo (FFmpeg + Canvas)",
		nodeBackend: "Tersedia (FFmpeg + ImageMagick + ffprobe)",
		androidApk: "Tersedia Lokal (FFmpegKit Full 8.1.9 + Native Android Bitmap Canvas)"
	},
	{
		feature: "Sticker Audio & Media (#sa / #stickeraudio)",
		nodeBackend: "Tersedia (FFmpeg + ffprobe + PNG fallback tanpa butuh ImageMagick wajib)",
		androidApk: "Tersedia Lokal (FFmpegKit Full 8.1.9 + fallback PNG pure-Node)"
	},
	{
		feature: "QR Maker, PDF Maker (#pdf / #topdf) & Business Store + QRIS",
		nodeBackend: "Tersedia penuh (Gambar, DOCX, XLSX, TXT, CSV, MD -> PDF + QRIS Lokal EMVCo)",
		androidApk: "Tersedia Lokal penuh (jszip + @xmldom/xmldom + read-excel-file + pdf-lib + qrcode langsung di runtime APK)"
	},
	{
		feature: "Plugins Store & Open Sandbox Host (plugins/)",
		nodeBackend: "Tersedia (vm.Script + ESM/CJS legacy adapter)",
		androidApk: "Tersedia Lokal (validasi vm.Script in-process + ekstraksi aset plugins/)"
	},
	{
		feature: "Android Foreground Service, Network Reconnect & Wakelock Guard",
		nodeBackend: "Tidak berlaku di desktop/server Linux",
		androidApk: "Tersedia Native Kotlin (BotForegroundService + ConnectivityManager + SystemReliabilityBridge)"
	}
];
var DependenciesDocsView = ({ config, isMock = false }) => {
	const lang = config.language;
	const [userGuideMd, setUserGuideMd] = import_react.useState("");
	const [guideError, setGuideError] = import_react.useState(null);
	import_react.useEffect(() => {
		if (isMock) return;
		let active = true;
		controlApiClient.getUserGuideDoc().then((res) => {
			if (active) setUserGuideMd(res.content);
		}).catch((err) => {
			if (active) setGuideError(err instanceof Error ? err.message : "Gagal memuat USER_GUIDE.md.");
		});
		return () => {
			active = false;
		};
	}, [isMock]);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Cpu, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Audit Kemampuan Jujur: APK Android Mandiri vs Backend Server" : "Honest Capability Matrix: Standalone Android APK vs Server Backend"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: "APK Android CUYARA Core menanamkan runtime Node.js ARM64 (Javet 6.0.4) + Express/WebSocket loopback (`127.0.0.1`) + Baileys 7.0.2 + FFmpegKit Full 8.1.9 + Android Bitmap Canvas agar setiap HP menjadi host bot mandiri tanpa VPS."
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
					children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
						className: "w-full text-left text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", {
							className: "border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-2.5 font-semibold",
									children: "Modul / Kemampuan"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-2.5 font-semibold text-[var(--md-primary)]",
									children: "Backend Node.js 22 (Desktop/VPS)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-2.5 font-semibold text-[var(--md-primary)]",
									children: "APK Android Native (Javet 6.0.4 + FFmpegKit)"
								})
							] })
						}), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
							children: CAPABILITY_MATRIX.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("td", {
									className: "px-4 py-2.5 font-medium text-[var(--md-on-surface)]",
									children: row.feature
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("td", {
									className: "px-4 py-2.5 text-[var(--md-primary)]",
									children: row.nodeBackend
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("td", {
									className: "px-4 py-2.5 text-[var(--md-on-surface-variant)]",
									children: row.androidApk
								})
							] }, row.feature))
						})]
					})
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
							children: "Panduan Pengguna Lengkap (docs/USER_GUIDE.md)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: "Panduan penggunaan APK Android mandiri, Multi-Bot, Priority Contacts, Auto Story, Stiker, Store, QRIS, AI, dan Plugins Store."
						})] })]
					})
				}), isMock ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-xs text-[var(--md-on-surface-variant)]",
					children: [
						"Mode Mock aktif. Jalankan runtime lokal atau buka file ",
						/* @__PURE__ */ import_jsx_runtime.jsx("code", {
							className: "font-mono text-[var(--md-primary)]",
							children: "docs/USER_GUIDE.md"
						}),
						" di repository untuk membaca panduan penuh."
					]
				}) : guideError ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-[#9F1239] dark:text-[#FB7185]",
					children: guideError
				}) : userGuideMd ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-[540px] overflow-y-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-5",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(MarkdownRenderer, { markdown: userGuideMd })
				}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-[var(--md-on-surface-variant)]",
					children: "Memuat docs/USER_GUIDE.md..."
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#FBBF24]/45 bg-[var(--md-surface-container)] p-6 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
							className: "h-5 w-5 text-[#92400E] dark:text-[#FBBF24]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
							children: lang === "id" ? "Aturan Kompatibilitas ARM64 & Bundling CJS" : "ARM64 & CJS Bundle Compatibility Rules"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
						href: AUTOREADSTORY_SOURCE_REPO,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "itsmecuya/CUYARA-Core" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
					children: lang === "id" ? "Seluruh backend Express, WebSocket, MultiBotManager, dan Baileys 7.0.2 dibundel menjadi single-file CJS (server-bundle.cjs) via esbuild agar dapat dieksekusi langsung oleh Javet Node.js ARM64 di dalam proses Android tanpa node_modules/ eksternal maupun Vite." : "The entire Express, WebSocket, MultiBotManager, and Baileys 7.0.2 backend is bundled into a single-file CJS (server-bundle.cjs) via esbuild so Javet Node.js ARM64 can execute it on-device inside Android without external node_modules/ or Vite."
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Cable, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Kontrak Interface Komunikasi UI ↔ Android Runtime" : "UI ↔ Android Runtime Bridge Interface Contract"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: lang === "id" ? "Terdefinisi di src/core/autoReadStoryTypes.ts dan terhubung ke window.AndroidBotBridge saat dijalankan di Android WebView." : "Defined in src/core/autoReadStoryTypes.ts and bound to window.AndroidBotBridge inside Android WebView."
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
					children: BRIDGE_METHODS.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-mono text-xs font-semibold text-[var(--md-primary)]",
							children: row.method
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: row.summary
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "shrink-0 font-mono text-[11px] text-[var(--md-primary)]",
							children: row.direction
						})]
					}, row.method))
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Package, {
						className: "h-4 w-4 text-[var(--md-primary)]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Dokumentasi Pemisahan 5 Kategori Dependency" : "Separated 5-Category Dependency Documentation"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "grid grid-cols-1 gap-4 lg:grid-cols-2",
					children: DEPENDENCY_GROUPS.map((group) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
							children: lang === "id" ? group.titleId : group.titleEn
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? group.summaryId : group.summaryEn
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
							children: group.items.map((dep) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "px-3.5 py-2.5 text-xs space-y-0.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono font-semibold text-[var(--md-on-surface)]",
										children: dep.name
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[11px] text-[var(--md-primary)]",
										children: dep.role
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
									children: dep.notes
								})]
							}, dep.name))
						})]
					}, group.id))
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Cpu, {
							className: "h-4 w-4 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-semibold text-[var(--md-on-surface)]",
							children: lang === "id" ? "Tahap Selanjutnya: Android Native & On-Device Node.js Runtime" : "Next Phase: Android Native & On-Device Node.js Runtime"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid grid-cols-1 gap-3 md:grid-cols-2",
						children: NEXT_ANDROID_STEPS.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
									className: "h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.step })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
								children: item.detail
							})]
						}, item.step))
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2 rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-primary-container)]/5 p-3 text-xs text-[var(--md-on-surface-variant)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
							className: "mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Tanpa VPS, tanpa Firebase/database cloud untuk sesi WhatsApp, tanpa menyimpan auth di localStorage browser, dan merujuk penuh repository itsmecuya/CUYARA-Core." : "No VPS, no Firebase/cloud database for WhatsApp sessions, no browser localStorage session persistence, and referencing the itsmecuya/CUYARA-Core repository." })]
					})
				]
			})
		]
	});
};
export { DependenciesDocsView };
