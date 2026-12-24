# CUYARA Core — Plugin Developer Guide

Dokumen ini adalah **standar resmi pengembangan plugin eksternal CUYARA Core**. Plugin eksternal dapat ditempatkan di direktori `plugins/` dan dimuat secara otomatis oleh `OpenPluginHost` saat runtime berjalan atau melalui tombol **Reload Registry / Pasang Plugin** di UI.

---

## 1. Dua Format Struktur Plugin yang Didukung

### A. Folder Plugin (`plugins/<plugin-id>/`) — Direkomendasikan
Cocok untuk plugin kompleks dengan konfigurasi JSON, helper internal (`./lib/`), dan dokumentasi.

```text
plugins/<plugin-id>/
  manifest.json   # Metadata, author, compatibility, access, configSchema, commands & permissions
  index.js        # Entrypoint ESM: export default function initPlugin(api) { ... }
  lib/            # (Opsional) Modul helper internal, di-import via './lib/helper.js'
    helper.js
  config.json     # Konfigurasi default per-plugin (terisolasi dari session & plugin lain)
  README.md       # Dokumentasi fitur, perintah & catatan keamanan
```

### B. Single-File Plugin (`plugins/<plugin-id>.js`)
Cocok untuk utilitas ringan dalam satu file ES Module. Sertakan `export const manifest = { ... }` di dalam file agar metadata, commands, dan access control terbaca otomatis.

```js
export const manifest = {
  id: 'contoh-single',
  name: 'Contoh Single File',
  displayName: 'Contoh Single-File Plugin',
  version: '1.0.0',
  author: 'Community Developer',
  description: 'Plugin satu file langsung di plugins/contoh-single.js',
  compatibility: '>=1.0.0',
  access: 'PUBLIC', // 'PUBLIC' atau 'OWNER'
  commands: ['coba'],
  permissions: ['commands:register', 'logs:write'],
};

export default function initPlugin(api) {
  api.registerCommand('coba', async ({ senderName }) => {
    return `Halo ${senderName}, ini berjalan dari single-file plugin!`;
  });
}
```

> **Catatan Migrasi Legacy CommonJS:** Plugin lama (`module.exports = { onInit, onCommand, onEvent }`) masih dijalankan melalui *Compatibility Adapter*, namun seluruh plugin baru wajib memakai **ES Module (`export default function initPlugin(api)`)**.

---

## 2. Schema `manifest.json` Resmi

| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `id` | `string` | Ya | ID unik lowercase (`^[a-z0-9][a-z0-9-_]*$`) |
| `name` | `string` | Ya | Nama singkat plugin |
| `displayName` | `string` | Opsional | Nama tampilan lengkap di UI Plugin Manager |
| `version` | `string` | Ya | Versi semver, mis. `1.0.0` |
| `author` / `developer` | `string` | Ya | Nama pembuat plugin |
| `description` | `string` | Ya | Ringkasan fungsi plugin |
| `compatibility` / `minCuyaraVersion` | `string` | Ya | Versi minimum CUYARA Core (`>=1.0.0` / `1.0.0`) |
| `access` | `'PUBLIC' \| 'OWNER'` | Opsional | `OWNER` membatasi perintah plugin hanya untuk owner/bot; default `PUBLIC` (tetap tunduk pada mode global `SELF`/`PUBLIC`) |
| `dependencies` | `string[]` | Opsional | Array ID plugin prasyarat sebelum plugin diaktifkan |
| `commands` | `string[]` | Ya | Daftar command tanpa prefix, mis. `["halo", "cek"]` |
| `permissions` | `string[]` | Ya | `commands:register`, `logs:write`, `storage:plugin`, `messages:send` |
| `configSchema` | `Record<string, object>` | Opsional | Definisi schema form konfigurasi UI (`type`, `label`, `default`, `description`) |
| `entry` | `string` | Opsional | Entrypoint script (default `index.js`) |

Contoh `configSchema`:
```json
{
  "configSchema": {
    "replyPrefix": {
      "type": "string",
      "label": "Prefix Balasan",
      "default": "[INFO]",
      "description": "Teks awalan sebelum hasil perintah dikirim."
    },
    "maxItems": {
      "type": "number",
      "label": "Batas Item",
      "default": 5
    }
  }
}
```

---

## 3. Kontrak Plugin API (`api`)

