# CUYARA CORE — V1.2.0 MIGRATION READINESS MANIFEST (PRIMARY SOURCE OF TRUTH)

> **Status Dokumen:** **Dokumen Utama & Sumber Kebenaran Resmi Prosedur Migrasi `v1.2.0`**  
> Dokumen ini mengonsolidasikan seluruh inventaris migrasi dari [`CUYARA_CORE_MIGRATION_MANIFEST.md`](CUYARA_CORE_MIGRATION_MANIFEST.md) (yang kini dipertahankan sebagai arsip/referensi historis) bersama hasil *Final Security & Migration Pre-Commit Review*.  
> **Catatan Eksekusi:** Belum ada migrasi, push, merge, tag, GitHub Release, maupun build APK/AAB yang dijalankan dari kontainer ini.

**Product:** CUYARA Core (`com.cuyara.core`, Debug `com.cuyara.core.debug`)  
**Developer & Original Creator:** SURYA ALFARIZKY (`@ITSME.CUYA`)  
**License Policy:** CUYARA Core Proprietary License (`CCPL v1.0`) — **Bukan Open-Source**  
**Current Baseline Version:** `v1.0.0` (`versionCode = 1`) — *dipertahankan tetap di `1.0.0` / `versionCode = 1` hingga ada instruksi rilis resmi pemilik*  
**Target Next Public Release:** `v1.2.0` (`versionCode = 2`)  

---

## 1. Identitas Resmi, Repository Sumber & Target Distribusi

| Aset Resmi | URL / Identitas | Branch & Peran |
| :--- | :--- | :--- |
| **Source Repository (Source of Truth)** | `https://github.com/itsmecuya/SC-CUYARA-Core` | Branch **`main`** — Menyimpan kode sumber penuh (React/TypeScript/Tailwind frontend, Express/Node.js backend, host Kotlin/Gradle Android, test suite, audit keamanan, dokumen internal, serta workflow CI/CD). **Tetap dipertahankan dan tidak dihapus.** |
| **Public Distribution Repository (Target)** | `https://github.com/itsmecuya/CUYARA-Core` | Branch **`main`** — Menyimpan README Obsidian Emerald, CHANGELOG publik, 5 dokumen tata kelola (`CCPL v1.0`), `cuyara-welcome.json`, `developer-hub/product.json`, aset visual (`assets/**`), workflow hub, dan lampiran GitHub Releases (`.apk` + `.apk.sha256`). |
| **Official Developer Hub** | `https://itsmecuya.vercel.app/` | Situs hub resmi `@ITSME.CUYA`. Konsistensi metadata dikendalikan melalui `docs/distribution/developer-hub/product.json` → `developer-hub/product.json` pada `CUYARA-Core`. |
| **Android Package Identity** | `com.cuyara.core` (`com.cuyara.core.debug`) | Terisolasi penuh dari `com.cuyara.lite` (`itsmecuya/CUYARA`). Tidak ada keystore, sesi WhatsApp (`auth_info_baileys`), atau penyimpanan pengguna yang dibagi. |

- **Catatan Lingkungan Kontainer (`.git` Tidak Tersedia):** Direktori `.git/` tidak disertakan di kontainer AI Studio ini, sehingga verifikasi Git langsung (`git status`, `git diff`, `git log` terhadap `origin`) wajib dijalankan oleh pemilik di workstation sebelum push/sinkronisasi.

---

## 2. Pemetaan Lengkap Klasifikasi Berkas & Direktori (`itsmecuya/SC-CUYARA-Core` → `itsmecuya/CUYARA-Core`)

> Kebijakan distribusi publik `itsmecuya/CUYARA-Core` hanya menampung dokumen pengguna, tata kelola (`CCPL v1.0`), manifes rilis/Developer Hub, aset visual Obsidian Emerald, serta artefak resmi GitHub Releases — **bukan** catatan internal, rahasia lokal, atau direktori audit pengembang.

### A. Tata Kelola, Manifes & Aset Distribusi (Wajib Migrasi / Sync Terkontrol)

