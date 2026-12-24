# CUYARA Core — Distribution Migration Manifest *(Arsip / Referensi Historis)*

> **Status Dokumen — Arsip & Referensi Historis:**  
> Dokumen ini telah dikonsolidasikan dan digantikan oleh dokumen utama **`docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`** sebagai **sumber kebenaran resmi prosedur migrasi `v1.2.0`**. Seluruh isi di bawah dipertahankan untuk pelacakan historis dan pemetaan awal.  
>
> **Dokumen ini merinci rencana migrasi terkendali awal** dari repositori pengembangan (**Source of Truth**) menuju repositori distribusi publik dan konsistensi Developer Hub — **tanpa menjalankan push, merge, rilis APK, atau penghapusan repositori lama secara otomatis**.

---

## 1. Identitas & Peran Tiga Aset Resmi

| Aset | URL / Identitas | Peran |
| :--- | :--- | :--- |
| **Development Repository (Source of Truth)** | `https://github.com/itsmecuya/SC-CUYARA-Core` | Sumber kode penuh (React/TS frontend, Node/Express backend, Android Kotlin/Gradle host, test suite, audit & dokumen internal, workflow CI/CD). |
| **Public Distribution Repository (Target)** | `https://github.com/itsmecuya/CUYARA-Core` | Repositori publik pengguna akhir: `README.md`, `CHANGELOG.md`, `LICENSE` (CCPL v1.0), `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `cuyara-welcome.json`, `developer-hub/product.json`, `assets/**`, dan GitHub Releases (`.apk` + `.apk.sha256`). |
| **Official Developer Hub** | `https://itsmecuya.vercel.app/` | Situs hub resmi `@ITSME.CUYA`. Konsistensi metadata dikendalikan lewat `docs/distribution/developer-hub/product.json` (diterbitkan ke `developer-hub/product.json` pada `CUYARA-Core`). |
| **Android Package Identity** | `com.cuyara.core` (`com.cuyara.core.debug`) | Terisolasi penuh dari `com.cuyara.lite` dan `itsmecuya/CUYARA`. |

> **Kondisi Sandbox Saat Ini:** Direktori `.git/` tidak tersedia di lingkungan container ini sehingga verifikasi keselarasan commit GitHub langsung (`git status`/`git diff`/`git log` terhadap `origin`) tidak dapat dijalankan di sini dan wajib diverifikasi di workstation/GitHub pengembang sebelum sinkronisasi.

---

## 2. Inventaris Klasifikasi Berkas & Direktori (`SC-CUYARA-Core` → `CUYARA-Core`)

### A. Root Repositori Sumber (`SC-CUYARA-Core`)

| Path di `SC-CUYARA-Core` | Status di `SC-CUYARA-Core` | Tujuan di `CUYARA-Core` | Keterangan |
| :--- | :--- | :--- | :--- |
| `/LICENSE` | Pertahankan di root | Sync ke root `/LICENSE` (`CUYARA-Core`) | **Wajib** — CUYARA Core Proprietary License (`CCPL v1.0`). |
| `/NOTICE` | Pertahankan di root | Sync ke root `/NOTICE` (`CUYARA-Core`) | **Wajib** — Atribusi lisensi pihak ketiga terverifikasi (`package.json`, `build.gradle.kts`, font). |
| `/SECURITY.md` | Pertahankan di root | Sync ke root `/SECURITY.md` (`CUYARA-Core`) | **Wajib** — Kebijakan keamanan, SHA-256 rilis, batas arsitektural, dan pelaporan privat. |
| `/CONTRIBUTING.md` | Pertahankan di root | Sync ke root `/CONTRIBUTING.md` (`CUYARA-Core`) | Aturan kontribusi proprietary & IP assignment. |
| `/CODE_OF_CONDUCT.md` | Pertahankan di root | Sync ke root `/CODE_OF_CONDUCT.md` (`CUYARA-Core`) | Kode etik komunitas & pelaporan pelanggaran lisensi. |
| `/README.md` | Pertahankan di root | Tidak menimpa `CUYARA-Core/README.md` | README developer internal untuk `SC-CUYARA-Core`. |
| `/CHANGELOG.md` | Pertahankan di root | Tidak menimpa `CUYARA-Core/CHANGELOG.md` | Changelog lengkap berdetail modul internal; versi publik ada di `docs/distribution/CHANGELOG.md`. |
| `/package.json`, `/bun.lock`, `/tsconfig.json`, `/vite.config.ts`, `/server.ts`, `/src/**`, `/server/**`, `/plugins/**`, `/scripts/**`, `/android/**`, `/.github/**` | Pertahankan sesuai struktur | Tidak wajib disinkronkan manual apabila `CUYARA-Core` khusus distribusi publik; atau disinkronkan bersih bila `CUYARA-Core` ikut menampung source resmi. | Tetap berada di `SC-CUYARA-Core`. |
| `/.env.example`, `/metadata.json`, `/cuyara-welcome.json` | Pertahankan di root | `cuyara-welcome.json` disinkronkan via CI | `.env.example` bebas secret (`APP_URL`, `GEMINI_API_KEY`, `PORT` kosong). |

### B. Dokumentasi & Direktori `docs/`

| Path di `SC-CUYARA-Core` | Kategori | Arah Migrasi |
| :--- | :--- | :--- |
| `docs/distribution/README.md` | Dokumentasi distribusi publik | → `/README.md` di `itsmecuya/CUYARA-Core` (sudah ditautkan ke `assets/**`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `SECURITY.md`, dan `https://itsmecuya.vercel.app/`). |
| `docs/distribution/CHANGELOG.md` | Changelog rilis publik | → `/CHANGELOG.md` di `itsmecuya/CUYARA-Core`. |
| `docs/distribution/cuyara-welcome.json` | Konfigurasi welcome publik | → `/cuyara-welcome.json` di `itsmecuya/CUYARA-Core`. |
| `docs/distribution/developer-hub/product.json` | Manifes Developer Hub | → `/developer-hub/product.json` di `itsmecuya/CUYARA-Core` (konsisten dengan `https://itsmecuya.vercel.app/`). |
| `docs/distribution/assets/**` | SVG & Screenshot Obsidian Emerald Core | → `/assets/**` di `itsmecuya/CUYARA-Core` (`brand/`, `banners/`, `features/`, `icons/`, `screenshots/`, `welcome-banner.jpg`). |
| `docs/USER_GUIDE.md`, `docs/PLUGIN_DEVELOPER_GUIDE.md`, `docs/ANDROID-RELEASE-SIGNING.md`, `docs/ASSET_IMAGE_CONFIG.md`, `docs/remote-relay/README.md` | Panduan teknis & pengguna | Pertahankan di `docs/` pada `SC-CUYARA-Core`. |
| `docs/development/*.md` (`PROJECT_STATUS`, `PROJECT_CHECKPOINT`, `IMPLEMENTATION_STATUS`, `TEST_REPORT`, `KNOWN_ISSUES`, `NEXT_TASKS`, `DEVICE_TEST_PLAN`) | Catatan pengembangan internal | Pertahankan di `docs/development/` (`SC-CUYARA-Core`), jangan diekspos ke root `CUYARA-Core`. |
| `docs/audits/*.md` (`CORE_FULL_APPLICATION_AUDIT_REPORT`, `CORE_COMPREHENSIVE_SECURITY_AUDIT_REPORT`, `CORE_ANDROID_INTEGRATION_RELEASE_BLOCKERS_REPORT`, `CORE_ANDROID_VALIDATION_REPORT`, `NATIVE_QUICK_REPLY_SECURITY_SUMMARY`) | Laporan audit historis | Pertahankan di `docs/audits/` (`SC-CUYARA-Core`), jangan diekspos ke `CUYARA-Core`. |
| `docs/archive/GITHUB_SYNC_GUIDE_LITE_LEGACY.md` | Dokumen arsip legacy Lite | Pertahankan di `docs/archive/` sebagai arsip read-only; jangan dimigrasikan ke `CUYARA-Core`. |

### C. Berkas & Direktori yang DILARANG Dimigrasikan (`NEVER COMMIT / NEVER SYNC`)

| Path / Pola | Alasan Penolakan Keras |
| :--- | :--- |
| `data/`, `data/core/`, `data/**/.cuyara_session.key`, `auth_info_baileys/`, `creds.json*` | Berisi data runtime, state uji, sesi WhatsApp, dan kunci enkripsi lokal. |
| `.env` (selain `.env.example`), `*.jks`, `*.keystore`, `*.p12`, `*.pfx`, `*.pem`, `*.key`, `keystore.properties`, `signing.properties`, `local.properties` | Kunci penandatanganan APK & rahasia lingkungan; dijaga oleh `.gitignore` & `scripts/bundle-project-zip.mjs`. |
| `node_modules/`, `dist/`, `android/app/build/`, `.gradle/` | Artefak dependensi/build tergenerasi ulang oleh CI. |
| `android/app/src/main/assets/bot-runtime/server-bundle.cjs`, `android/app/src/main/assets/web/**`, `android/app/src/main/assets/project.zip` | Artefak turunan yang wajib dibangun bersih dari source (`npm run build && npm run bundle:android-assets`) pada pipeline CI sebelum kompilasi APK, bukan disalin mentah antar rilis lama. |

---

## 3. Penjaminan Kompatibilitas Aset Existing di `itsmecuya/CUYARA-Core`

1. Seluruh tautan gambar dan dokumen di `docs/distribution/README.md` memakai jalur relatif root `CUYARA-Core` (`assets/banners/...`, `assets/brand/...`, `assets/features/...`, `assets/icons/...`, `assets/screenshots/...`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `SECURITY.md`).
2. `docs/distribution/assets/` mempertahankan nama berkas persis agar URL RAW existing di `docs/distribution/developer-hub/product.json` (`https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/assets/...`) serta `https://itsmecuya.vercel.app/` tetap valid `HTTP 200` tanpa tautan rusak.
3. Catatan penting pada `.github/workflows/ci-build.yml`:
   - Saat ini job `publish-public-release` (baris `606–614`) menyinkronkan `README.md`, `CHANGELOG.md`, `cuyara-welcome.json`, `developer-hub/product.json`, dan `docs/distribution/assets/**`, namun **belum** mencantumkan baris `sync_file` untuk `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, dan `CODE_OF_CONDUCT.md`.
   - **Tindakan diperlukan saat migrasi:** Unggah/sinkronkan ke-5 berkas root tata kelola (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`) ke `itsmecuya/CUYARA-Core` (`main`) pada tahap migrasi awal, dan tambahkan entri `sync_file` untuk ke-5 berkas tersebut ke `.github/workflows/ci-build.yml` pada PR persetujuan rilis bila sinkronisasi otomatis per-tag diinginkan.
4. Catatan opsional `product.json`: `docs/distribution/developer-hub/product.json` baris `15` saat ini bernilai `"license": null` agar tetap sesuai skema existing Developer Hub. Apabila skema backend `itsmecuya.vercel.app` telah mendukung string lisensi, pemilik dapat memperbaruinya secara terkoordinasi menjadi `"CUYARA-Core-Proprietary-1.0"`.

---

## 4. Urutan Langkah Migrasi Manual yang Disarankan (Setelah Izin Pemilik)

1. **Verifikasi Kebersihan Git di Workstation Lokal (`SC-CUYARA-Core`):**
   - Pastikan seluruh perubahan finalisasi ter-commit rapi pada branch `main` `itsmecuya/SC-CUYARA-Core`, dan `git status` tidak menyertakan `data/`, `.env`, `*.jks`, atau `keystore.properties`.
2. **Jalankan Pipeline CI & Validasi Android Nyata (Non-Lokal Sandbox):**
   - Jalankan `bun install --frozen-lockfile`, `npm run lint`, `npm run build`, `npm run bundle:android-assets`, dan seluruh suite tes.
   - Kompilasi Kotlin/Gradle (`assembleDebug` & `assembleRelease`) di lingkungan Android SDK/CI dengan seluruh secrets `CUYARA_CORE_*` terkonfigurasi.
   - Verifikasi `apksigner verify` cocok dengan SHA-256 resmi (`5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`), verifikasi penyelarasan 16 KB `.so`, serta evaluasi pengujian R8 (`isMinifyEnabled = true`) pada perangkat nyata.
3. **Eksekusi Sisa Uji Perangkat Fisik (`docs/development/DEVICE_TEST_PLAN.md`):**
   - Selesaikan pemeriksaan perangkat keras yang belum teruji lokal (instalasi APK bersih berdampingan dengan `com.cuyara.lite`, printer thermal Bluetooth SPP & TCP 9100 nyata, QR/PDF live upload). Jangan mengulang pengujian Remote Control yang sudah lulus kecuali ada regresi.
4. **Sinkronisasi Terkontrol ke `itsmecuya/CUYARA-Core` (Tanpa Menghapus `SC-CUYARA-Core`):**
   - Salin `docs/distribution/README.md` → `README.md`, `docs/distribution/CHANGELOG.md` → `CHANGELOG.md`, `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `docs/distribution/cuyara-welcome.json` → `cuyara-welcome.json`, `docs/distribution/developer-hub/product.json` → `developer-hub/product.json`, serta seluruh `docs/distribution/assets/**` → `assets/**` ke `itsmecuya/CUYARA-Core` (`main`).
   - Pastikan seluruh tautan di `README.md` (`LICENSE`, `NOTICE`, `SECURITY.md`, `CHANGELOG.md`, `assets/**`, dan `https://itsmecuya.vercel.app/`) terbuka valid setelah push.
5. **Terbitkan Rilis Resmi & Verifikasi Developer Hub:**
   - Hanya setelah seluruh gerbang CI + APK signing + perangkat fisik lulus dan disetujui pemilik (dan versi dinaikkan dari baseline `v1.0.0` / `versionCode = 1`), buat tag rilis resmi berikutnya (misal `v1.2.0`) atau unggah artefak bertanda tangan ke GitHub Releases `itsmecuya/CUYARA-Core` lengkap dengan `.apk.sha256`.
   - Verifikasi konsistensi tampilan di `https://itsmecuya.vercel.app/`.
   - **Jangan menghapus `itsmecuya/SC-CUYARA-Core`**. Biarkan tetap sebagai repositori pengembangan (atau arsip internal bila kelak pemilik memutuskan membekukannya secara terpisah).
