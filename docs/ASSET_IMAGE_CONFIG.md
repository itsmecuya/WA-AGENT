# Konfigurasi Aset Gambar, Thumbnail & QRIS — CUYARA Core

Semua URL gambar menu, thumbnail kategori, dan QRIS donasi asli dikelola secara terpusat melalui `AssetConfigManager` (`server/assetConfigManager.ts`) tanpa hardcode di banyak file.

## 1. Lokasi Penyimpanan Konfigurasi

- **File runtime**: `<storageRootDir>/asset-config.json` (dibuat otomatis secara atomik oleh `AssetConfigManager`).
- **Override environment variable (opsional)**:
  - `CUYARA_MENU_BANNER_URL`
  - `CUYARA_MENU_ACCOUNT_IMAGE_URL`
  - `CUYARA_MENU_SYSTEM_IMAGE_URL`
  - `CUYARA_MENU_MEDIA_IMAGE_URL`
  - `CUYARA_MENU_DOWNLOADER_IMAGE_URL`
  - `CUYARA_MENU_STORY_IMAGE_URL`
  - `CUYARA_MENU_REMOTE_IMAGE_URL`
  - `CUYARA_MENU_DONATION_IMAGE_URL`
  - `CUYARA_QRIS_IMAGE_URL`
- **Fallback lokal (opsional)**:
  - `server/assets/menu/banner.jpg`
  - `server/assets/menu/account.jpg`
  - `server/assets/menu/system.jpg`
  - `server/assets/menu/media.jpg`
  - `server/assets/menu/downloader.jpg`
  - `server/assets/menu/story.jpg`
  - `server/assets/menu/remote.jpg`
  - `server/assets/menu/donation.jpg`

## 2. Mengelola melalui Dashboard

Buka **System Control → Aset Gambar** (`AssetImageSettingsPanel`).
Pada setiap kartu aset tersedia:
- **Preview** thumbnail saat ini (fallback aman jika URL gagal dimuat).
- **Simpan** untuk menyimpan URL HTTPS baru (`PUT /api/bot/assets/:key`).
- **Test URL** untuk memverifikasi aksesibilitas HTTP dan `content-type` (`POST /api/bot/assets/:key/test`).
- **Upload** untuk mengunggah file gambar JPG/PNG/WebP (maks. 5 MB) ke `cdn.zass.in` melalui `ImageHostingService` dan otomatis mengikat URL hasilnya (`POST /api/bot/assets/:key/upload`).
- **Reset** untuk mengembalikan nilai ke default/fallback lokal (`DELETE /api/bot/assets/:key`).

## 3. Mengganti QRIS Donasi Asli

1. Gunakan **foto QRIS asli** (jangan digambar ulang atau diubah isi QR-nya).
2. Buka **System Control → Aset Gambar**, pilih **`CUYARA_QRIS_IMAGE_URL`**, lalu klik **Upload** (atau unggah Static QRIS di halaman **Payment Settings** sebagai fallback lokal offline).
3. Klik **Test URL** dan pastikan status menjadi **`REACHABLE`**.
4. Kirim `#donasi` di WhatsApp untuk memastikan gambar QRIS asli terkirim.

## 4. Validasi Keamanan

- Hanya menerima protokol **`https://`**.
- Menolak `javascript:`, `data:`, `file:`, `localhost`, loopback, link-local, dan alamat IP jaringan privat (SSRF guard).
- Tidak pernah mengirim API key atau secret hosting ke browser atau pesan WhatsApp.