| Path di Source (`SC-CUYARA-Core`) | Klasifikasi | Target di Distribusi (`CUYARA-Core`) | Catatan Penting |
| :--- | :--- | :--- | :--- |
| `/LICENSE` | **Wajib Migrasi** | `/LICENSE` | CUYARA Core Proprietary License (`CCPL v1.0`) — menyebut `SURYA ALFARIZKY (@ITSME.CUYA)`, bukan open-source OSI. |
| `/NOTICE` | **Wajib Migrasi** | `/NOTICE` | Atribusi komponen pihak ketiga terverifikasi (`package.json`/`bun.lock` 27 runtime + 9 devDeps, 7 Gradle deps termasuk `ffmpeg-kit-full:8.1.9` LGPL-3.0, font DejaVu & Liberation, layanan opsional). |
| `/SECURITY.md` | **Wajib Migrasi** | `/SECURITY.md` | Kebijakan keamanan, cert SHA-256 resmi, pengungkapan transparan (`PERMANENT_DEVELOPER_WHATSAPP` `628172300004` & izin lokasi opt-in), kontak pelaporan privat. |
| `/CONTRIBUTING.md` | **Wajib Migrasi** | `/CONTRIBUTING.md` | Aturan kontribusi terbatas dengan klausa proprietary IP assignment & atribusi `SURYA ALFARIZKY (@ITSME.CUYA)`. |
| `/CODE_OF_CONDUCT.md` | **Wajib Migrasi** | `/CODE_OF_CONDUCT.md` | Standar etika komunitas, kepatuhan lisensi `CCPL v1.0`, dan rujukan `SECURITY.md`. |
| `docs/distribution/README.md` | **Staged → Target README** | `/README.md` | Desain **Obsidian Emerald** target + tambahan baris galeri `background-optimization.png`. *Pertahankan layout, banner, badge, dan struktur visual target.* |
| `docs/distribution/CHANGELOG.md` | **Wajib Migrasi** | `/CHANGELOG.md` | Changelog rilis publik khusus pengguna (`## [v1.0.0]` dipertahankan utuh; saat rilis `v1.2.0` disetujui, bagian `## [v1.2.0]` ditambahkan di atas `## [v1.0.0]`). |
| `docs/distribution/cuyara-welcome.json` | **Wajib Migrasi** | `/cuyara-welcome.json` | Konfigurasi welcome banner & pemeriksaan versi dalam aplikasi (selaras dengan `/cuyara-welcome.json` di source). |
| `docs/distribution/developer-hub/product.json` | **Wajib Migrasi** | `/developer-hub/product.json` | Manifes Developer Hub (`itsmecuya.vercel.app`), mencakup `background-optimization.png`. |
| `docs/distribution/assets/brand/**` | **Wajib Migrasi** | `/assets/brand/**` | `cuyara-core-logo.svg`. |
| `docs/distribution/assets/banners/**` | **Wajib Migrasi** | `/assets/banners/**` | `cuyara-core-hero.svg`, `cuyara-core-architecture.svg`, `cuyara-core-quickstart.svg`. |
| `docs/distribution/assets/features/**` | **Wajib Migrasi** | `/assets/features/**` | `feature-showcase-whatsapp.svg`, `feature-showcase-business.svg`, `feature-showcase-printer.svg`. |
| `docs/distribution/assets/icons/**` | **Wajib Migrasi** | `/assets/icons/**` | 5 ikon SVG (`whatsapp`, `automation`, `business`, `printer`, `security`). |
| `docs/distribution/assets/screenshots/*.png` | **Wajib Migrasi** | `/assets/screenshots/*.png` | Seluruh **11** PNG screenshot (`10` existing dipertahankan presis + `background-optimization.png`). |
| `docs/distribution/assets/welcome-banner.jpg` | **Wajib Migrasi** | `/assets/welcome-banner.jpg` | Banner dialog sambutan resmi. |

### B. Kode Sumber, Konfigurasi Root & Dokumentasi Internal (Tetap di `SC-CUYARA-Core`)

| Path di Source (`SC-CUYARA-Core`) | Klasifikasi | Perlakuan terhadap `CUYARA-Core` | Catatan |
| :--- | :--- | :--- | :--- |
| `/README.md`, `/CHANGELOG.md` | **Source Internal** | **TIDAK menimpa** `CUYARA-Core/README.md` atau `CUYARA-Core/CHANGELOG.md` | Dokumen teknis & changelog internal developer untuk `SC-CUYARA-Core`. |
| `/.env.example`, `/metadata.json`, `/cuyara-welcome.json` | **Source Konfigurasi** | Hanya `cuyara-welcome.json` (staged via `docs/distribution/`) yang disinkronkan | `.env.example` bebas secret (`APP_URL`, `GEMINI_API_KEY`, `PORT` kosong). |
| `/package.json`, `/bun.lock`, `/tsconfig.json`, `/vite.config.ts`, `/server.ts`, `/src/**`, `/server/**`, `/plugins/**`, `/scripts/**`, `/android/**`, `/.github/workflows/ci-build.yml` | **Source of Truth** | Tetap di `SC-CUYARA-Core` | Seluruh kode sumber aplikasi, test suite, bundler, dan workflow CI/CD. |
| `docs/USER_GUIDE.md`, `docs/PLUGIN_DEVELOPER_GUIDE.md`, `docs/ANDROID-RELEASE-SIGNING.md`, `docs/ASSET_IMAGE_CONFIG.md`, `docs/remote-relay/README.md` | **Panduan Teknis** | Tetap di `docs/` pada `SC-CUYARA-Core` | Referensi teknis & panduan developer/admin. |
| `docs/development/*.md` (`PROJECT_STATUS`, `PROJECT_CHECKPOINT`, `IMPLEMENTATION_STATUS`, `TEST_REPORT`, `KNOWN_ISSUES`, `NEXT_TASKS`, `DEVICE_TEST_PLAN`) | **Internal Only** | **TIDAK dimigrasikan** ke `CUYARA-Core` | Catatan status pengembangan & rencana pengujian perangkat. |
| `docs/audits/*.md` (`CORE_FULL_APPLICATION_AUDIT_REPORT`, `CORE_COMPREHENSIVE_SECURITY_AUDIT_REPORT`, `CORE_ANDROID_INTEGRATION_RELEASE_BLOCKERS_REPORT`, `CORE_ANDROID_VALIDATION_REPORT`, `NATIVE_QUICK_REPLY_SECURITY_SUMMARY`) | **Internal Only (Dipertahankan)** | **TIDAK dimigrasikan** ke `CUYARA-Core` | Riwayat audit keamanan & blokir rilis dipertahankan utuh di `SC-CUYARA-Core`. |
| `docs/migration/*.md` (`CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`, `CUYARA_CORE_MIGRATION_MANIFEST.md`) | **Internal Only** | **TIDAK dimigrasikan** ke `CUYARA-Core` | Dokumen prosedur migrasi & referensi historis internal. |
| `docs/archive/GITHUB_SYNC_GUIDE_LITE_LEGACY.md` | **Arsip Read-Only** | **TIDAK dimigrasikan** ke `CUYARA-Core` | Arsip historis era Lite; tidak berlaku untuk CUYARA Core. |

