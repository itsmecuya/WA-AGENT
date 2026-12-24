# Panduan Pengguna Resmi WA AGENT

Dokumen ini menjelaskan cara memakai **WA AGENT** — baik sebagai **aplikasi Android mandiri (tanpa VPS/hosting/Termux)** maupun opsional di server VPS multi-pengguna.

---

## 1. Gambaran Sistem & Mode Pakai

WA AGENT mendukung dua mode operasional:

### A. Mode APK Android Mandiri (Rekomendasi — Tanpa VPS / Termux)
Setiap pengguna cukup memasang APK **WA AGENT** di HP Android ARM64 masing-masing:
1. **Embedded Node.js ARM64 (Javet 6.0.4) + Baileys 7.0.2**: Berjalan langsung di dalam proses `BotForegroundService` di HP Anda sendiri melalui loopback lokal `http://127.0.0.1:<port>` yang diamankan token acak per-sesi (`CUYARA_LOCAL_RPC_TOKEN`).
2. **FFmpegKit Full 8.1.9 + Native Android Bitmap Canvas**: Memproses stiker foto/video (`#s`), `#toimg`, `#brat`, `#bratvideo`, QR Maker (`#qr`), dan PDF gambar langsung di HP Anda tanpa server eksternal.
3. **Privasi Lokal Penuh**: HP Anda adalah host bot Anda sendiri. Data auth Baileys, kontak, stiker, pesan terusan, pengaturan AI, dan toko tersimpan lokal di storage privat aplikasi (`filesDir/core_bot/`), terpisah penuh dari penyimpanan CUYARA Lite. Tidak membutuhkan VPS, domain, Termux, atau login ke server developer.

### B. Mode Server VPS / Multi-Pengguna (Opsional)
Bila dijalankan di Linux VPS (`CUYARA_REQUIRE_AUTH=true`), satu server menampung banyak akun user yang terisolasi di `data/core/users/<userId>/`, dan pengguna dapat mengakses dashboard lewat browser `https://domain-anda.com`.

---

## 2. Membuka Pertama Kali & Alur Start Bot

- **Langsung ke Dashboard**: Saat membuka aplikasi **WA AGENT**, Anda langsung masuk ke Dashboard bertema **Obsidian Emerald Core** tanpa halaman login penghalang (kunci PIN Owner opsional tetap dapat diaktifkan di menu **System Control -> Keamanan**).
- **Mode Pemula vs Teknis & Technical Inspector Drawer**: Di bilah atas Control Center, pilih **Pemula (Guided)** untuk kartu langkah terpandu yang ringkas atau **Teknis (Advanced)** beserta tombol **Inspector** untuk memantau runtime Node.js, socket WhatsApp, plugin host, bridge WebView, serta diagnostik reliabilitas secara langsung.
- **Terminal Perintah & Migrasi Konfigurasi Terenkripsi**: Jalankan perintah langsung dari menu **Running Bot / Terminal** (mis. `#menu`, `#status`, `#ping`, `#fitur`) tanpa membuka WhatsApp, dan gunakan **System Control -> Migrasi** untuk mengekspor atau mengimpor konfigurasi terenkripsi AES-256-GCM (`.cuyara.mig.enc`, mendukung impor satu arah konfigurasi CUYARA Lite tanpa menyalin sesi login WA).
- **Start Bot Otomatis ke Pairing**: Jika belum ada akun WhatsApp yang terhubung dan Anda menekan **Start Bot**, aplikasi otomatis mengarahkan Anda ke halaman **Pairing & Session** dengan pilihan **QR Code** maupun **Pairing Code (8 digit)**.
- **Pada Mode Server VPS Multi-Pengguna (Opsional)**: Owner dapat mengelola akun `USER` dari menu **Akun** dengan isolasi `data/core/users/<userId>/`.

---

## 3. Cara Menambah & Memulai Bot WhatsApp (Multi-Bot)

1. Dari Dashboard, tekan **Start Bot**. Jika belum ada sesi WhatsApp tertaut, aplikasi otomatis membuka halaman **Pairing & Session** (atau kelola beberapa nomor lewat menu **Multi-Bot**).
2. Di halaman **Pairing & Session**:
   - Pilih **Pairing dengan QR Code**: buka WhatsApp di HP -> **Perangkat Tertaut** -> pindai QR Code.
   - Atau pilih **Pairing Code (8 Digit)**: masukkan nomor WhatsApp (`628...`), klik **Minta Pairing Code**, lalu masukkan 8 karakter kode di menu **Perangkat Tertaut -> Tautkan dengan nomor telepon**.
