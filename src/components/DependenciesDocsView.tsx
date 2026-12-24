import React, { useEffect, useState } from 'react';
import type { AutoReadStoryConfig } from '../core/autoReadStoryTypes';
import { AUTOREADSTORY_SOURCE_REPO } from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import { DEPENDENCY_GROUPS, NEXT_ANDROID_STEPS } from '../core/dependencyDocs';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  AlertTriangle,
  BookOpen,
  Cable,
  Package,
  Cpu,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';

interface DependenciesDocsViewProps {
  config: AutoReadStoryConfig;
  isMock?: boolean;
}

const BRIDGE_METHODS: Array<{ method: string; direction: string; summary: string }> = [
  {
    method: 'startBot(): Promise<void>',
    direction: 'UI → Android Runtime',
    summary: 'Memulai service Node.js + Baileys di perangkat Android.',
  },
  {
    method: 'stopBot(): Promise<void>',
    direction: 'UI → Android Runtime',
    summary: 'Menghentikan bot tanpa menghapus folder sesi auth.',
  },
  {
    method: 'reconnectBot(): Promise<void>',
    direction: 'UI → Android Runtime',
    summary: 'Memuat ulang koneksi socket dengan auth tersimpan.',
  },
  {
    method: 'requestPairingCode(phoneNumber): Promise<string>',
    direction: 'UI → Android Runtime',
    summary: 'Meminta 8-digit pairing code Baileys untuk nomor target.',
  },
  {
    method: 'receiveQr(listener)',
    direction: 'Android Runtime → UI',
    summary: 'Mendorong payload QR Baileys ke UI untuk dirender.',
  },
  {
    method: 'receiveConnectionStatus(listener)',
    direction: 'Android Runtime → UI',
    summary: 'Mengalirkan perubahan status & info runtime real-time.',
  },
  {
    method: 'receiveBotLog(listener)',
    direction: 'Android Runtime → UI',
    summary: 'Mengalirkan log aktivitas & error (tanpa credential).',
  },
  {
    method: 'updateBotConfig(patch) / getBotConfig()',
    direction: 'Bidirectional',
    summary: 'Sinkronisasi seluruh flag, emoji, blacklist, whitelist, & bahasa.',
  },
  {
    method: 'getContacts() / syncContacts()',
    direction: 'Android Runtime → UI',
    summary: 'Membaca daftar kontak WhatsApp yang tersinkron (#listkontak).',
  },
  {
    method: 'getBotInfo(): Promise<BotRuntimeInfo>',
    direction: 'Android Runtime → UI',
    summary: 'Mengambil informasi nomor terhubung, status sesi, & metrik.',
  },
];

const CAPABILITY_MATRIX: Array<{
  feature: string;
  nodeBackend: string;
  androidApk: string;
}> = [
  {
    feature: 'Multi-Bot WhatsApp Socket (@whiskeysockets/baileys 7.0.2)',
    nodeBackend: 'Tersedia (Sesi & socket terisolasi di data/bots/)',
    androidApk: 'Tertanam Lokal (Javet 6.0.4 Node.js ARM64 + Express/WS 127.0.0.1 + filesDir/bot_data)',
  },
  {
    feature: 'Stiker WebP, #toimg, #brat, #bratvideo (FFmpeg + Canvas)',
    nodeBackend: 'Tersedia (FFmpeg + ImageMagick + ffprobe)',
    androidApk: 'Tersedia Lokal (FFmpegKit Full 8.1.9 + Native Android Bitmap Canvas)',
  },
  {
    feature: 'Sticker Audio & Media (#sa / #stickeraudio)',
    nodeBackend: 'Tersedia (FFmpeg + ffprobe + PNG fallback tanpa butuh ImageMagick wajib)',
    androidApk: 'Tersedia Lokal (FFmpegKit Full 8.1.9 + fallback PNG pure-Node)',
  },
  {
    feature: 'QR Maker & PDF Maker (#qr / #pdf / #topdf)',
    nodeBackend: 'Tersedia penuh (Gambar, DOCX, XLSX, TXT, CSV, MD -> PDF)',
    androidApk: 'Tersedia Lokal penuh (jszip + @xmldom/xmldom + read-excel-file + pdf-lib + qrcode langsung di runtime APK)',
  },
  {
    feature: 'Plugins Store & Open Sandbox Host (plugins/)',
    nodeBackend: 'Tersedia (vm.Script + ESM/CJS legacy adapter)',
    androidApk: 'Tersedia Lokal (validasi vm.Script in-process + ekstraksi aset plugins/)',
  },
  {
    feature: 'Android Foreground Service, Network Reconnect & Wakelock Guard',
    nodeBackend: 'Tidak berlaku di desktop/server Linux',
    androidApk: 'Tersedia Native Kotlin (BotForegroundService + ConnectivityManager + SystemReliabilityBridge)',
  },
];