---

## 3. Pemisahan Ketat: Berkas Runtime Esensial vs Artefak Turunan Build vs Data Terlarang

Pemisahan ini memastikan **tidak ada file runtime penting yang salah diklasifikasikan sebagai cache/sampah**, sementara artefak hasil build tidak pernah disalin mentah antar rilis lama.

| Kategori | Path / Pola Aktual | Aturan Penanganan |
| :--- | :--- | :--- |
| **1. Berkas & Aset Runtime Esensial (Wajib Dipertahankan di Source & Dibundel saat `bundle:android-assets`)** | • `server/assets/fonts/*` (`DejaVuSans*`, `DejaVuSerif*`, `Liberation*`, `*_LICENSE.txt`)<br>• `server/assets/menu/*.jpg` (`account`, `banner`, `donation`, `downloader`, `media`, `qris`, `remote`, `story`, `system`)<br>• `plugins/_template-plugin/**`, `plugins/example-greeter/**`, `plugins/store-price-calc/**` (`manifest.json`, `config.json`, `index.js`, `README.md`)<br>• `/cuyara-welcome.json` & `docs/*.md` (`USER_GUIDE.md`, `PLUGIN_DEVELOPER_GUIDE.md`, `ANDROID-RELEASE-SIGNING.md`, `ASSET_IMAGE_CONFIG.md`)<br>• Aset non-derived di `android/app/src/main/assets/bot-runtime/` (`README.md`, `cuyara-welcome.json`, `build-stamp.json`, `docs/*.md`, `plugins/**`, `server/assets/**`) | **BUKAN cache sementara.** Selalu dipertahankan di source repository `SC-CUYARA-Core` dan disalin/diverifikasi otomatis oleh `scripts/bundle-project-zip.mjs` ke runtime Android. |
| **2. Artefak Turunan Build (`Derived Build Artifacts` — Wajib Dibangun Ulang Bersih)** | • `dist/**`<br>• `android/app/src/main/assets/bot-runtime/server-bundle.cjs`<br>• `android/app/src/main/assets/web/**` *(saat ini masih menyimpan hasil build Web UI sebelum perbaikan prapengiriman terbaru)*<br>• `android/app/src/main/assets/project.zip`<br>• `android/app/build/**`, `.gradle/**`, `node_modules/**` | Jangan disalin mentah dari rilis lama atau diperlakukan sebagai source of truth. Wajib dibangun bersih dari source via `npm run build && npm run bundle:android-assets` di CI/workstation sebelum kompilasi APK. |
| **3. Data Runtime Lokal, Rahasia & Keystore (`NEVER COMMIT / NEVER SYNC`)** | • `data/`, `data/core/`, `data/**/.cuyara_master.key`, `.cuyara_session.key`, `.cuyara_plugin_trust.key`<br>• `auth_info_baileys/`, `creds.json*`, `users.json*`, `owner-lock.enc`<br>• `.env` (semua varian selain `.env.example`)<br>• `*.jks`, `*.keystore`, `*.p12`, `*.pfx`, `*.pem`, `*.key`, `keystore.properties`, `signing.properties`, `local.properties` | **DILARANG KERAS** masuk ke Git maupun distribusi publik. Dijaga oleh `.gitignore` dan filter fail-closed `verifyBundledAssetsSecurity()` di `scripts/bundle-project-zip.mjs`. Menghapus `data/` uji tidak merusak startup: `SecretCrypto`, `ConfigManager`, `UserAuthManager`, `LocalOwnerSecurityManager`, dan `MultiBotManager` menginisialisasi ulang state bersih saat boot. |

---