3. Setelah tersambung, status berubah menjadi **Terhubung** dan Anda diarahkan kembali ke **Dashboard** untuk menekan **Start Bot** atau mengelola bot.

### Menghentikan & Menyambungkan Ulang Bot
- **Stop Bot**: Memutus koneksi socket sementara tanpa menghapus login WhatsApp.
- **Reconnect**: Menyambung ulang socket saat jaringan sempat terganggu.
- **Switch ON/OFF**: Mematikan bot agar tidak menyala otomatis saat aplikasi dibuka ulang.
- **Reset Session**: Menghapus sesi login WhatsApp lama jika ingin mengganti nomor pada slot bot yang sama.

---

## 4. Penjelasan Status Bot & Running Bot

- `DISCONNECTED`: Bot sedang berhenti / belum dinyalakan.
- `CONNECTING` / `RECONNECTING`: Sedang menghubungi server WhatsApp atau menyambung ulang otomatis (termasuk saat jaringan Wi-Fi/seluler pulih).
- `QR_READY` / `QR_REQUIRED`: QR Code atau Pairing Code siap dipindai/dimasukkan.
- `CONNECTED`: Bot aktif terhubung dan siap menerima/memproses pesan.
- `LOGGED_OUT`: Sesi tertaut dicabut dari WhatsApp HP; gunakan **Reset Session** lalu pairing ulang.
- `ERROR`: Terjadi gangguan koneksi atau socket; cek log di menu **Bot Controls / Terminal** lalu klik **Reconnect**.

Menu **Bot Controls / Running Bot** menampilkan log aktivitas dan event pesan secara real-time khusus untuk bot milik Anda yang sedang dipilih di **Active Bot Switcher**.

---

## 5. Pengaturan Awal Aman & Mode `SELF` vs `PUBLIC`

### Mode `SELF` vs `PUBLIC`
- **`SELF` (Bawaan Aman)**: Perintah bot hanya merespons nomor pemilik/owner bot dan nomor yang diizinkan, mencegah orang asing di grup memakai kuota stiker/AI Anda sembarangan.
- **`PUBLIC`**: Semua kontak atau anggota grup (yang tidak masuk blacklist) dapat memanggil perintah publik bot seperti `#s`, `#qr`, atau perintah toko.

### Pengaturan Bawaan Pairing Pertama Kali
Bot baru selalu dimulai dengan default aman:
- `autoReadStatus`: `false` | `autoLikeStatus`: `false` | `downloadMediaStatus`: `true`
- `sensorNomor`: `false` | `antiTelpon`: `false` | `autoKickStory`: `false`
- `viewOnce`: `true` | `antiDeleteMessage`: `true` | `antiEditMessage`: `true`

Semua perubahan toggle langsung disimpan secara persisten dan tidak tertimpa saat pairing ulang atau upgrade APK.

---

## 6. Fitur & Perintah Aktif di WhatsApp

### Trigger Perintah Fleksibel (Dengan / Tanpa Prefix) & Privasi Resmi
- **Trigger Perintah Fleksibel**: Perintah mendukung huruf besar/kecil (*case-insensitive*), prefix klasik (`#`, `/`, `.`, `!`), maupun tanpa prefix selama kata perintah berada di awal pesan (mis. `menu`, `#menu`, `/MENU`, `.menu`, `!menu`). Kalimat biasa seperti *"Tolong tampilkan menu."* tidak akan memicu perintah secara tidak sengaja. Mode wajib prefix atau *case-sensitive* dapat diatur kapan saja di tab **Fitur Bot**.
- **Privasi Resmi WhatsApp**: Di menu **Fitur Bot → Privasi WhatsApp**, Anda dapat mengatur **Online Presence (`markOnlineOnConnect`)**, **Last Seen Privacy**, dan **Read Receipts / Centang Biru** sesuai dukungan protokol resmi WhatsApp (catatan: tanda terima terkirim `delivery receipt` / centang dua tetap dikelola oleh server WhatsApp).

### Fitur Otomasi & Keamanan (Terverifikasi Berjalan)
- **Priority Contacts (`#prioritas add/del/list`)**: Meneruskan chat pribadi & story kontak prioritas ke tujuan Anda (mendukung format identitas `@lid` Baileys 7.0.2).
- **Anti-Delete (`#set antidelete on/off`)**: Menangkap pesan atau media yang dihapus pengirim.
- **Anti-Edit (`#set antiedit on/off`)**: Mengirimkan perbandingan isi pesan sebelum dan sesudah diedit.
- **View Once Extractor (`#set viewonce on/off`)**: Menyimpan dan meneruskan foto/video/voice note sekali lihat.
- **Auto Downloader Story, Auto Read Status, Auto Like Status, Anti-Telpon**.

