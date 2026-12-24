# DEVICE_TEST_PLAN.md — Rencana Pengujian Perangkat Fisik CUYARA Core (`com.cuyara.core`)

**Aplikasi:** CUYARA Core (`com.cuyara.core`, Debug: `com.cuyara.core.debug`)
**Perangkat Target Awal:** Xiaomi Redmi Note 8 Pro (atau perangkat Android 8.0–16+)
**Chipset / ABI:** MediaTek Helio G90T (`arm64-v8a`, 16 KB ELF aligned untuk Android 15+)
**Tema UI:** Obsidian Emerald Core (`#070B12`)
**Pemisahan Mutlak:** CUYARA Core terpisah penuh dari `com.cuyara.lite` (penyimpanan `core_bot/`, `core_data/`, `core_downloads/`, `.keystore_core_master.enc`, serta sesi WhatsApp terpisah).

> **Status Saat Ini:** Skenario perangkat inti (`Internet OFF → ON`, reboot saat `RUNNING`, `Stop Bot`, reboot setelah `Stop Bot`, serta `Start Bot` / `Reconnect` tanpa pairing ulang) telah dikonfirmasi lulus pada perangkat oleh pemilik proyek. Perbaikan final `CORE-FINAL-BUGFIX-AND-PUBLIC-RELEASE-01` (menghilangkan alert/error strip Dashboard setelah `Stop Bot`) telah terverifikasi pada **289/289 tes otomatis (`56` berkas)**, Vite build, `bundle:android-assets`, dan browser Chromium live; kompilasi APK Gradle via CI (`assembleDebug`/`assembleRelease`) dan uji cepat ulang `Stop Bot` → Dashboard pasca-build APK terbaru wajib dijalankan sebelum tag rilis `v1.0.0` dipublikasikan.

---

## 1. Persiapan Perangkat Android Sebelum Pengujian

1. Aktifkan **Developer Options** → aktifkan **USB Debugging**.
2. Sambungkan perangkat ke PC via USB dan verifikasi arsitektur ABI perangkat:
   ```bash
   adb shell getprop ro.product.cpu.abilist
   adb shell getprop ro.build.version.release
   adb shell getprop ro.build.version.sdk
   ```
   Pastikan `arm64-v8a` muncul di daftar ABI utama.
3. Bila `com.cuyara.lite` juga terpasang pada perangkat uji yang sama, catat bahwa instalasi `com.cuyara.core` / `com.cuyara.core.debug` wajib berjalan **berdampingan tanpa konflik** (`INSTALL_FAILED_CONFLICTING_PROVIDER` = FAIL).

---

## 2. Fase Uji A — Build Readiness, WebView UI & Isolasi Paket

| ID Uji | Skenario Pengujian | Prosedur Uji | Kriteria Lulus |
|---|---|---|---|
| **CORE-DEV-01** | Instalasi & Launch APK (`com.cuyara.core`) | `adb install -r CUYARA.Core.v1.0.0.1.apk` (berdampingan dengan `com.cuyara.lite` bila ada) | Aplikasi terbuka dengan tema **Obsidian Emerald Core (`#070B12`)** tanpa white flash; tidak mengganggu aplikasi atau sesi `com.cuyara.lite`. |
| **CORE-DEV-02** | Runtime Permission Android 12–13+ | Uji permintaan `POST_NOTIFICATIONS`, `BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN` (saat cetak Bluetooth) | Dialog izin sistem tampil tepat guna; kembali dari Settings memperbarui status secara real-time di `onResume`. |
| **CORE-DEV-03** | WebViewAssetLoader & Aset `./assets/` | Inspect via `chrome://inspect/#devices` | Seluruh bundel JS/CSS dimuat lokal status 200 tanpa error MIME atau CSP. |
| **CORE-DEV-04** | Penyimpanan Terisolasi & `allowBackup=false` | Cek struktur direktori internal aplikasi via ADB | Direktori `core_bot`, `core_data`, `core_downloads`, dan `auth_info_baileys` berada terpisah di internal storage `com.cuyara.core`; `allowBackup=false`. |
| **CORE-DEV-05** | Gate Wajib Izin Latar Belakang | Buka pertama kali setelah fresh install; uji tombol Autostart, Battery Unrestricted, & Lock Recent Apps | Modal onboarding menjaga agar service latar belakang dikonfigurasi sebelum operasi 24 jam. |

---

## 3. Fase Uji B — Ketahanan Koneksi & Pemulihan Otomatis (`CORE-CONNECTION-RESILIENCE-01`)