## 4. Aset Target (`itsmecuya/CUYARA-Core`) yang Tidak Boleh Ditimpa atau Dihapus

1. **`.github/workflows/notify-developer-hub.yml` & Secret Target** pada `itsmecuya/CUYARA-Core` — wajib dipertahankan utuh; jangan pernah memakai `--delete` atau force-push yang menimpa workflow target.
2. **Desain Visual `README.md` Obsidian Emerald** di `itsmecuya/CUYARA-Core` — pertahankan layout header hero, badge `for-the-badge`, navigasi, peringatan `CCPL v1.0`, diagram arsitektur, showcase modul SVG, galeri screenshot, tabel fitur, dan tautan dukungan resmi; **jangan** ditimpa dengan `README.md` teknis root dari `SC-CUYARA-Core`.
3. **Riwayat `CHANGELOG.md` (`v1.0.0`) & GitHub Releases / Git Tags Existing** pada `itsmecuya/CUYARA-Core` — pertahankan seluruh tag/release lama (`.github/workflows/ci-build.yml` sudah menolak penimpaan tag/release existing) dan pertahankan riwayat `## [v1.0.0]` saat menambah bagian `## [v1.2.0]`.
4. **Seluruh Aset Visual Existing (`12` SVG + `welcome-banner.jpg` + `11` PNG Screenshot):**
   - **SVG & Banner (`12 SVG + 1 JPG`):** `assets/brand/cuyara-core-logo.svg`, `assets/banners/{cuyara-core-hero,cuyara-core-architecture,cuyara-core-quickstart}.svg`, `assets/features/feature-showcase-{whatsapp,business,printer}.svg`, `assets/icons/icon-{whatsapp,automation,business,printer,security}.svg`, `assets/welcome-banner.jpg`.
   - **Screenshot PNG (`11 PNG` di `docs/distribution/assets/screenshots/`):** `dashboard-overview.png` (`1440×900`), `mobile-dashboard.png` (`390×844`), `pairing-session.png`, `bot-features.png`, `automation-studio.png`, `business-center.png`, `business-pos.png`, `business-inventory.png`, `business-printer.png`, `system-settings.png`, dan `background-optimization.png` (`1440×900`, baru). Pertahankan persis 10 nama berkas lama agar tautan RAW `itsmecuya.vercel.app/` dan aplikasi Android tetap `HTTP 200`.

---

## 5. Tata Kelola Lisensi, Kebijakan Privasi Pemilik & Status Keamanan

### A. Konsistensi 5 Dokumen Tata Kelola (`CCPL v1.0`)
Seluruh 5 dokumen tata kelola (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`) berada di root `SC-CUYARA-Core`, konsisten 100% sebagai perangkat lunak **proprietary (`CCPL v1.0`)** dengan atribusi **`Created and Founded by SURYA ALFARIZKY (@ITSME.CUYA)`**, tanpa klaim open-source OSI, dan tanpa klaim kepemilikan atas dependensi pihak ketiga.

**Status Sinkronisasi Otomatis pada `.github/workflows/ci-build.yml`:**  
Job `publish-public-release` (baris `606–619`) kini telah menyertakan panggilan `sync_file` untuk `README.md`, `CHANGELOG.md`, `cuyara-welcome.json`, `developer-hub/product.json`, ke-5 dokumen tata kelola root (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`), serta `docs/distribution/assets/**` agar tersinkron ke root `itsmecuya/CUYARA-Core` (`main`) ketika workflow rilis stabil resmi dijalankan nanti. *(Catatan: workflow belum dijalankan saat ini; sinkronisasi baru terjadi saat tag rilis resmi disetujui dan dipicu di GitHub Actions.)*

### B. Kebijakan Privasi Pemilik (`628172300004`) & Perbaikan Prapengiriman Terverifikasi
- **Implementasi yang Dipertahankan Sesuai Keputusan Pemilik (Jangan Diubah):**
  - Jalur eskalasi hak istimewa `HARDCODED_OWNER_DIGITS` tetap dihapus penuh (`NON_OWNER` terverifikasi di `server/p0SecurityPrivacy.test.ts` dan `server/phase5.test.ts`).
  - Notifikasi metadata teknis minimum terdeduplikasi (`recoveryEventKey`) saat aktivasi/pemulihan WhatsApp ke `PERMANENT_DEVELOPER_WHATSAPP = '628172300004'` (`server/messageFormatter.ts`, `server/connectionNotifier.ts`, `server/configManager.ts`, `server/multiBotManager.ts`) serta izin lokasi Android **opt-in manual** (`ACCESS_COARSE_LOCATION`/`ACCESS_FINE_LOCATION`, tanpa `ACCESS_BACKGROUND_LOCATION`, tanpa pembaca GPS) tetap dipertahankan dan diungkapkan secara jujur pada `SECURITY.md`, `docs/USER_GUIDE.md`, dan `docs/distribution/README.md`.
