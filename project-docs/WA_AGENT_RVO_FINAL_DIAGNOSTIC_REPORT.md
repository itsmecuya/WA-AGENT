# WA AGENT — RVO Final Diagnostic Report

## Kondisi Awal yang Dilaporkan

Log kegagalan terakhir dari pengujian live (terdokumentasi pada `project-docs/WA_AGENT_RVO_ROOT_CAUSE_REPORT.md`, `2026-12-24T17:38:46Z`):

- `diagnostic=PAYLOAD_INCOMPLETE`
- `status=INCOMPLETE_PAYLOAD`
- `source=QUOTED_PAYLOAD`
- `cacheReason=NOT_IN_CACHE`
- `cacheHit=false`
- Pesan respons: *"WhatsApp tidak menyertakan payload media lengkap pada reply View Once ini (atau pesan asli sudah tidak ada di cache lokal)."*

## Status Lingkungan Audit Saat Ini

- Server Preview berjalan pada kondisi bersih: `sessionExists=false`, tidak ada file `studio_archive.json` maupun `message_audit_cache.json` pada disk container ini.
- Tidak ada pairing WhatsApp aktif di container ini, sehingga **reproduksi live terhadap akun WhatsApp ter-pair tidak dapat dilakukan di sini** dan tidak ada klaim bahwa RVO live sekarang berhasil.

## Hasil Audit Kode Sumber

### 1. Identitas Pesan, Chat ID, dan PN/LID (`remoteJidAlt`)
- `server/messageMonitor.ts` (`inspectCacheLookup`, baris 1132–1174):
  - Indeks cache menggunakan `msg.key.id` (FIFO maks 600 pesan, TTL 6 jam).
  - Validasi chat membandingkan intersection kandidat `expectedCandidates` (`expectedRemoteJid`, `expectedRemoteJidAlt`) terhadap `entryCandidates` (`entry.remoteJid`, `entry.rawMessage?.key?.remoteJidAlt`).
  - Apabila **setidaknya salah satu sisi** (pesan asli atau pesan reply) menyertakan `remoteJidAlt`, pencocokan lintas PN (`@s.whatsapp.net`) ↔ LID (`@lid`) berhasil.
  - Apabila **tidak satu pun sisi** menyertakan `remoteJidAlt` dan satu sisi memakai `@lid` sementara sisi lain memakai `@s.whatsapp.net`, lookup mengembalikan `JID_MISMATCH` secara sengaja (tidak menebak pemetaan PN/LID tanpa bukti).
- `server/rvoService.ts` (baris 598, 670–674): Pemeriksaan cross-chat pada `quotedRef.remoteJid` dan media index juga memakai `jidsMatchChatWithAlt`.

### 2. Event Ingestion, Urutan Event, & Arsip Lokal
- `server/whatsappRuntime.ts` (baris 8058–8072):
  - Pesan non-bot yang tiba dengan `msg.message` valid melewati `markProcessedMessage(msg.key.id)` → `messageMonitor.cacheMessage(msg)` → `studioArchive.archiveMessage(msg, summary)`.
  - Pesan dengan `isBotOwnMessageId(msg.key.id)` hanya diarsipkan ke Studio dan tidak dimasukkan ke `messageMonitor.cacheMessage` (sesuai rancangan untuk balasan bot).
  - `server/studioArchive.ts` **tidak menyimpan** `mediaKey`, `directPath`, ataupun `url` mentah. Studio hanya menyimpan metadata pesan, media normal yang berhasil diunduh, atau tautan `rvoLinkedMediaId` jika RVO sudah pernah berhasil mengekstraknya.
- **Temuan celah ingestion yang mungkin terjadi di sesi nyata (`server/whatsappRuntime.ts`, baris 6964–6989)**:
  - Jika sebuah pesan View Once pertama kali tiba lewat `messages.upsert` tanpa payload (`!msg.message`, misalnya ciphertext belum siap), pesan tersebut langsung di-return pada baris 7912 sehingga tidak pernah masuk cache.
  - Saat Baileys menerima hasil dekripsi susulan melalui `messages.update`, handler untuk chat non-status (baris 6964–6989) saat ini **hanya memproses `REVOKE` dan `EDIT`**, berbeda dengan jalur `status@broadcast` (baris 7010+) yang memproses payload dekripsi susulan. Ini **tidak diubah secara spekulatif** pada turn ini karena perlu pengujian protokol live dan kehati-hatian agar tidak memperlakukan edit/update lain sebagai pesan baru.
- **Batas persistensi cache restart (`server/messageMonitor.ts`, baris 712–749)**:
  - `message_audit_cache.json` sengaja tidak menyimpan field media sensitif (`mediaKey`, `directPath`, `url`). Saat restart, `loadPersistedCache()` memulihkan `rawMessage.message` sebagai `undefined` (jika tanpa caption) atau `{ conversation: rec.summary.text }` (jika ada caption).

