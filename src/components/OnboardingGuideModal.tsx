import React, { useEffect, useRef } from 'react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';

interface OnboardingGuideModalProps {
  open: boolean;
  language: BotLanguage;
  onClose: () => void;
  onJumpToSection: (
    section: 'bots' | 'pairing' | 'features' | 'logs' | 'qr-pdf-tools' | 'system-control'
  ) => void;
}

export const OnboardingGuideModal: React.FC<OnboardingGuideModalProps> = ({
  open,
  language,
  onClose,
  onJumpToSection,
}) => {
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    // Always reset scroll position to step 1 when opened
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isId = language === 'id';

  const sections = [
    {
      icon: Bot,
      title: isId ? '1. Tambah & Kelola Beberapa Bot' : '1. Add & Manage Multiple Bots',
      body: isId
        ? 'Buka menu Multi-Bot untuk membuat instance WhatsApp baru (mis. Nomor Pribadi & Nomor Toko). Setiap bot memiliki folder sesi, log, dan konfigurasi terisolasi.'
        : 'Open Multi-Bot to create separate WhatsApp instances. Each bot has isolated session, logs, and configuration storage.',
      actionLabel: isId ? 'Buka Multi-Bot' : 'Open Multi-Bot',
      target: 'bots' as const,
    },
    {
      icon: QrCode,
      title: isId ? '2. Pairing WhatsApp (QR Code / Pairing Code)' : '2. WhatsApp Pairing (QR / Code)',
      body: isId
        ? 'Pilih bot aktif, buka Pairing & Session, klik Request QR. Scan QR lewat WhatsApp HP → Setelan → Perangkat Tertaut → Tautkan Perangkat. Setelah tersambung, otomatis berjalan.'
        : 'Select an active bot, open Pairing & Session, click Request QR, and scan from WhatsApp → Linked Devices.',
      actionLabel: isId ? 'Buka Pairing' : 'Open Pairing',
      target: 'pairing' as const,
    },
    {
      icon: RefreshCw,
      title: isId ? '3. Start, Stop, Reconnect & Putus Koneksi' : '3. Start, Stop & Reconnect',
      body: isId
        ? 'Gunakan tombol Start / Stop / Reconnect di bar kontrol atas. Jika status RECONNECTING atau DISCONNECTED karena jaringan/reset WA, klik Reconnect. Jika sesi ditolak WhatsApp (loggedOut), klik Hapus Session lalu scan QR ulang.'
        : 'Use Start / Stop / Reconnect in the top bar. If loggedOut occurs, delete session and scan QR again.',
      actionLabel: isId ? 'Lihat Terminal Bot' : 'Open Bot Terminal',
      target: 'logs' as const,
    },
    {
      icon: ShieldCheck,
      title: isId ? '4. Mode SELF vs PUBLIC' : '4. SELF vs PUBLIC Mode',
      body: isId
        ? 'Mode SELF (default aman): hanya nomor owner/bot sendiri yang bisa memicu perintah (#menu, #qr, #pdf, dll). Mode PUBLIC: semua kontak/grup (kecuali yang diblokir whitelist/blacklist) bisa memakai perintah publik. Ganti lewat tab Fitur Bot atau ketik #self / #public.'
        : 'SELF mode restricts commands to the bot owner. PUBLIC mode enables public commands for other chats.',
      actionLabel: isId ? 'Atur Fitur Bot' : 'Open Features',
      target: 'features' as const,
    },
    {
      icon: Terminal,
      title: isId ? '5. Fitur & Perintah Aktif (Dengan / Tanpa Prefix)' : '5. Active Features & Flexible Commands',
      body: isId
        ? 'Perintah mendukung tanpa prefix di awal pesan atau dengan #, /, ., ! (mis. menu atau #menu): Auto Read/Like Status, Private Chat Forwarder, Message Scheduler (#jadwal), Reminder & To-Do (#ingat/#todo), Personal Vault (#save), #qr, #pdf, & #sa.'
        : 'Commands support optional prefix (#, /, ., !, or plain menu at start): Auto Read/Like Status, Private Forwarder, #jadwal, #ingat/#todo, Personal Vault (#save), #qr, #pdf, & #sa.',
      actionLabel: isId ? 'Buka QR & PDF Tools' : 'Open QR & PDF',
      target: 'qr-pdf-tools' as const,
    },
    {
      icon: Smartphone,
      title: isId ? '6. Runtime Lokal Android & #DASBOR Wi-Fi' : '6. On-Device Android Runtime & #DASBOR LAN',
      body: isId
        ? 'Bot berjalan langsung di HP Anda tanpa VPS atau Server URL eksternal. Aktifkan PIN Owner lokal, izinkan Notifikasi, pilih Baterai Unrestricted, dan ketik #DASBOR di WhatsApp untuk membuka dashboard dari perangkat lain di Wi-Fi/LAN yang sama.'
        : 'The bot runs locally on your phone with zero VPS or external server URL. Set your local Owner PIN, allow Notifications + Unrestricted Battery, and send #DASBOR on WhatsApp to open the LAN dashboard on your Wi-Fi.',
      actionLabel: isId ? 'Cek System Control' : 'System Control',
      target: 'system-control' as const,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 dark:bg-black/65 p-3 sm:p-6 backdrop-blur-[6px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] sm:max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] lg-modal-glass"
      >
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="h-5 w-5 shrink-0 text-[var(--md-primary)]" />
            <div className="min-w-0">
              <h2
                id="onboarding-guide-title"
                className="font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)] truncate"
              >
                {isId ? 'Panduan Cepat WA AGENT' : 'WA AGENT Quick Start Guide'}
              </h2>
              <p className="text-[11px] sm:text-xs text-[var(--md-on-surface-variant)] truncate">
                {isId
                  ? 'Langkah penting dari Multi-Bot, pairing QR, hingga #DASBOR lokal.'
                  : 'Essential steps from Multi-Bot and QR pairing to local #DASBOR.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body (always starts at #1) */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
        >
          <div className="grid gap-3 sm:gap-3.5 sm:grid-cols-2">
            {sections.map((sec) => {
              const Icon = sec.icon;
              return (
                <div
                  key={sec.title}
                  className="flex flex-col justify-between rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2 text-sm font-bold text-[var(--md-on-surface)]">
                      <Icon className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" />
                      <span className="leading-snug">{sec.title}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">{sec.body}</p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToSection(sec.target);
                        onClose();
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
                    >
                      {sec.actionLabel} →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-black/[0.07] dark:border-white/[0.08] bg-[var(--md-surface-container-low)]/85 px-4 py-3 sm:px-6 text-xs text-[#92400E] dark:text-[#FBBF24]">
          <div className="flex items-start sm:items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-snug text-[11px] sm:text-xs">
              {isId
                ? 'Keamanan: Simpan kode pemulihan PIN Owner secara offline dan jangan bagikan tautan token #DASBOR ke orang lain.'
                : 'Security: Store your Owner PIN recovery codes offline and never share #DASBOR token links publicly.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[38px] sm:min-h-[34px] shrink-0 rounded-full bg-[var(--md-primary)] px-5 py-1.5 font-semibold text-[var(--md-on-primary)] hover:brightness-105"
          >
            {isId ? 'Mengerti' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
};
