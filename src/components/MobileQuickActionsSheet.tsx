import React, { useRef } from 'react';
import {
  Activity,
  BellRing,
  BookOpen,
  Check,
  Globe,
  Languages,
  Lock,
  LogOut,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { MATERIAL_YOU_SEEDS, type MaterialYouSeedId } from '../core/designTokens';
import type { ExperienceMode, ThemeMode } from '../core/corePreferences';
import { useDialogAccessibility } from './LiquidGlass';

export interface MobileQuickActionsSheetProps {
  open: boolean;
  onClose: () => void;
  language: 'id' | 'en';
  experienceMode: ExperienceMode;
  themeMode: ThemeMode;
  materialYouSeed: MaterialYouSeedId;
  backgroundGuardReady: boolean;
  backgroundGuardLabel: string;
  hasUpdate: boolean;
  latestVersion?: string | null;
  checkingUpdate: boolean;
  isAdmin: boolean;
  sessionLabel: string;
  sessionKind: 'remote' | 'lan' | 'local';
  canLockOwner: boolean;
  authUsername?: string | null;
  onChangeSeed: (seed: MaterialYouSeedId) => void;
  onChangeMode: (mode: ExperienceMode) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeLanguage: (lang: 'id' | 'en') => void;
  onOpenInspector: () => void;
  onOpenSettings: () => void;
  onOpenBackgroundGuard: () => void;
  onCheckUpdate: () => void;
  onOpenGuide: () => void;
  onOpenAdminUsers: () => void;
  onLockOwner: () => void;
  onLogout: () => void;
}

export function MobileQuickActionsSheet({
  open,
  onClose,
  language,
  experienceMode,
  themeMode,
  materialYouSeed,
  backgroundGuardReady,
  backgroundGuardLabel,
  hasUpdate,
  latestVersion,
  checkingUpdate,
  isAdmin,
  sessionLabel,
  sessionKind,
  canLockOwner,
  authUsername,
  onChangeSeed,
  onChangeMode,
  onChangeThemeMode,
  onChangeLanguage,
  onOpenInspector,
  onOpenSettings,
  onOpenBackgroundGuard,
  onCheckUpdate,
  onOpenGuide,
  onOpenAdminUsers,
  onLockOwner,
  onLogout,
}: MobileQuickActionsSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const isId = language === 'id';

  useDialogAccessibility({
    open,
    onClose,
    containerRef: sheetRef,
    closeOnEscape: true,
  });

  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[6px] lg:hidden"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={isId ? 'Kontrol Cepat & Tampilan' : 'Quick Controls & Appearance'}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-t-[28px] lg-modal-glass px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] focus:outline-none"
      >
        {/* Drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--md-outline-variant)]">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              {isId ? 'Kontrol Cepat' : 'Quick Controls'}
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {isId ? 'Tema, mode kerja, dan alat sistem' : 'Theme, workspace mode, and tools'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup kontrol cepat' : 'Close quick controls'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Appearance: Light / Dark toggle */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[var(--md-on-surface-variant)]">
            {isId ? 'Tampilan' : 'Appearance'}
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-1 text-xs">
            <button
              type="button"
              aria-pressed={themeMode === 'light'}
              onClick={() => onChangeThemeMode('light')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                themeMode === 'light'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Terang' : 'Light'}</span>
            </button>
            <button
              type="button"
              aria-pressed={themeMode === 'dark'}
              onClick={() => onChangeThemeMode('dark')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                themeMode === 'dark'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Gelap' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* Material You Seed Swatches */}
        <div className="mt-4">
          <p className="mb-2.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
            {isId ? 'Palet Material You' : 'Material You Palette'}
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {MATERIAL_YOU_SEEDS.map((seed) => {
              const active = seed.id === materialYouSeed;
              return (
                <button
                  key={seed.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeSeed(seed.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                    active
                      ? 'm3-active-pill font-semibold'
                      : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/80 text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  <span
                    className="relative flex h-5 w-5 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/25"
                    aria-hidden="true"
                  >
                    <span className="h-full w-1/2" style={{ backgroundColor: seed.primarySwatch }} />
                    <span className="h-full w-1/2" style={{ backgroundColor: seed.containerSwatch }} />
                  </span>
                  <span className="whitespace-nowrap">{isId ? seed.labelId : seed.labelEn}</span>
                  {active && <Check className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode & Language Segmented Pills */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-[20px] bg-[var(--md-surface-container-low)]/85 p-2">
            <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--md-on-surface-muted)]">
              {isId ? 'Mode Layar' : 'Mode'}
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-0.5 text-xs">
              <button
                type="button"
                aria-pressed={experienceMode === 'BEGINNER'}
                onClick={() => onChangeMode('BEGINNER')}
                className={`min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                  experienceMode === 'BEGINNER'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)]'
                }`}
              >
                {isId ? 'Pemula' : 'Guided'}
              </button>
              <button
                type="button"
                aria-pressed={experienceMode === 'ADVANCED'}
                onClick={() => onChangeMode('ADVANCED')}
                className={`min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                  experienceMode === 'ADVANCED'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)]'
                }`}
              >
                {isId ? 'Teknis' : 'Tech'}
              </button>
            </div>
          </div>

          <div className="rounded-[20px] bg-[var(--md-surface-container-low)]/85 p-2">
            <p className="px-2 pb-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-on-surface-muted)]">
              <Languages className="h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
              <span>{isId ? 'Bahasa' : 'Language'}</span>
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-0.5 text-xs">
              <button
                type="button"
                aria-pressed={language === 'id'}
                onClick={() => onChangeLanguage('id')}
                className={`min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                  language === 'id'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => onChangeLanguage('en')}
                className={`min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                  language === 'en'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* Action Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => runAndClose(onOpenSettings)}
            className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]">
              <Settings className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                {isId ? 'Setelan & Blur' : 'Settings & Blur'}
              </span>
              <span className="block truncate text-[11px] text-[var(--md-on-surface-muted)]">
                {isId ? 'Kaca & ambient' : 'Glass & glow'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenInspector)}
            className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                Inspector
              </span>
              <span className="block truncate text-[11px] text-[var(--md-on-surface-muted)]">
                {isId ? 'Diagnostik teknis' : 'Live diagnostics'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenBackgroundGuard)}
            className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                backgroundGuardReady
                  ? 'bg-[#10B981]/15 text-[#065F46] dark:text-[#34D399]'
                  : 'bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                {backgroundGuardLabel}
              </span>
              <span
                className={`block truncate text-[11px] font-medium ${
                  backgroundGuardReady ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {backgroundGuardReady
                  ? isId ? 'Siap' : 'Ready'
                  : isId ? 'Perlu dicek' : 'Needs setup'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onCheckUpdate)}
            className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75"
          >
            <span
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                hasUpdate
                  ? 'bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                  : 'bg-[var(--md-secondary-container)] text-[var(--md-primary)]'
              }`}
            >
              <BellRing className={`h-4 w-4 ${checkingUpdate ? 'animate-pulse' : ''}`} aria-hidden="true" />
              {hasUpdate && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F43F5E]" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                {isId ? 'Cek Update' : 'Updates'}
              </span>
              <span className={`block truncate text-[11px] ${hasUpdate ? 'text-[#92400E] dark:text-[#FBBF24] font-medium' : 'text-[var(--md-on-surface-muted)]'}`}>
                {hasUpdate && latestVersion ? `v${latestVersion}` : isId ? 'Versi rilis' : 'Check release'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenGuide)}
            className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                {isId ? 'Panduan' : 'Guide'}
              </span>
              <span className="block truncate text-[11px] text-[var(--md-on-surface-muted)]">
                {isId ? 'Mulai cepat' : 'Quick start'}
              </span>
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenAdminUsers)}
              className="flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[var(--md-on-surface)]">
                  {isId ? 'Kelola Akun' : 'Users'}
                </span>
                <span className="block truncate text-[11px] text-[var(--md-on-surface-muted)]">
                  Admin
                </span>
              </span>
            </button>
          )}
        </div>

        {/* Session Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--md-outline-variant)]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container-low)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
            {sessionKind === 'remote' ? (
              <Globe className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
            ) : sessionKind === 'lan' ? (
              <Wifi className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
            )}
            <span className="truncate">{sessionLabel}</span>
          </span>

          {canLockOwner && (
            <button
              type="button"
              onClick={() => runAndClose(onLockOwner)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F59E0B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Kunci' : 'Lock'}</span>
            </button>
          )}

          {authUsername && (
            <button
              type="button"
              onClick={() => runAndClose(onLogout)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F43F5E]/15 px-3.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Keluar' : 'Logout'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
