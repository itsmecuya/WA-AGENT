# WA AGENT — Studio Latest Message Position UX Report

## Ringkasan Eksekutif

Perilaku posisi percakapan di **Studio Inbox** (`src/components/StudioInboxView.tsx`) telah diperbaiki agar mengikuti standar aplikasi chat modern seperti WhatsApp, tanpa mengubah urutan data backend yang sudah benar.

Urutan backend (`server/studioArchive.ts` `getMessages`) sudah kronologis ascending (pesan tertua di atas, pesan terbaru di bawah) dengan strict tuple cursor pagination `(timestampMs, messageId)`. Masalah sebelumnya murni berada di layer rendering, lifecycle scroll, height containment CSS, dan ketiadaan sinkronisasi pesan baru secara live untuk percakapan aktif.

## Akar Masalah Sebelum Perbaikan

1. **Tidak ada initial scroll-to-bottom** — Saat membuka atau berpindah kontak, `messagesContainerRef` tetap berada di `scrollTop = 0` (pesan tertua dalam halaman).
2. **Height containment tidak dibatasi** — Panel percakapan menggunakan `min-h-[480px]` tanpa `min-h-0 overflow-hidden`, sehingga daftar pesan dapat mendorong tinggi halaman luar alih-alih menggulir secara internal pada desktop maupun mobile.
3. **Timing scroll pagination rapuh** — Pengukuran `scrollHeight` dan `scrollTop` diambil sebelum `await` dan dikoreksi lewat `requestAnimationFrame` terpisah dari siklus commit DOM React.
4. **Tidak ada pelacakan posisi bawah & tombol "Pesan Terbaru"** — Tidak ada listener `onScroll`, tidak ada status `isNearBottom`, tidak ada indikator pesan baru ketika pengguna membaca riwayat lama, dan tidak ada pengamanan terhadap pergeseran tinggi akibat media (`<img>`/`<video>`).
5. **Tidak ada live merge & deduplikasi menyeluruh** — Tidak ada mekanisme polling ringan untuk pesan baru di chat aktif dan deduplikasi sebelumnya hanya mengandalkan `Set(id)` tanpa fallback `(chatId, messageId)` atau pengurutan deterministik.

## Perubahan yang Diimplementasikan

### 1. Helper Murni Scroll & Deduplikasi (`src/core/studioChatScroll.ts`)
- `compareStudioMessages` — Mengurutkan ascending berdasarkan `(timestampMs, messageId, id)`, selaras dengan urutan backend.
- `mergeStudioMessages` — Menggabungkan hasil pagination dan live update tanpa duplikasi (cek `id` dan fallback `${chatId}::${messageId}`), mempertahankan metadata yang lebih baru (edit, revoke, reaction, media availability), dan menjaga urutan kronologis.
- `areStudioMessageListsEqual` — Menghindari re-render React yang tidak perlu ketika polling tidak membawa perubahan.
- `isNearScrollBottom` — Mengukur jarak dari bawah (`threshold = 120px`) untuk membedakan pengguna di dekat pesan terbaru vs pengguna sedang membaca pesan lama.
- `computePrependedScrollTop` — Menghitung offset `scrollTop` baru (`prevScrollTop + max(0, nextScrollHeight - prevScrollHeight)`) saat pesan lama ditambahkan di atas.
- `countNewTrailingMessages` — Menghitung hanya pesan baru yang lebih baru dari pesan terakhir yang sudah tampil (pesan lama hasil pagination tidak pernah menaikkan badge unread).