### Perintah Utilitas, Media & AI
- **`#s` / `#sticker`**: Mengubah foto, video, atau GIF menjadi stiker WebP (menggunakan FFmpegKit + Android Bitmap di HP).
- **`#toimg`**: Mengubah stiker menjadi gambar PNG.
- **`#brat <teks>` / `#brat --green <teks>` / `#bratvideo <teks>`**: Membuat stiker teks bergaya Brat statis atau animasi secara lokal.
- **`#qr <teks/url>` & `#qrmedia`**: Membuat QR Code teks, tautan website, atau media (**QR Maker**).
- **`#sa` / `#stickeraudio`**: Mengubah audio, voice note, atau video menjadi kartu Audio Sticker (`.mp3`/`.ogg`) atau stiker WebP (`--webp` / `--audio` / `--mp3`).
- **`#pdf` / `#topdf` & PDF Tools (via WhatsApp atau Dashboard)**: Mengonversi gambar (PNG/JPEG/WebP) maupun dokumen (`.docx`, `.xlsx`, `.xls`, `.txt`, `.csv`, `.md`) menjadi file PDF secara lokal tanpa perlu LibreOffice.
- **`#ai <pertanyaan>`**: Bertanya ke AI (Gemini / OpenAI / OpenRouter / Custom) dengan API key terenkripsi AES-256-GCM milik Anda sendiri.

### Fitur Personal Tools & Penerusan Chat Pribadi (100% Lokal — Tanpa Gemini API Key)
Menu **Personal Tools** di sidebar berisi tiga fitur produktivitas pribadi yang berjalan penuh secara lokal:
- **Message Scheduler (`#jadwal`)** *(Personal Tools -> Message Scheduler)*:
  - Contoh: `#jadwal 20:00 Selamat malam, jangan lupa istirahat.` (mendukung jadwal sekali, harian, mingguan, dan tanggal/jam `Asia/Jakarta`).
- **Reminder & To-Do (`#ingat` / `#todo`)** *(Personal Tools -> Reminder & To-Do)*:
  - Contoh pengingat: `#ingat 15:00 bayar listrik`, `#ingat daily 07:00 minum air`, `#ingat +30m cek paket`, `#ingat snooze 1 15`, `#ingat done 1`.
  - Contoh tugas: `#todo tambah beli kebutuhan rumah`, `#todo done 1`, `#todo hapus 1`.
  - Mendukung notifikasi ke WhatsApp Owner dan/atau alarm lokal Android tanpa membutuhkan Gemini API Key.
- **Personal Vault / Save Anything (`#save` / `#vault`)** *(Personal Tools -> Personal Vault)*:
  - Cara cepat di WhatsApp: **Reply** pesan atau media apa pun (teks, link, kontak vCard, gambar, video, dokumen, audio, voice note, atau stiker) lalu ketik `#save [kategori | catatan #tag]`.
  - Cari arsip di WhatsApp: `#vault list`, `#vault cari <kata>`, `#vault fav <id>`, `#vault stats`.
  - Kelola lewat Dashboard: cari, filter berdasarkan tipe/kategori/tag/pengirim/tanggal/favorit, unduh file media asli, ekspor JSON, dan pantau kapasitas storage lokal.
- **Private Chat Forwarder & Multi-Destination Routing** *(Studio -> Private Chat Forwarder / Control Routing)*:
  - Meneruskan otomatis chat pribadi 1-on-1 masuk beserta media aslinya (mengabaikan grup, story, status, dan pesan bot sendiri) ke satu atau beberapa tujuan (`extraTargets` dengan deduplikasi otomatis) dengan format `[ PENERUSAN CHAT PRIBADI ]` dan waktu asli zona `Asia/Jakarta`.
- **Visual Automation Studio & AI Workflow Draft** *(Studio -> Automation)*:
  - Bangun workflow kondisional nyata (`IF` -> cabang `ELSE-IF` -> fallback `ELSE`) dengan prioritas, retry, timeout, scheduler, serta ekspor/impor JSON.
  - Gunakan **AI Workflow Draft Generator** untuk menyusun draf workflow dari deskripsi bahasa alami (perlu tinjau & centang persetujuan sebelum dimuat ke editor dalam keadaan nonaktif/aman).
- **Runtime Self-Healing, Unified Telemetry & Plugin Rollback** *(System Control / Plugins)*:
  - Pantau skor kesehatan runtime, event-loop lag, isolasi crash-loop per akun, aliran `CoreTelemetryBus`, serta unduh laporan diagnostik JSON bersih (tanpa PIN/token/kredensial WhatsApp).
  - Plugin pihak ketiga berjalan di sandbox least-privilege dengan batas timeout dan backup konfigurasi otomatis (mendukung rollback satu klik).