- **Perbaikan Privasi Tambahan yang Sudah Diselesaikan di Source (`SC-CUYARA-Core`):**
  1. `server/stickerPlugin.ts` & `server/phase3.test.ts`: menghapus digit `08172300004` dari EXIF bawaan stiker publik (`CUYARA_STICKER_EXIF_DEFAULTS.packName` menjadi `'CUYARA Core * SURYA ALFARIZKY @ITSME.CUYA'`).
  2. `src/components/AboutView.tsx`: mengganti tautan DM WhatsApp pribadi (`CUYARA_WHATSAPP_URL`) menjadi `CUYARA_DEVELOPER_HUB_URL` (`https://itsmecuya.vercel.app/`).
  3. `src/components/CoreSettingsPanel.tsx`: menghapus input editabel & toggle palsu `reconnectNotifyDeveloperNumber` yang bertentangan dengan kebijakan backend, dan menggantinya dengan kontrol nyata `additionalOwnerNumbers` serta ringkasan transparansi sesuai `SECURITY.md`.

### C. Catatan Kolom `license` pada `developer-hub/product.json`
`docs/distribution/developer-hub/product.json` baris `15` tetap mempertahankan `"license": null` agar kompatibel dengan schema backend existing `itsmecuya.vercel.app`. Apabila backend Developer Hub diperbarui untuk menampilkan label lisensi terstruktur, nilainya dapat dikoordinasikan bersama menjadi `"CUYARA-Core-Proprietary-1.0"`.

---

## 6. Workflow CI/CD, GitHub Secrets & Audit Signing Android

| Komponen | Konfigurasi / Kebijakan Terverifikasi |
| :--- | :--- |
| **Workflow Source (`SC-CUYARA-Core`)** | `.github/workflows/ci-build.yml`: build Vite + `bundle:android-assets`, `src/core` + `server` test suite, kompilasi Debug APK & signed Release APK (`arm64-v8a`), verifikasi 16 KB `.so` & `apksigner` SHA-256, serta `publish-public-release` ke `itsmecuya/CUYARA-Core`. |
| **Workflow Target (`CUYARA-Core`)** | `.github/workflows/notify-developer-hub.yml`: memberi tahu `itsmecuya.vercel.app` saat manifest/aset/rilis diperbarui (**wajib dipertahankan utuh**). |
| **Secrets `SC-CUYARA-Core` *(Nama Saja — Tanpa Nilai)*** | `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS` (`cuyara-core`), `CUYARA_CORE_KEY_PASSWORD`, `CUYARA_CORE_RELEASE_TOKEN`; opsional Debug (`CUYARA_CORE_DEBUG_*`); Variables opsional (`CUYARA_CORE_EXPECTED_CERT_SHA256`, `CUYARA_BACKEND_URL`). |
| **Secrets `CUYARA-Core`** | Pertahankan seluruh secret/token existing milik `.github/workflows/notify-developer-hub.yml`. |
| **`android/app/build.gradle.kts` & Host Security** | `applicationId = "com.cuyara.core"` (Debug `.debug`), `minSdk = 26`, `targetSdk = 36`, `compileSdk = 36`, `abiFilters = ["arm64-v8a"]`, `useLegacyPackaging = false`, fail-closed `GradleException` bila kredensial signing release kurang, `enableV1Signing = false`, `enableV2Signing = true`, `enableV3Signing = true`, `allowBackup="false"`, `fullBackupContent="false"`, `usesCleartextTraffic="false"`. |
| **SHA-256 Sertifikat Release Resmi** | `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE` (terpasang di `ci-build.yml`, `AppUpdateManager.kt`, `product.json`, `SECURITY.md`). |
| **Status R8 (`F-11`) & ProGuard** | `isMinifyEnabled = false` pada `release`; aturan `android/app/proguard-rules.pro` sudah spesifik `com.cuyara.core` (keep bridge JS, komponen manifest, Javet, FFmpegKit), namun aktivasi `isMinifyEnabled = true` masih menunggu build Gradle + uji fisik perangkat. |

---

## 7. Daftar 6 Tes Backend yang Masih Tertunda & Gerbang Verifikasi Eksternal

### A. Status Uji Otomatis di Kontainer Saat Ini (Jujur — Tidak Diklaim 100% Lulus)
- **`npm run lint` (`tsc --noEmit`):** **PASS** (`0` error).
- **`compile_applet` (Vite build):** **PASS**.
- **`npx tsx --test --test-concurrency=1 src/core/*.test.ts`:** **PASS (`46/46`)**.
- **`npx tsx --test --test-concurrency=1 server/*.test.ts`:** **`389/395 PASS` — `6 FAIL` (TERTUNDA)**. Seluruh **6 kegagalan** terjadi semata-mata karena `android/app/src/main/assets/bot-runtime/server-bundle.cjs` (dan `project.zip`) belum dibangun ulang di snapshot unbundled:

| # | Berkas Test & Baris | Nama Subtest Tertunda | Penyebab Teknis |
| :--- | :--- | :--- | :--- |
| 1 | `server/embeddedRuntime.test.ts:168` | `standalone server-bundle.cjs runs in isolated dir without node_modules on 127.0.0.1 with local RPC token & static dist` | `server-bundle.cjs` belum tersedia |
| 2 | `server/embeddedRuntime.test.ts:368` | `server-bundle.cjs boots via CJS require() with __cuyaraAndroidHost callback, serves QR/pairing endpoints, and avoids global Long hoisting in vm.runInThisContext` | `server-bundle.cjs` belum tersedia |
| 3 | `server/embeddedRuntime.test.ts:634` | `code generation diagnostic verifies eval() and new Function() on host runtime, reproduces line 20 error when disallowed, and blocks plugin eval/Function` | `server-bundle.cjs` belum tersedia |
| 4 | `server/fix007RuntimeAndSigning.test.ts:232` | `FIX-007 Part A: Source files and compiled server-bundle.cjs contain zero unguarded \p{} / \P{} regex literals` | `server-bundle.cjs` belum tersedia |
| 5 | `server/fix007RuntimeAndSigning.test.ts:286` | `FIX-007 Part A: Compiled server-bundle.cjs boots cleanly under simulated non-ICU engine (Intl disabled + \p{} throws) and /api/health returns 200 READY` | `server-bundle.cjs` belum tersedia |
| 6 | `server/fix007RuntimeAndSigning.test.ts:670` | `CUYARA-CI-SECURITY-BUNDLE-FIX-01: CI workflow restores bundled artifact into android/app/src/main/assets and enforces pre/post-upload & APK no-keystore gates` | `verifyBundledAssetsSecurity()` mewajibkan `bot-runtime/server-bundle.cjs` |

### B. Gerbang Verifikasi Eksternal yang Masih Wajib Dijalankan (Tidak Dapat Dijalankan di Kontainer)
1. **Asset Bundling & Full Suite CI:** Jalankan `bun install --frozen-lockfile && npm run lint && npm run build && npm run bundle:android-assets`, lalu verifikasi `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` mencapai **100% PASS** termasuk 6 tes di atas serta memperbarui `android/app/src/main/assets/web/**`.
2. **Kompilasi Gradle & Kotlin:** Eksekusi `./gradlew assembleDebug assembleRelease` di lingkungan Android SDK / GitHub Actions dengan seluruh secrets `CUYARA_CORE_*` aktif.
3. **Verifikasi Signing APK (`apksigner verify`):** Pastikan Release APK tertanda tangan v2/v3 dengan SHA-256 resmi `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE` dan lolos pengecekan bebas file keystore/rahasia.
4. **Verifikasi Native Libraries 16 KB:** Periksa seluruh pustaka `.so` (`arm64-v8a`, Javet `6.0.4`, FFmpegKit `8.1.9`) pada APK hasil build memenuhi penyelarasan halaman memori **16 KB**.
5. **Evaluasi R8 Minification (`isMinifyEnabled = true`):** Uji build Release dengan R8 aktif pada perangkat nyata untuk memastikan aturan `proguard-rules.pro` (termasuk bridge `@JavascriptInterface` seperti `AndroidBotBridgeHost`, `SystemReliabilityBridge`, `AndroidNativeMediaBridge`, serta `javet` dan `ffmpegkit`) berjalan stabil tanpa crash refleksi.
6. **Pengujian Fisik Perangkat (`docs/development/DEVICE_TEST_PLAN.md`):** Verifikasi instalasi bersih berdampingan dengan `com.cuyara.lite`, `BackgroundSetupModal` (**OPTIMASI LATAR BELAKANG** OEM/baterai), pairing QR/kode 8-digit WhatsApp nyata, printer thermal Bluetooth SPP & LAN TCP `9100`, QR/PDF upload, serta Remote Relay di jaringan seluler.

---

## 8. Daftar Lokasi yang Harus Diperbarui Saat Pemilik Menyetujui Bump Rilis `v1.2.0` (`versionCode = 2`)

> **Pengingat Ketat:** Saat ini seluruh berkas sengaja **tetap berada di `1.0.0` (`versionCode = 1`)**. Jangan ubah angka di bawah sebelum ada instruksi resmi pemilik untuk mempublikasikan `v1.2.0`:

| Berkas | Nilai Baseline Saat Ini (`1.0.0` / `1`) | Nilai Target Saat Rilis `v1.2.0` | Catatan |
| :--- | :--- | :--- | :--- |
| `package.json` | `"version": "1.0.0"` (baris `4`) | `"version": "1.2.0"` | Metadata paket root. |
| `android/app/build.gradle.kts` | `versionCode = 1`, `versionName = "1.0.0"` (baris `175–176`) | `versionCode = 2`, `versionName = "1.2.0"` | Sumber utama Android build. |
| `src/core/releaseNotifier.ts` | `APP_CURRENT_VERSION = '1.0.0'`, `APP_CURRENT_VERSION_CODE = 1` (baris `7–8`) & fallback `version: '1.0.0'` | `'1.2.0'` & `2` | Diuji ketat terhadap `build.gradle.kts` oleh `releaseNotifier.test.ts` dan `scripts/bundle-project-zip.mjs`. |
| `server/pluginTrust.ts` | `CUYARA_CORE_VERSION = '1.0.0'` (baris `7`) | `'1.2.0'` | Versi host runtime plugin & `/api/health`. |
| `server/messageFormatter.ts` | `CUYARA_BUILD_VERSION = '1.0.0'` (baris `4`) | `'1.2.0'` | Versi build pada pesan WhatsApp `CUYARA CORE ASSISTANT`. |
| `cuyara-welcome.json` & `docs/distribution/cuyara-welcome.json` | `"version": "1.0.0"`, `"latestAppVersion": "1.0.0"`, `"latestAppVersionCode": 1` | `"1.2.0"`, `"1.2.0"`, `2` | Wajib seragam; ikut tersalin ke `assets/bot-runtime/` saat `bundle:android-assets`. |
| `docs/distribution/developer-hub/product.json` | `"version": "1.0.0"`, `"versionCode": 1` (baris `35–36`) | `"1.2.0"`, `2` | **JANGAN ubah** `"schemaVersion": "1.0.0"` (baris `2`). |
| `CHANGELOG.md` & `docs/distribution/CHANGELOG.md` | Bagian teratas `## [v1.0.0]` | Tambah `## [v1.2.0]` di atas `## [v1.0.0]` | `ci-build.yml` mengekstrak release notes otomatis dari heading `## [v1.2.0]`. Tetap pertahankan bagian `v1.0.0`. |
| `docs/distribution/README.md` | Ringkasan Changelog `v1.0.0` (baris `496`) | Tambah ringkasan `v1.2.0` + referensi `CUYARA.Core.v1.2.0.2.apk` jika relevan | Tetap pertahankan desain Obsidian Emerald. |
| `server/fix007RuntimeAndSigning.test.ts` | Baris `427–428` & `533–544` mengunci literal `"1.0.0"` & `1` | Perbarui ke `1.2.0`/`2` atau baca dinamis dari `build.gradle.kts` | Wajib selaras agar CI tests lulus saat bump versi. |
| `android/app/src/main/assets/bot-runtime/build-stamp.json` & `README.md` | `"appVersionName": "1.0.0"`, `"appVersionCode": 1` | Tergenerasi ulang oleh `npm run bundle:android-assets` | **JANGAN ubah** `"version": 2` (versi schema `build-stamp.json`). |
| `docs/ANDROID-RELEASE-SIGNING.md`, `SECURITY.md`, `README.md`, `docs/development/*` | Referensi baseline `v1.0.0` / `versionCode = 1` | Perbarui catatan rilis aktif ke `v1.2.0` / `versionCode = 2` | Pertahankan seluruh riwayat `v1.0.0` di changelog/audit. |

---

## 9. Hasil Audit Link & Keutuhan Aset Distribusi

- **Pemeriksaan Markdown Relatif:** Pemindaian berkas `.md` aktif (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `docs/*.md`, `docs/development/*.md`, `docs/remote-relay/*.md`, `docs/migration/*.md`, `docs/distribution/*.md`, `plugins/*/*.md`) mencatat **`0` broken relative links**.
- **Konsistensi Path Audit Internal:** Referensi `project-docs/audits/` telah diselaraskan menjadi `docs/audits/` di `docs/development/PROJECT_STATUS.md`, `IMPLEMENTATION_STATUS.md`, dan `PROJECT_CHECKPOINT.md` (laporan audit historis utuh).
- **Verifikasi Aset `docs/distribution/`:** Seluruh `12` SVG, `welcome-banner.jpg`, dan `11` PNG screenshot terverifikasi ada di disk serta cocok dengan `docs/distribution/README.md` dan URL RAW `docs/distribution/developer-hub/product.json`.

---

## 10. Urutan Langkah Migrasi Terkontrol & Checklist Pasca-Migrasi *(Hanya Setelah Izin Pemilik)*

### Urutan Eksekusi Terkendali (`SC-CUYARA-Core` → `CUYARA-Core`)
1. **Verifikasi Git Bersih di Workstation (`itsmecuya/SC-CUYARA-Core`, branch `main`):**
   - Diff seluruh perubahan finalisasi (tata kelola, privasi, `docs/distribution/**`, `docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`) dan pastikan `git status` **bersih** dari `data/`, `.env`, `*.jks`, dan `keystore.properties`.