### 3. Akurasi `source=QUOTED_PAYLOAD` dan Bug Diagnostik yang Ditemukan & Diperbaiki
- **`source=QUOTED_PAYLOAD` akurat** untuk kasus `cacheMissReason=NOT_IN_CACHE` ketika `quotedRef.quotedMessage` memang ada tetapi hanya berisi metadata View Once tanpa `mediaKey`/`directPath`/`url`.
- **Bug nyata yang ditemukan di `server/rvoService.ts` (baris 651–660 & 740–746)**:
  - Ketika entri cache ditemukan **setelah restart** (`cacheHit=true`) dari `message_audit_cache.json` yang sudah menghapus payload media:
    - **Tanpa caption**: `cachedEntry.rawMessage.message` bernilai `undefined` → `cachedInfo` bernilai `null` → kondisi lama `if (cachedEntry && cachedInfo && ...)` tidak pernah terpenuhi → `cacheMissReason` tetap keliru bernilai **`HIT`**.
    - **Dengan caption**: `cachedEntry.rawMessage.message` menjadi `{ conversation: caption }` → `cachedInfo.unwrapped` truthy dengan `kind = null` → tidak terdeteksi sebagai `RESTART_NO_MEDIA_PAYLOAD`, lalu pada baris 741 memilih `MESSAGE_CACHE` dan keliru mengembalikan **`UNSUPPORTED_MEDIA`** alih-alih **`INCOMPLETE_PAYLOAD`**.
- **Perbaikan minimal yang diterapkan (`server/rvoService.ts`)**:
  - Mendeteksi `isRestartPersistedMediaStub` baik untuk media tanpa caption (`!cachedEntry.rawMessage?.message`) maupun media dengan caption yang kehilangan `kind`/`hasMediaPayload` (`cachedEntry.summary?.mediaKind && (!cachedInfo || (!cachedInfo.kind && !cachedInfo.hasMediaPayload))`).
  - Menetapkan `cacheMissReason = 'RESTART_NO_MEDIA_PAYLOAD'` secara jujur.
  - Melewati `cachedEntry` stub tersebut saat memilih sumber kandidat agar jatuh ke `quotedInfo` dan melaporkan `INCOMPLETE_PAYLOAD` / `PAYLOAD_INCOMPLETE` secara akurat (bukan `UNSUPPORTED_MEDIA`).
  - Menambahkan field non-sensitif `quotedHasMedia=<true|false>` pada log `INCOMPLETE_PAYLOAD`.

### 4. Distingsi Diagnostik Saat Ini
| Kondisi | `cacheMissReason` | `status` | `diagnosticStatus` |
| --- | --- | --- | --- |
| Tidak pernah di-cache / tergeser FIFO >600 | `NOT_IN_CACHE` | `INCOMPLETE_PAYLOAD` (jika ada quoted stripped) / `NOT_FOUND` | `PAYLOAD_INCOMPLETE` / `CACHE_MISS` |
| Melewati TTL 6 jam | `EXPIRED` | `NOT_FOUND` / `INCOMPLETE_PAYLOAD` | `CACHE_MISS` / `PAYLOAD_INCOMPLETE` |
| ID cocok tetapi PN/LID tidak cocok & tanpa `remoteJidAlt` | `JID_MISMATCH` | `NOT_FOUND` / `INCOMPLETE_PAYLOAD` | `MEDIA_UNAVAILABLE` / `PAYLOAD_INCOMPLETE` |
| Stub tersisa dari `message_audit_cache.json` pasca-restart | `RESTART_NO_MEDIA_PAYLOAD` | `INCOMPLETE_PAYLOAD` (jika ada quoted stripped) / `NOT_FOUND` | `PAYLOAD_INCOMPLETE` / `MEDIA_UNAVAILABLE` |
| Entri live RAM ada tapi tanpa `mediaKey`/`directPath`/`url` | `NO_MEDIA_PAYLOAD` | `INCOMPLETE_PAYLOAD` | `PAYLOAD_INCOMPLETE` |

## Akar Masalah & Batasan Teknis

1. Untuk kasus historis `cacheReason=NOT_IN_CACHE` + `cacheHit=false` + `source=QUOTED_PAYLOAD`, penyebab yang terbukti adalah **pesan View Once asli tidak ada di cache RAM proses aktif** (misalnya terkirim sebelum bot hidup/restart, tergeser batas 600 FIFO, kedaluwarsa >6 jam, atau tiba tanpa payload `msg.message`), sementara **WhatsApp hanya menyertakan metadata View Once yang sudah di-strip** di dalam `quotedMessage` pada pesan reply.
2. Pada kasus tersebut, tidak ada sumber payload media yang aman dan sah di sisi klien lokal.
3. Sesuai batasan keamanan dan kompatibilitas:
   - Tidak ada cache palsu.
   - Tidak ada rekonstruksi `mediaKey`.
   - Tidak ada bypass pembatasan View Once.
   - Profil perangkat WhatsApp `Browsers.ubuntu('Chrome')` **tidak diubah**.
   - Keenam alias RVO (`rvo`, `vv`, `vo`, `viewonce`, `readviewonce`, `rvv`) dipertahankan dan teruji.

## Hasil Pengujian Terkait RVO

- `server/rvoService.test.ts`: **PASS**
- `server/rvoCompatibility.test.ts`: **PASS** (termasuk test regresi baru untuk `RESTART_NO_MEDIA_PAYLOAD` dengan & tanpa caption, serta verifikasi tidak ada kebocoran `mediaKey=` pada log).

## File yang Berubah

- `server/rvoService.ts`
- `server/rvoCompatibility.test.ts`