```js
export default function initPlugin(api) {
  // 1. Baca config.json plugin
  const cfg = api.getConfig();

  // 2. Daftarkan perintah WhatsApp (. # ! /)
  //    Handler wajib selalu mengembalikan string / object hasil atau melempar Error jelas.
  api.registerCommand('contoh', async ({ argsText, senderName, senderPhone, isOwner, source }) => {
    api.log('INFO', `Menjalankan #contoh dari ${senderName} (${source})`);
    return `Hasil untuk ${senderName}: ${argsText || 'kosong'}`;
  });

  // 3. Daftarkan hook event ('message:incoming' / 'incoming_message', 'story_detected')
  const unsubscribe = api.onEvent('message:incoming', async (ctx) => {
    if (ctx.text && String(ctx.text).toLowerCase().includes('cek')) {
      api.log('INFO', `Event terdeteksi (${ctx.contentType || 'text'})`);
    }
  });

  // 4. Storage aman khusus plugin (data/plugin-storage/<plugin-id>/)
  const state = api.storage.readJson('counter.json', { hits: 0 });
  api.storage.writeJson('counter.json', { hits: state.hits + 1 });

  // 5. Status runtime aman (tanpa kredensial/auth)
  const botStatus = api.getBotStatus();
  api.log('INFO', `Plugin aktif pada CUYARA v${api.coreVersion} (${botStatus.connectionState})`);

  // 6. Cleanup otomatis saat disable, reload, atau delete
  api.onDispose(() => {
    unsubscribe();
  });
}
```

---

## 4. Isolasi Error, Access Control & Keamanan

1. **Validasi Static & Sandbox Check**: Plugin diperiksa AST/regex dan kontrak ekspornya sebelum diaktifkan (`child_process`, `fs`, `process.env`, `eval`, `Function`, `../` traversal, serta akses `auth_info_baileys` / `creds.json` otomatis ditolak).
2. **Import Helper Internal**: Folder plugin hanya boleh mengimpor modul relatif ke dalam folder plugin itu sendiri (misal `import { helper } from './lib/helper.js'`). Import keluar direktori (`../`) diblokir.
3. **Boundary Error Per-Plugin**: Setiap handler command dan listener event dijalankan di dalam `try/catch` terisolasi. Error dicatat di log plugin (`recentLogs`) dan registry tanpa mematikan Baileys socket atau merusak plugin lain.
4. **Access Control**:
   - Mode global bot **SELF / PUBLIC** selalu dievaluasi lebih dahulu (`SELF` = hanya owner/perangkat tertaut yang aktif yang bisa menjalankan perintah).
   - Jika global mode `PUBLIC` dan plugin memiliki `"access": "OWNER"`, perintah plugin tetap hanya bisa dijalankan oleh owner/nomor bot.
5. **Protected Core Commands**: Plugin tidak boleh menimpa command inti CUYARA (`menu`, `status`, `set`, `self`, `public`, `prioritas`, `tujuan`, `s`, `sticker`, `sa`, `stickeraudio`, `qr`, `pdf`, dll.).

---

## 5. Prompt Template untuk Claude AI (Siap Copy-Paste)

Gunakan prompt di bawah ini saat meminta AI membuat plugin baru untuk CUYARA Core agar hasilnya langsung kompatibel:

```text
Buatkan plugin untuk WhatsApp Bot CUYARA Core dengan standar resmi berikut:

1. Gunakan format ES Module (ESM) murni:
   - Untuk single-file plugin (`plugins/<id>.js`), export `manifest` dan `export default function initPlugin(api)`.
   - Untuk folder plugin (`plugins/<id>/`), sediakan `manifest.json`, `config.json`, dan `index.js` dengan `export default function initPlugin(api)`.
2. Metadata wajib pada manifest:
   - `id` (lowercase-dash), `name`, `displayName`, `version` ("1.0.0"), `author`, `description`, `compatibility` (">=1.0.0"), `access` ("PUBLIC" atau "OWNER"), `commands` (tanpa prefix, hindari command inti: menu, status, set, self, public, prioritas, tujuan, s, sa, qr, pdf), `permissions` (["commands:register", "logs:write", "storage:plugin"]), dan opsional `configSchema`.
3. API yang tersedia pada objek `api`:
   - `api.getConfig()` -> membaca config plugin
   - `api.registerCommand(cmd, async ({ argsText, senderName, senderPhone, isOwner, source }) => string)` -> mengembalikan balasan teks WhatsApp
   - `api.onEvent('message:incoming' | 'story_detected', async (ctx) => void)` -> mengembalikan fungsi `unsubscribe`
   - `api.storage.readJson(file, fallback)` / `api.storage.writeJson(file, data)` -> menyimpan data JSON terisolasi
   - `api.log('INFO' | 'WARN' | 'ERROR' | 'SUCCESS', message)`
   - `api.getBotStatus()` -> status koneksi aman tanpa kredensial
   - `api.onDispose(() => { ... })` -> bersihkan listener/timer saat plugin dimatikan
4. LARANGAN KEAMANAN KETAT:
   - JANGAN mengimpor `fs`, `child_process`, `os`, `net`, `http`, `https`, `worker_threads`, atau path `../`.
   - JANGAN memakai `eval`, `new Function`, atau mengakses `process.env` / `auth_info_baileys` / `creds.json`.
   - Jika butuh helper internal di folder plugin, taruh di `./lib/*.js` dan impor dengan `./lib/namafile.js`.

Tujuan plugin yang saya inginkan:
[TULIS DESKRIPSI FITUR PLUGIN DI SINI]
```