### 2. Perbaikan Komponen (`src/components/StudioInboxView.tsx`)
- **Initial positioning & switch kontak**: Menggunakan `useLayoutEffect` berbasis state/DOM commit (tanpa `setTimeout` arbitrer) dengan `scrollIntentRef` (`INIT_BOTTOM` | `PREPEND_PRESERVE` | `STICK_BOTTOM` | `NONE`). Saat berpindah kontak, pesan, cursor, error media, dan counter pesan baru langsung di-reset; respons request lama diabaikan menggunakan `chatEpochRef` dan `msgReqIdRef`.
- **Bounding viewport desktop & mobile**: Split pane diubah ke `h-[calc(100dvh-15rem)] min-h-[420px] sm:h-[calc(100dvh-13.5rem)] lg:h-[calc(100dvh-12rem)] lg:min-h-[520px] lg:max-h-[840px]`, serta `min-h-0 overflow-hidden` pada kedua `<section>`, dan `overscroll-contain` pada container stream pesan agar scroll terisolasi dengan baik di atas navigasi bawah mobile maupun pada desktop.
- **Sticky bottom hanya saat dekat bawah**: Saat pengguna berada dekat bawah (`<= 120px`), pesan baru yang masuk melalui polling aktif (setiap 4 detik saat tab terlihat dan tidak sedang loading pagination) otomatis menggulir ke bawah. Saat pengguna membaca pesan lama, scroll tidak dipaksa turun.
- **Indikator & tombol "Pesan Terbaru"**: Tombol mengambang muncul ketika pengguna menjauh dari bawah (`showJumpToLatest || unreadNewCount > 0`). Menampilkan jumlah pesan baru (`Pesan Terbaru (N)` / `Latest Messages (N)`) dengan warna primary saat ada pesan baru, dan menggulir ke bawah saat ditekan.
- **Pagination tanpa lompatan & anti-duplikasi**: `isLoadingOlderRef` mencegah double-click concurrent pagination; snapshot `scrollHeight`/`scrollTop` diambil langsung dari DOM sebelum commit `PREPEND_PRESERVE`, lalu dikoreksi secara sinkron di `useLayoutEffect`.
- **Media lazy-load & resize safety**: `ResizeObserver` pada wrapper konten pesan serta `onLoad` pada `<img>` (foto/stiker) dan `onLoadedMetadata` pada `<video>` menjaga pin ke bawah hanya selama `initialPinActiveRef` atau `isNearBottomRef` aktif. Interaksi scroll ke atas (`onWheel` deltaY < 0 / `onTouchMove` / `onScroll` jauh dari bawah) langsung mematikan pin otomatis agar pengguna tidak pernah ditarik paksa ke bawah.
- **Read-only tetap terjaga**: Studio tetap tidak pernah mengirim read receipt ke WhatsApp dan tidak menambahkan composer pesan keluar.

## Pengujian

- Unit test baru: `src/core/studioChatScroll.test.ts` (**6/6 PASS**):
  - Urutan kronologis dan deduplikasi `id` + `chatId::messageId`.
  - Determinisme pada timestamp identik saat pagination dan live event tumpang tindih.
  - Deteksi `isNearScrollBottom`.
  - Preservasi anchor `computePrependedScrollTop`.
  - Penghitungan `countNewTrailingMessages` (mengabaikan pesan lama hasil pagination).
  - Deteksi perubahan metadata via `areStudioMessageListsEqual`.
- Regression backend pagination (`server/studioMediaArchive.test.ts` — timestamp-tie cursor pagination): **PASS**.
- TypeScript check (`tsc --noEmit`): **PASS**.
- Production build (`vite build`): **PASS**.

## Keterbatasan

- Runtime Preview saat audit ini dalam kondisi bersih (`sessionExists=false`, `totalMessages=0`), sehingga pengujian visual dengan data arsip WhatsApp nyata (multi-ratus pesan & foto/video live) belum dijalankan terhadap akun ter-pair di lingkungan ini.
- Demo Preview dan unit test digunakan untuk memverifikasi perilaku logika; pengujian manual di perangkat fisik mobile Safari/Chrome dengan percakapan nyata tetap disarankan saat sesi WhatsApp aktif.

## File yang Berubah

- `src/core/studioChatScroll.ts` (baru)
- `src/core/studioChatScroll.test.ts` (baru)
- `src/components/StudioInboxView.tsx`
