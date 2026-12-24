# CUYARA Core — Workflow Screenshot Google AI Studio

Dokumen ini menjadi standar pengambilan screenshot untuk README dan dokumentasi distribusi CUYARA Core. Screenshot wajib berasal dari aplikasi yang benar-benar berjalan pada preview Google AI Studio; jangan membuat ulang tampilan dengan SVG, mockup, image generator, atau data ilustratif lalu menyebutnya screenshot aplikasi.

## Target hasil

Simpan hasil capture ke folder `assets/screenshots/` pada repository distribusi `itsmecuya/CUYARA-Core`. Gunakan PNG asli, bukan gambar yang dikompresi ulang atau diberi bingkai dekoratif.

| Nama file | Tampilan yang harus diambil |
| --- | --- |
| `dashboard-overview.png` | Dashboard utama desktop |
| `mobile-dashboard.png` | Dashboard pada viewport mobile |
| `pairing-session.png` | Pairing WhatsApp QR dan Pairing Code (gunakan data dummy) |
| `bot-features.png` | Daftar fitur dan status bot |
| `automation-studio.png` | Visual Automation Studio |
| `business-center.png` | Ringkasan Business Center |
| `business-pos.png` | POS kasir dan antrean offline |
| `business-inventory.png` | Produk, HPP, dan inventori |
| `business-printer.png` | Pengaturan printer dan invoice |
| `system-settings.png` | Pengaturan sistem |
| `remote-control-internet.png` | Remote Control Internet lintas HP/jaringan |
| `qr-maker-hosting.png` | QR Maker dan status hosting gambar |
| `forward-format.png` | Contoh format forward dengan identitas pengirim/penerima dummy |

## Aturan capture

1. Buka preview aplikasi terbaru dari Google AI Studio setelah perubahan tersimpan/sinkron.
2. Jalankan aplikasi dan navigasikan ke setiap layar target. Ambil screenshot dari preview yang tampil, bukan dari desain statis.
3. Gunakan viewport desktop sekitar 1440×900 dan mobile sekitar 390×844 untuk layar responsif.
4. Gunakan akun, nomor, pesan, produk, alamat, token, QR, API key, dan data transaksi dummy. Jangan tampilkan data pribadi atau rahasia.
5. Pastikan layar tidak tertutup modal error, skeleton loading, console overlay, atau data yang terpotong.
6. Simpan dengan nama file tabel di atas. Jangan mengubah tampilan aplikasi hanya demi screenshot.
7. Setelah file masuk ke repository distribusi, periksa semua tautan gambar pada README dan pastikan setiap gambar benar-benar dapat dibuka.

## Prompt master untuk Google AI Studio

> Ambil screenshot dokumentasi dari aplikasi CUYARA Core yang sedang berjalan pada preview ini. Jangan mengubah source code, perilaku, tema, maupun data aplikasi. Navigasikan setiap layar target dan ambil screenshot PNG asli dari preview. Gunakan data dummy dan pastikan tidak ada nomor telepon, QR pairing aktif, token, PIN, API key, nama pelanggan, atau transaksi nyata yang terlihat. Simpan hasil dengan nama file yang tercantum pada tabel di dokumen CUYARA Core Screenshot Workflow, di folder assets/screenshots/ pada repository distribusi itsmecuya/CUYARA-Core. Sertakan screenshot desktop dan mobile untuk dashboard. Tambahkan screenshot Remote Control Internet, QR Maker Hosting, dan Forward Format jika panelnya tersedia. Jangan membuat mockup atau mengganti screenshot dengan gambar generatif. Jika suatu layar belum tersedia pada preview, laporkan sebagai belum dapat di-capture dan jangan membuat gambar pengganti.

## Status sinkronisasi

Sepuluh screenshot pendukung yang saat ini dipakai README sudah tersedia sebagai file lokal di `assets/screenshots/` pada repository distribusi. File tersebut berasal dari automated browser capture pada workspace sumber, bukan hasil capture Google AI Studio. Setelah capture Google AI Studio terbaru tersedia, ganti file lama dengan nama yang sama agar README otomatis menampilkan gambar terbaru; tambahkan tiga screenshot baru untuk Remote Control Internet, QR Maker Hosting, dan Forward Format. Tidak perlu lagi bergantung pada URL gambar lintas repository.