export const DependenciesDocsView: React.FC<DependenciesDocsViewProps> = ({ config, isMock = false }) => {
  const lang = config.language;
  const [userGuideMd, setUserGuideMd] = useState<string>('');
  const [guideError, setGuideError] = useState<string | null>(null);

  useEffect(() => {
    if (isMock) return;
    let active = true;
    controlApiClient
      .getUserGuideDoc()
      .then((res) => {
        if (active) setUserGuideMd(res.content);
      })
      .catch((err) => {
        if (active) setGuideError(err instanceof Error ? err.message : 'Gagal memuat USER_GUIDE.md.');
      });
    return () => {
      active = false;
    };
  }, [isMock]);

  return (
    <div className="space-y-6">
      {/* Honest Android APK vs Node.js Backend Audit Matrix */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <Cpu className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
              {lang === 'id'
                ? 'Audit Kemampuan Jujur: APK Android Mandiri vs Backend Server'
                : 'Honest Capability Matrix: Standalone Android APK vs Server Backend'}
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              APK Android WA AGENT menanamkan runtime Node.js ARM64 (Javet 6.0.4) + Express/WebSocket loopback (`127.0.0.1`) + Baileys 7.0.2 + FFmpegKit Full 8.1.9 + Android Bitmap Canvas agar setiap HP menjadi host bot mandiri tanpa VPS.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Modul / Kemampuan</th>
                <th className="px-4 py-2.5 font-semibold text-[var(--md-primary)]">Backend Node.js 22 (Desktop/VPS)</th>
                <th className="px-4 py-2.5 font-semibold text-[var(--md-primary)]">APK Android Native (Javet 6.0.4 + FFmpegKit)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
              {CAPABILITY_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td className="px-4 py-2.5 font-medium text-[var(--md-on-surface)]">{row.feature}</td>
                  <td className="px-4 py-2.5 text-[var(--md-primary)]">{row.nodeBackend}</td>
                  <td className="px-4 py-2.5 text-[var(--md-on-surface-variant)]">{row.androidApk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Indonesian User Guide */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                Panduan Pengguna Lengkap (docs/USER_GUIDE.md)
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Panduan penggunaan APK Android mandiri, Multi-Bot, Priority Contacts, Auto Story, Stiker, AI, dan Plugins Store.
              </p>
            </div>
          </div>
        </div>
        {isMock ? (
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            Mode Mock aktif. Jalankan runtime lokal atau buka file <code className="font-mono text-[var(--md-primary)]">docs/USER_GUIDE.md</code> di repository untuk membaca panduan penuh.
          </p>
        ) : guideError ? (
          <p className="text-xs text-[#9F1239] dark:text-[#FB7185]">{guideError}</p>
        ) : userGuideMd ? (
          <div className="max-h-[540px] overflow-y-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-5">
            <MarkdownRenderer markdown={userGuideMd} />
          </div>
        ) : (
          <p className="text-xs text-[var(--md-on-surface-variant)]">Memuat docs/USER_GUIDE.md...</p>
        )}
      </section>

      {/* Architecture & CommonJS/ESM Compatibility Banner */}
      <section className="rounded-xl border border-[#FBBF24]/45 bg-[var(--md-surface-container)] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
              {lang === 'id'
                ? 'Aturan Kompatibilitas ARM64 & Bundling CJS'
                : 'ARM64 & CJS Bundle Compatibility Rules'}
            </h2>
          </div>
          <a
            href={AUTOREADSTORY_SOURCE_REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]"
          >
            <span>itsmecuya/CUYARA-Core</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
        <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
          {lang === 'id'
            ? 'Seluruh backend Express, WebSocket, MultiBotManager, dan Baileys 7.0.2 dibundel menjadi single-file CJS (server-bundle.cjs) via esbuild agar dapat dieksekusi langsung oleh Javet Node.js ARM64 di dalam proses Android tanpa node_modules/ eksternal maupun Vite.'
            : 'The entire Express, WebSocket, MultiBotManager, and Baileys 7.0.2 backend is bundled into a single-file CJS (server-bundle.cjs) via esbuild so Javet Node.js ARM64 can execute it on-device inside Android without external node_modules/ or Vite.'}
        </p>
      </section>

      {/* UI <-> Android Runtime Bridge Contract */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <Cable className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
              {lang === 'id'
                ? 'Kontrak Interface Komunikasi UI ↔ Android Runtime'
                : 'UI ↔ Android Runtime Bridge Interface Contract'}
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? 'Terdefinisi di src/core/autoReadStoryTypes.ts dan terhubung ke window.AndroidBotBridge saat dijalankan di Android WebView.'
                : 'Defined in src/core/autoReadStoryTypes.ts and bound to window.AndroidBotBridge inside Android WebView.'}
            </p>
          </div>
        </div>

        <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
          {BRIDGE_METHODS.map((row) => (
            <div
              key={row.method}
              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--md-primary)]">{row.method}</p>
                <p className="text-xs text-[var(--md-on-surface-variant)]">{row.summary}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-[var(--md-primary)]">{row.direction}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Separated Dependency Categories */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
            {lang === 'id'
              ? 'Dokumentasi Pemisahan 5 Kategori Dependency'
              : 'Separated 5-Category Dependency Documentation'}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {DEPENDENCY_GROUPS.map((group) => (
            <div
              key={group.id}
              className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-3"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? group.titleId : group.titleEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? group.summaryId : group.summaryEn}
                </p>
              </div>

              <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {group.items.map((dep) => (
                  <div key={dep.name} className="px-3.5 py-2.5 text-xs space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--md-on-surface)]">{dep.name}</span>
                      <span className="text-[11px] text-[var(--md-primary)]">{dep.role}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">{dep.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Next Steps on Android Native & Node.js Runtime */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <Cpu className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
            {lang === 'id'
              ? 'Tahap Selanjutnya: Android Native & On-Device Node.js Runtime'
              : 'Next Phase: Android Native & On-Device Node.js Runtime'}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {NEXT_ANDROID_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-1.5"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                <span>{item.step}</span>
              </p>
              <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-primary-container)]/5 p-3 text-xs text-[var(--md-on-surface-variant)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
          <span>
            {lang === 'id'
              ? 'Tanpa VPS, tanpa Firebase/database cloud untuk sesi WhatsApp, tanpa menyimpan auth di localStorage browser, dan merujuk penuh repository itsmecuya/CUYARA-Core.'
              : 'No VPS, no Firebase/cloud database for WhatsApp sessions, no browser localStorage session persistence, and referencing the itsmecuya/CUYARA-Core repository.'}
          </span>
        </div>
      </section>
    </div>
  );
};