- **Remote Control LAN Terproteksi Scope & Device Pairing** *(System Control -> Keamanan / `#dasbor`)*:
  - Terbitkan token LAN dengan scope `READ_ONLY`, `OPERATOR`, atau `ADMIN_LAN`, atau buat **Kode Pairing Perangkat 6 karakter** untuk menautkan perangkat LAN baru secara aman lengkap dengan audit log aktivitas dan rate limit.

---

## 7. Pengaturan & Izin Android APK agar Bot Tetap Stabil

Saat memasang APK WA AGENT di Android 8–15+:
1. **Arsitektur Perangkat**: APK native menanamkan runtime Node.js **arm64-v8a** (mendukung mayoritas HP Android modern 64-bit).
2. **Notifikasi (`POST_NOTIFICATIONS`)**: Izinkan notifikasi agar `BotForegroundService` menampilkan status runtime lokal dan tidak mudah dimatikan sistem.
3. **Bebas Penghemat Baterai (`Battery Optimization -> Unrestricted / Tanpa Pembatasan`)**: Buka **Pengaturan -> Aplikasi -> WA AGENT -> Baterai -> Tidak dibatasi**. Khusus Xiaomi (MIUI/HyperOS), Oppo (ColorOS), Vivo (FuntouchOS), dan Realme, aktifkan juga izin **Autostart / Mulai Otomatis** agar runtime lokal tidak dihentikan paksa saat layar mati.
4. **Rekoneksi Otomatis Jaringan**: `BotForegroundService` memantau perpindahan Wi-Fi <-> Data Seluler via `ConnectivityManager` dan otomatis memicu reconnect bot yang statusnya aktif/ON.
5. **Batas Android 15+ (`dataSync`)**: Pada Android 15+, pembatasan OS terhadap foreground service tipe `dataSync` (sekitar 6 jam saat background penuh) dapat menyebabkan sistem menangguhkan proses bila baterai dibatasi ketat; membuka aplikasi kembali akan melanjutkan runtime dan menyambungkan ulang sesi secara otomatis.
6. **Izin Lokasi Opt-In & Notifikasi Teknis Awal Pengembang**:
   - Izin `ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION` bersifat **opt-in manual** lewat *Pusat Izin Aplikasi* (tidak pernah diminta otomatis saat startup, tanpa `ACCESS_BACKGROUND_LOCATION`), dan saat ini aplikasi **belum membaca koordinat GPS**.
   - Saat aktivasi, pemulihan, atau rekoneksi WhatsApp, sistem mengirim notifikasi metadata teknis minimum (`Status Bot`, `Installation ID`, label nomor bot, `Versi Build`, waktu WIB, dan durasi offline bila reconnect) ke kontak pengembang (`628172300004`) untuk pemantauan awal — tanpa isi chat, kontak, database bisnis, API key, PIN, sesi, maupun pairing code.

---

## 8. Troubleshooting Cepat

| Masalah | Penyebab Umum | Solusi Cepat |
| :--- | :--- | :--- |
| Loading "Menyiapkan Runtime Lokal" agak lama saat baru instal | Ekstraksi aset `bot-runtime` & startup awal Javet Node.js | Tunggu 3–8 detik pada pembukaan pertama; pembukaan berikutnya jauh lebih cepat. |
| Bot putus saat layar HP mati | Penghemat baterai OEM membatasi `BotForegroundService` | Atur baterai aplikasi ke **Tanpa Pembatasan** dan nyalakan **Autostart** di pengaturan HP. |
| QR Code tidak muncul / timeout | Status bot masih `DISCONNECTED` atau koneksi internet HP tidak stabil | Klik **Start Bot**, pastikan data seluler/Wi-Fi lancar, atau pakai **Minta Pairing Code (8 digit)**. |
| WhatsApp putus permanen (`LOGGED_OUT`) | Perangkat tertaut dihapus dari aplikasi WhatsApp HP | Klik **Reset Session** pada slot bot terkait, lalu pairing ulang. |
| Konversi DOCX/XLSX/TXT ke PDF gagal | File terproteksi password, korup, atau belum dalam format `.docx`/`.xlsx`/`.txt`/`.csv`/`.md` | Pastikan file valid dan tidak terenkripsi password, lalu ulangi dengan `#pdf` / `#topdf` atau upload lewat Dashboard. |
| (Mode VPS) `401 Unauthorized` atau gagal konek | Sesi login habis atau URL server salah | Login ulang dan pastikan URL memakai `https://...` yang valid. |
