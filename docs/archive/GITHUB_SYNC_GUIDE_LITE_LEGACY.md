> **ARCHIVED LEGACY DOCUMENT (`CUYARA Lite` Era):** Dokumen ini adalah arsip historis untuk `SC-CUYARA-Lite` (`v1.2.0`) dan **TIDAK BERLAKU** untuk CUYARA Core (`com.cuyara.core`). Untuk panduan signing & distribusi aktif CUYARA Core, lihat [`docs/ANDROID-RELEASE-SIGNING.md`](../ANDROID-RELEASE-SIGNING.md) dan [`docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`](../migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md).

# Panduan Sinkronisasi GitHub & Build APK Release — CUYARA LITE (Arsip)

Dokumen ini memandu proses backup/push source code **CUYARA LITE** ke repository GitHub:
- **Repository**: `https://github.com/itsmecuya/SC-CUYARA-Lite`
- **Branch**: `main`

> **Catatan Jujur:** Workspace hasil export/import mungkin tidak memiliki folder `.git`. Jangan pernah berasumsi perubahan sudah masuk ke GitHub sebelum menjalankan `git push` dan memverifikasinya langsung di halaman repository GitHub Anda.

---

## 1. Pemeriksaan Keamanan Sebelum Push

Pastikan file sensitif **tidak ikut ter-commit** ke Git:
- File `.env` (berisi password/secret produksi)
- Folder `data/`, `downloads/`, `auth_info_baileys/` (berisi sesi WhatsApp & database user)
- File keystore Android (`*.jks`, `*.keystore`, `android/keystore.properties`)

File `.gitignore` bawaan proyek sudah mengecualikan seluruh file/folder tersebut. Tetap cek ulang dengan `git status` sebelum menjalankan `git commit`.

---

## 2. Langkah Push Workspace ke GitHub (Branch `main`)

Jalankan di terminal pada direktori root proyek Anda:

```bash
# 1. Jika folder .git belum ada, inisialisasi Git
git init
git branch -M main

# 2. Hubungkan ke repository GitHub SC-CUYARA-Lite
git remote add origin https://github.com/itsmecuya/SC-CUYARA-Lite.git
# (Jika origin sudah ada, perbarui dengan: git remote set-url origin https://github.com/itsmecuya/SC-CUYARA-Lite.git)

# 3. Tarik riwayat remote lebih dulu bila repo GitHub sudah berisi commit sebelumnya
git fetch origin main
# Opsional bila ingin mempertahankan histori lama: git reset --soft origin/main

# 4. Periksa daftar file yang akan masuk commit (WAJIB cek tidak ada .env, data/, *.jks)
git status

# 5. Stage semua perubahan, commit, dan push ke branch main
git add .
git status
git commit -m "Release v1.2.0: isolasi multi-user, hard auth/WS, APK CI, dan panduan rilis"
git push -u origin main
```

Jika remote `main` memiliki histori berbeda dan Anda sengaja ingin menjadikan source code lokal terbaru sebagai isi `main`:
```bash
git push -u origin main --force-with-lease
```
*(Gunakan `--force-with-lease` hanya setelah memastikan tidak menimpa commit penting milik orang lain.)*

---

## 3. Mengaktifkan Build APK Release Otomatis di GitHub Actions

Workflow `.github/workflows/ci-build.yml` berjalan otomatis setiap `git push` ke `main` dan menghasilkan dua jenis APK di tab **Actions -> Artifacts**:
1. **`cuyara-lite-debug-apk`** — selalu dibangun otomatis untuk pengujian cepat.
2. **`cuyara-lite-release-apk`** — dibangun pada setiap run, dan **otomatis tertandatangani (Release Signed APK)** bila GitHub Secrets berikut diisi.

### A. Membuat Keystore Android Release (Sekali Saja di Laptop/PC)

```bash
keytool -genkeypair -v \
  -keystore cuyara-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias cuyara-release

# Ubah file .jks ke Base64 satu baris untuk GitHub Secret:
base64 -w 0 cuyara-release.jks > cuyara-release.b64
```
Simpan `cuyara-release.jks` dan passwordnya di tempat pribadi yang aman (**jangan di-commit ke Git**).

### B. Mengisi Secrets & Variables di GitHub Repository

Buka **GitHub Repo -> Settings -> Secrets and variables -> Actions**:

**Repository Secrets (untuk signing APK Release):**
- `CUYARA_KEYSTORE_BASE64`: isi teks satu baris dari `cuyara-release.b64`
- `CUYARA_STORE_PASSWORD`: password keystore Anda
- `CUYARA_KEY_ALIAS`: `cuyara-release` (sesuai alias saat `keytool`)
- `CUYARA_KEY_PASSWORD`: password key alias Anda

**Repository Variables (opsional, agar APK otomatis mengarah ke domain VPS Anda):**
- `CUYARA_BACKEND_URL`: contoh `https://bot.domain-anda.com`
  *(Jika tidak diisi di build, pengguna APK tetap bisa mengisi URL server HTTPS langsung di layar login APK lewat panel **Server URL (APK / Remote)**).*

---

## 4. Memastikan Build Berhasil di GitHub

1. Buka tab **Actions** di `https://github.com/itsmecuya/SC-CUYARA-Lite`.
2. Pastikan job **Web Build, Tests & Asset Bundle** dan **Build Android Debug & Release APK** berstatus hijau (`Success`).
3. Unduh artifact `cuyara-lite-release-apk` atau `cuyara-lite-debug-apk`, ekstrak `.apk`, lalu pasang dan uji langsung di perangkat Android.
