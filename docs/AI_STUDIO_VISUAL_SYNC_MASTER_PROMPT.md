# MASTER PROMPT — CUYARA Core Visual Documentation Sync

Jalankan prompt ini di Google AI Studio pada project CUYARA Core yang preview-nya sudah menampilkan versi aplikasi terbaru.

## Tujuan
Ambil screenshot PNG asli secara otomatis dari aplikasi CUYARA Core yang sedang berjalan pada preview Google AI Studio, lalu sinkronkan hasilnya ke repository distribusi itsmecuya/CUYARA-Core. Ini adalah pekerjaan dokumentasi visual saja.

## Batasan wajib
1. Jangan mengubah, memformat ulang, menghapus, atau membuat perubahan apa pun pada source code, UI, backend, Android, konfigurasi keamanan, workflow CI, dependency, maupun konfigurasi build.
2. Jangan menaikkan versionName/versionCode, membuat tag/release, membangun APK, atau mengubah status rilis.
3. Jangan membuat gambar pengganti dengan AI image generation, SVG, HTML mockup, Figma, atau ilustrasi. Setiap file yang disebut screenshot harus benar-benar diambil dari preview aplikasi yang sedang berjalan.
4. Jangan menampilkan data pribadi atau rahasia. Gunakan hanya data dummy: nomor telepon dummy, chat dummy, produk dummy, transaksi dummy, dan akun dummy. Jangan tampilkan QR pairing aktif, pairing code valid, token, PIN, API key, kredensial, atau informasi pelanggan nyata.
5. Jangan mengklaim screenshot berhasil jika alat/browser preview tidak menyediakan kemampuan capture atau jika file tidak dapat disimpan. Dalam kondisi itu, laporkan dengan jelas bagian yang gagal dan jangan membuat gambar pengganti.
6. Repository tujuan wajib itsmecuya/CUYARA-Core (distribution), bukan itsmecuya/SC-CUYARA-Core (source/development).
7. Pertahankan atribusi pencipta/developer: SURYA ALFARIZKY (@ITSME.CUYA).

## A. Periksa kondisi sebelum capture
- Pastikan project dan preview yang aktif adalah CUYARA Core versi terbaru yang sudah disinkronkan.
- Pastikan aplikasi benar-benar selesai dimuat dan setiap layar yang akan diambil dapat dibuka.
- Periksa apakah integrasi GitHub tersedia dan akun memiliki akses tulis ke repository distribusi itsmecuya/CUYARA-Core.
- Jangan mengasumsikan akses GitHub atau browser automation tersedia jika tidak terlihat pada tool/session.

## B. Ambil screenshot PNG asli
Gunakan kemampuan screenshot/capture browser yang tersedia di lingkungan Google AI Studio. Ambil screenshot pada preview aktual, tanpa memodifikasi tampilan aplikasi. Gunakan ukuran viewport:
- Desktop: sekitar 1440 × 900.
- Mobile: sekitar 390 × 844.

Ambil layar berikut. Jika ada layar yang belum tersedia pada preview, catat sebagai NOT CAPTURED; jangan mengarang.

| File | Layar |
| --- | --- |
| dashboard-overview.png | Dashboard utama desktop |
| mobile-dashboard.png | Dashboard utama mobile |
| pairing-session.png | Panel pairing WhatsApp dengan data dummy; sensor/sembunyikan QR dan kode pairing aktif |
| bot-features.png | Daftar fitur dan status bot |
| automation-studio.png | Visual Automation Studio |
| business-center.png | Ringkasan Business Center |
| business-pos.png | POS kasir dan antrean offline dengan data dummy |
| business-inventory.png | Produk, HPP, dan inventori dummy |
| business-printer.png | Pengaturan printer dan invoice; jangan tampilkan alamat/perangkat pribadi |
| system-settings.png | Pengaturan sistem; sembunyikan secret dan identifier sensitif |
| remote-control-internet.png | Panel Remote Control Internet, status relay dan hak akses; sensor pairing code/token |
| qr-maker-hosting.png | QR Maker dan hasil hosting gambar; gunakan gambar dummy |
| forward-format.png | Contoh format WhatsApp forward dengan pengirim/penerima dummy |

Untuk setiap gambar:
- PNG asli, jelas, tidak blur, tidak terpotong, tanpa console/error overlay.
- Hindari skeleton/loading state dan dialog yang tidak relevan.
- Jangan menambahkan watermark, bingkai dekoratif, atau teks promosi.
- Periksa ulang secara visual bahwa tidak ada rahasia atau data pribadi.

## C. Sinkronkan ke repository distribusi
Simpan file pada path berikut di branch default repository itsmecuya/CUYARA-Core:
- assets/screenshots/dashboard-overview.png
- assets/screenshots/mobile-dashboard.png
- assets/screenshots/pairing-session.png
- assets/screenshots/bot-features.png
- assets/screenshots/automation-studio.png
- assets/screenshots/business-center.png
- assets/screenshots/business-pos.png
- assets/screenshots/business-inventory.png
- assets/screenshots/business-printer.png
- assets/screenshots/system-settings.png
- assets/screenshots/remote-control-internet.png
- assets/screenshots/qr-maker-hosting.png
- assets/screenshots/forward-format.png

Ganti file lama hanya jika screenshot baru benar-benar berhasil diambil dan lolos pemeriksaan privasi. Jangan menghapus gambar lama untuk layar yang gagal di-capture. Gunakan commit message:
docs(screenshots): refresh CUYARA Core AI Studio preview captures

Jika tidak ada integrasi GitHub yang bisa menulis file PNG, simpan hasil capture sebagai file yang dapat diekspor dan berikan daftar path serta instruksi sinkronisasi manual. Jangan mengklaim sudah commit.

## D. Verifikasi README
Setelah file tersedia di repository:
- Pastikan seluruh referensi gambar pada README.md menunjuk ke file lokal assets/screenshots/...
- Tambahkan tiga gambar baru (Remote Control Internet, QR Maker Hosting, Forward Format) ke galeri hanya jika file terkait sudah ada.
- Jangan membuat link gambar ke file yang belum tersedia.
- Pertahankan deskripsi fitur dan catatan keamanan yang sudah ada.
- Jangan mengubah CHANGELOG.md, versi, atau status release dalam pekerjaan screenshot ini.

## E. Laporan akhir wajib
Laporkan secara eksplisit:
1. Preview/project yang digunakan dan apakah benar-benar berhasil diakses.
2. Jumlah screenshot yang berhasil diambil dari 13 target.
3. Daftar file yang berhasil dibuat dan yang gagal.
4. Konfirmasi bahwa setiap gambar berasal dari preview Google AI Studio (atau jelaskan bila tidak dapat diverifikasi).
5. Apakah file berhasil disinkronkan ke itsmecuya/CUYARA-Core; sertakan commit SHA jika ada.
6. Apakah README diperbarui dan semua referensi gambar diverifikasi.
7. Konfirmasi bahwa source code, APK, versi, tag, dan release tidak diubah.

Mulai dengan memeriksa kemampuan preview capture dan akses repository. Jangan mengarang hasil. Lakukan capture dan sinkronisasi hanya untuk file yang benar-benar berhasil dibuat dan diverifikasi.
