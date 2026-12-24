export interface DependencyDocGroup {
  id:
    | 'frontend'
    | 'android-native'
    | 'nodejs-runtime'
    | 'baileys-runtime'
    | 'optional';
  titleId: string;
  titleEn: string;
  summaryId: string;
  summaryEn: string;
  items: Array<{
    name: string;
    role: string;
    notes: string;
  }>;
}

export const DEPENDENCY_GROUPS: DependencyDocGroup[] = [
  {
    id: 'frontend',
    titleId: '1. Frontend / UI Dependencies',
    titleEn: '1. Frontend / UI Dependencies',
    summaryId:
      'Dependency antarmuka React + Tailwind yang disajikan langsung oleh server Express lokal (127.0.0.1) ke WebView tanpa menyertakan Baileys di sisi client.',
    summaryEn:
      'React + Tailwind UI dependencies served directly from the on-device Express server (127.0.0.1) into Android WebView without bundling Baileys on the client.',
    items: [
      {
        name: 'react & react-dom (^19.0.1)',
        role: 'UI Component Rendering',
        notes: 'Antarmuka kontrol lokal untuk pairing QR/Code, Multi-Bot, Studio, dan Store.',
      },
      {
        name: 'lucide-react (^0.546.0)',
        role: 'Vector Icons',
        notes: 'Ikon UI status, pairing, kontak, dan log.',
      },
      {
        name: 'motion (^12.23.24)',
        role: 'UI Transitions',
        notes: 'Transisi halus dan SplashGate (menghormati prefers-reduced-motion).',
      },
      {
        name: 'tailwindcss & @tailwindcss/vite (^4.3.3)',
        role: 'Styling System',
        notes: 'Tema Obsidian Emerald Core (#030303 / #0D0D12 / #9333EA / #A855F7).',
      },
      {
        name: 'vite & typescript',
        role: 'Frontend Build Tooling',
        notes: 'Kompilasi SPA statis ke dist/ lalu disinkronkan ke assets/web/ APK.',
      },
    ],
  },
  {
    id: 'android-native',
    titleId: '2. Android Native Dependencies',
    titleEn: '2. Android Native Dependencies',
    summaryId:
      'Komponen Kotlin/Android untuk meng-host ForegroundService, menjaga koneksi jaringan, rendering Bitmap native, dan melindungi sesi auth lokal.',
    summaryEn:
      'Kotlin/Android components hosting ForegroundService, network recovery hooks, native Bitmap rendering, and local auth directory isolation.',
    items: [
      {
        name: 'androidx.core / BotForegroundService (dataSync)',
        role: 'Background Execution Stability',
        notes: 'Menjalankan Embedded Node.js host langsung di HP dengan penanganan onTimeout Android 15+ yang aman.',
      },
      {
        name: 'androidx.webkit:webkit & NetworkSecurityConfig (127.0.0.1)',
        role: 'Loopback WebView Integration',
        notes: 'Memuat UI dari http://127.0.0.1:<port>/ dengan proteksi x-cuyara-local-token per proses.',
      },
      {
        name: 'Android Bitmap / Canvas / ImageDecoder',
        role: 'Native Graphics & Sticker Rendering',
        notes: 'Menggantikan ImageMagick untuk #brat, #bratvideo, #toimg, QR logo composite, & normalisasi gambar PDF.',
      },
    ],
  },
  {
    id: 'nodejs-runtime',
    titleId: '3. On-Device Node.js Runtime Dependencies',
    titleEn: '3. On-Device Node.js Runtime Dependencies',
    summaryId:
      'Engine Node.js tertanam langsung di APK Android (arm64-v8a) — tanpa VPS, tanpa sewa panel, dan tanpa Termux.',
    summaryEn:
      'Embedded Node.js runtime packaged inside the ARM64 Android APK — zero VPS, zero panel rental, and zero Termux.',
    items: [
      {
        name: 'Javet (com.caoccao.javet:javet-node-android:6.0.4)',
        role: 'Embedded Node.js Engine in APK',
        notes: 'Menjalankan server-bundle.cjs (Express + WebSocket + MultiBotManager) secara in-process pada arm64-v8a (16 KB ELF aligned).',
      },
      {
        name: 'AndroidNativeMediaBridge (__cuyaraAndroidHost)',
        role: 'Node ↔ Kotlin Native Media Bridge',
        notes: 'Mengekspos FFmpegKit async runner dan Android Bitmap Canvas ke runtime Node.js.',
      },
    ],
  },
  {
    id: 'baileys-runtime',
    titleId: '4. Baileys & Media Engine Dependencies',
    titleEn: '4. Baileys & Media Engine Dependencies',
    summaryId:
      'Seluruh protokol WhatsApp Multi-Device dan utilitas media berjalan mandiri di dalam bundle runtime Node.js.',
    summaryEn:
      'Full WhatsApp Multi-Device protocol and media utilities running self-contained inside the Node.js runtime bundle.',
    items: [
      {
        name: '@whiskeysockets/baileys (7.0.2)',
        role: 'WhatsApp Multi-Device Protocol',
        notes: 'Mendukung QR Pairing, Pairing Code 8 digit, Multi-Bot, @lid resolution, dan 9 channel @newsletter.',
      },
      {
        name: 'dev.ffmpegkit-maintained:ffmpeg-kit-full (8.1.9)',
        role: 'On-Device FFmpeg & FFprobe (LGPL)',
        notes: 'Menangani #s/#sticker WebP (statis/animasi), #toimg fallback, voice note OGG Opus, dan probing media lokal.',
      },
      {
        name: 'qrcode, pdf-lib, jszip, @xmldom/xmldom, read-excel-file, express, ws, pino',
        role: 'Pure-JS Tools & Control Server',
        notes: 'QR Maker (#qr), PDF Maker (gambar/DOCX/XLSX), dan Plugin Sandbox (vm).',
      },
    ],
  },
  {
    id: 'optional',
    titleId: '5. Optional & Legacy VPS Compatibility',
    titleEn: '5. Optional & Legacy VPS Compatibility',
    summaryId:
      'Kode server tetap mendukung mode deployment VPS Linux multi-user bila sewaktu-waktu dibutuhkan sebagai hub jarak jauh.',
    summaryEn:
      'The backend remains compatible with Linux VPS multi-user hosting if an optional remote deployment is desired.',
    items: [
      {
        name: 'CUYARA_REQUIRE_AUTH=true (VPS Multi-User Mode)',
        role: 'Remote Account Login Gate',
        notes: 'Aktif otomatis di server VPS produksi; dinonaktifkan secara aman pada runtime lokal HP Android.',
      },
      {
        name: 'LibreOffice soffice (khusus VPS Linux)',
        role: 'Legacy .doc Conversion',
        notes: 'Opsional di server Linux untuk konversi .doc biner lawas (.docx & .xlsx sudah didukung penuh di Android).',
      },
    ],
  },
];

export const NEXT_ANDROID_STEPS = [
  {
    step: '1. Unduh & Pasang APK WA AGENT',
    detail:
      'Instal APK arm64-v8a dari GitHub Actions build. Tidak memerlukan VPS, panel hosting, domain, atau Termux.',
  },
  {
    step: '2. Beri Izin Notifikasi & Baterai Bebas Batas',
    detail:
      'Aktifkan izin notifikasi & pengabaian penghematan baterai agar BotForegroundService tahan layar mati pada MIUI/HyperOS/ColorOS/OneUI.',
  },
  {
    step: '3. Pairing WhatsApp Langsung di HP',
    detail:
      'Buka tab Pairing & Session lalu pindai QR Code atau minta 8-digit Pairing Code langsung dari nomor Anda.',
  },
  {
    step: '4. Uji Stiker, Anti-Delete, View Once & Multi-Bot',
    detail:
      'Pastikan pesan masuk/keluar, #s/#toimg/#brat, QR/PDF tools, dan auto-reconnect jaringan berfungsi stabil di perangkat Anda.',
  },
];