| Skenario | Kondisi Uji | Prosedur Pengujian Fisik | Kriteria Lulus Wajib |
|---|---|---|---|
| **Skenario A — Matikan Internet Singkat (< 1 Menit)** | WhatsApp `CONNECTED` dengan sesi valid. | Matikan Wi-Fi & Data Seluler selama 30 detik, lalu aktifkan kembali. | UI bertransisi ke status `NETWORK_OFFLINE` ("Menunggu jaringan · Sesi tersimpan"); saat internet menyala, `ConnectivityManager.NetworkCallback` mengirim sinyal online → bot tersambung otomatis (`RECOVERED`) **tanpa tekan Start Bot** dan **tanpa pairing ulang**. |
| **Skenario B — Matikan Internet Lama (15–30 Menit / Airplane Mode)** | WhatsApp `CONNECTED`. | Aktifkan Airplane Mode selama 15–30 menit, pantau logcat & Inspector Drawer. | `reconnectRecoveryStatus` bertahan di `WAITING_NETWORK` tanpa mengunci akun (`NO EXHAUSTED LOCK`), tanpa menghapus `creds.json` / `creds.json.bak`. Setelah Airplane Mode dimatikan, koneksi pulih otomatis. |
| **Skenario C — Perpindahan Wi-Fi ↔ Data Seluler** | WhatsApp aktif di Wi-Fi. | Matikan Wi-Fi sehingga perangkat berpindah ke Data Seluler (4G/5G), lalu balik ke Wi-Fi. | Deteksi transport berubah (`WIFI` ↔ `CELLULAR`), stale socket tertutup bersih, koneksi pulih otomatis dalam hitungan detik tanpa error fatal. |
| **Skenario D — Start Bot Saat Offline / Sedang Reconnect** | Status `NETWORK_OFFLINE` atau `RECONNECTING`. | Pengguna menekan tombol **Start Bot** atau **Reconnect**. | Tidak memunculkan error `Connection Terminated` dan tidak memutus socket handshake yang sedang berjalan; UI menampilkan informasi tenang bahwa sesi aman & menunggu/menghubungkan. |
| **Skenario E — Restart Aplikasi & Reboot Perangkat** | Sesi WhatsApp valid sudah paired. | Force-close app atau reboot HP Android (`BOOT_COMPLETED` / buka ulang app). | `creds.json` terbaca atomik, jika file utama korup otomatis dipulihkan dari `creds.json.bak`, dan bot otomatis melanjutkan koneksi tanpa scan QR ulang. |
| **Skenario F — Koneksi Digantikan Sesi Lain (`440`) & Logout Nyata (`401`)** | 1) Buka sesi konflik / simulasikan `440`; 2) Tekan *Keluar / Unlink Device* dari WhatsApp HP utama (`401`). | Uji keduanya terpisah. | Kode `440`: kredensial lokal **tetap dipertahankan**, tidak spam reconnect loop. Kode `401 loggedOut`: baru di sini kredensial dihapus penuh agar user pairing ulang secara sah. |
| **Skenario G — `515 restartRequired` Setelah Pairing** | Pairing QR atau Pairing Code 8-digit baru selesai. | Amati perilaku tepat setelah kode berhasil ditautkan. | `creds.json` + `.bak` tersimpan atomik terlebih dahulu, lalu socket restart cepat (~800ms) masuk ke `CONNECTED`. |
| **Skenario H — App Background / Layar Mati / OEM Doze** | `BotForegroundService` aktif. | Matikan layar HP 30–60 menit; cek `adb shell dumpsys activity services com.cuyara.core`. | Notifikasi foreground service tetap tampil, heartbeat tidak mati, dan saat internet sempat putus-nyambung di layar mati bot otomatis pulih. |
| **Skenario I — Media Non-Regresi Saat & Setelah Offline** | Fitur Auto Read Story, View Once, Sticker, Unduh Media. | Uji saat bot pulih kembali pasca offline. | Seluruh fitur media, download, dan PDF/AI kembali bekerja normal tanpa duplikasi pengiriman pesan. |
| **Skenario J — Isolasi Multi-Bot Saat Pemulihan Jaringan** | 2 akun bot: Bot Utama aktif + Bot Kedua dinonaktifkan/terpisah. | Matikan lalu nyalakan internet. | Hanya akun berstatus `enabled` & `desiredState=STARTED` yang dipulihkan; akun yang dimatikan/stopped tetap `STOPPED` dan sesi tidak tercampur. |
| **Skenario K — Printer Thermal 58/80mm & LAN TCP 9100** | Printer Bluetooth paired / Printer LAN aktif. | Cetak struk POS, uji putus printer → Retry, cetak ulang (`[REPRINT]`), dan ekspor A4 Invoice. | Bluetooth RFCOMM SPP & TCP port 9100 mencetak karakter bersih dengan QR Order tanpa mengubah stok/transaksi. |

---

## 4. Fase Uji C — Regresi Lintas Versi Android (API 26–36)

1. **Android 14 (API 34):** Verifikasi `startForeground(..., FOREGROUND_SERVICE_TYPE_DATA_SYNC)` bebas `MissingForegroundServiceTypeException`.
2. **Android 15–16 (API 35–36):** Verifikasi **16 KB ELF alignment**, edge-to-edge `WindowInsets`, dan transisi aman bila OS men-trigger service timeout `dataSync`.