2. **Verifikasi Workflow Sync & Terapkan Bump Versi `v1.2.0` (`versionCode = 2`) Saat Disetujui:**
   - Pastikan 5 baris `sync_file` (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`) pada `.github/workflows/ci-build.yml` sudah ter-commit di `SC-CUYARA-Core` (`main`).
   - Terapkan checklist Bagian **8** secara serempak (`v1.2.0` / `versionCode = 2`).
3. **Jalankan Pipeline Build, Test 100%, Android Signing, R8, 16 KB & Uji Fisik (Bagian 7B):**
   - Pastikan seluruh suite (`src/core` + `server` termasuk 6 tes `server-bundle.cjs`), `assembleDebug`/`assembleRelease`, `apksigner` SHA-256, alignment 16 KB `.so`, evaluasi R8, dan `DEVICE_TEST_PLAN.md` lulus penuh.
4. **Sinkronisasi Terkontrol ke `itsmecuya/CUYARA-Core` (`main`) Tanpa Force-Push:**
   - Salin `docs/distribution/README.md` → `README.md`, `docs/distribution/CHANGELOG.md` → `CHANGELOG.md`, 5 dokumen tata kelola (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`), `docs/distribution/cuyara-welcome.json` → `cuyara-welcome.json`, `docs/distribution/developer-hub/product.json` → `developer-hub/product.json`, dan `docs/distribution/assets/**` → `assets/**` menggunakan commit normal (mempertahankan `.github/workflows/notify-developer-hub.yml`, desain Obsidian Emerald, `CHANGELOG` `v1.0.0`, serta tag/release lama).
   - **Jangan menghapus `itsmecuya/SC-CUYARA-Core`.**
5. **Terbitkan Rilis `v1.2.0` & Verifikasi Developer Hub:**
   - Terbitkan tag rilis resmi **`v1.2.0`** dengan artefak bertanda tangan `CUYARA.Core.v1.2.0.2.apk` + `.apk.sha256` pada GitHub Releases `itsmecuya/CUYARA-Core`, lalu verifikasi tampilan dan tautan di `https://itsmecuya.vercel.app/`.

### Checklist Verifikasi Cepat
- [ ] `git status` di `SC-CUYARA-Core` bersih dari `data/`, `.env`, `*.jks`, `keystore.properties`, dan sesi WhatsApp.
- [ ] `npm run lint && npm run build && npm run bundle:android-assets` selesai bersih dan `src/core/*.test.ts` + `server/*.test.ts` lulus **100%** (termasuk 6 tes tertunda pada Bagian **7A**).
- [ ] `assembleDebug` & signed `assembleRelease` (`arm64-v8a`), `apksigner verify` (`5C:60:...52:DE`), alignment **16 KB** `.so`, uji **R8**, dan **Device QA** (`DEVICE_TEST_PLAN.md`) lulus seluruhnya.
- [ ] Pada `itsmecuya/CUYARA-Core` (`main`): `README.md` Obsidian Emerald, `CHANGELOG.md` (dengan riwayat `v1.0.0`), `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `cuyara-welcome.json`, `developer-hub/product.json`, seluruh `12` SVG + `1` JPG + `11` PNG (`HTTP 200`), `.github/workflows/notify-developer-hub.yml`, dan tag/release lama **terjaga utuh**.
- [ ] Developer Hub `https://itsmecuya.vercel.app/` selaras dengan rilis `v1.2.0`.

---

## 11. Risiko Migrasi yang Teridentifikasi

1. **6 Tes Backend Tertunda Akibat Unbundled `server-bundle.cjs` & `project.zip` serta `assets/web/**` Stale:** Lihat rincian Bagian **7A** (`389/395 PASS`, `6 FAIL` pada `embeddedRuntime.test.ts` dan `fix007RuntimeAndSigning.test.ts`). Wajib menjalankan `npm run build && npm run bundle:android-assets` di CI/workstation sebelum build APK.
2. **R8 Minification Masih Nonaktif (`isMinifyEnabled = false`):** Menjaga stabilitas Javet `6.0.4` & FFmpegKit `8.1.9` sebelum uji perangkat fisik; harus diuji eksplisit saat mengaktifkan `isMinifyEnabled = true` untuk `v1.2.0`.
3. **Ketiadaan Lingkungan Android SDK & Uji Perangkat Keras Nyata di Kontainer:** Kompilasi Gradle/Kotlin, pemeriksaan 16 KB `.so`, `apksigner`, uji printer thermal fisik, dan uji carrier seluler Cloudflare Worker Relay belum dieksekusi di sandbox AI Studio.
4. **Sinkronisasi Terkontrol CI (`ci-build.yml`) Baru Akan Berjalan Saat Tag Rilis Resmi:** 5 baris `sync_file` dokumen tata kelola (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`) sudah ditambahkan ke `.github/workflows/ci-build.yml`, namun belum tersinkron ke `itsmecuya/CUYARA-Core` sebelum eksekusi workflow rilis resmi dengan `CUYARA_CORE_RELEASE_TOKEN` aktif.
5. **Kolom `"license": null` di `developer-hub/product.json`:** Dibiarkan `null` demi kompatibilitas schema existing `itsmecuya.vercel.app`.
6. **Tidak Ada `.git` di Kontainer Audit:** Seluruh diff dan commit wajib diverifikasi ulang oleh pemilik di workstation lokal sebelum push ke `itsmecuya/SC-CUYARA-Core`.
