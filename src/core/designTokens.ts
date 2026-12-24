/**
 * Centralized Design Tokens for WA AGENT
 *
 * Primary Visual Identity: AMOLED Black + Purple Liquid Glass
 * - Dominant AMOLED black foundation (#030303 / #08080C)
 * - Translucent glass surfaces (#0D0D12 / #13121A) with fine borders rgba(255,255,255,0.08)
 * - Restrained purple accent hierarchy (#9333EA primary, #A855F7 secondary, #C084FC lavender)
 * - Semantic states remain strictly distinct (emerald connected/success, amber warning, rose error)
 *
 * Legacy OBSIDIAN_EMERALD_TOKENS export is preserved for backward compatibility with existing tests.
 */

export const LIQUID_GLASS_TOKENS = {
  themeName: 'AMOLED Purple Liquid Glass',
  themeId: 'amoled-purple-liquid-glass',
  productName: 'WA AGENT',
  packageId: 'wa.agent.cuya',
  colors: {
    background: '#030303',
    backgroundSecondary: '#08080C',
    surface: '#0D0D12',
    surfaceElevated: '#13121A',
    surfaceInteractive: '#191724',
    glassFill: 'rgba(13, 13, 18, 0.78)',
    glassFillElevated: 'rgba(19, 18, 26, 0.84)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    glassBorderStrong: 'rgba(255, 255, 255, 0.14)',
    glassHighlight: 'rgba(255, 255, 255, 0.06)',
    primary: '#9333EA',
    primaryHover: '#A855F7',
    secondary: '#A855F7',
    lavender: '#C084FC',
    primaryMuted: 'rgba(147, 51, 234, 0.14)',
    primaryBorder: 'rgba(168, 85, 247, 0.36)',
    textPrimary: '#F8FAFC',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    success: '#10B981',
    successText: '#34D399',
    warning: '#F59E0B',
    warningText: '#FBBF24',
    error: '#F43F5E',
    errorText: '#FB7185',
    info: '#A855F7',
    infoText: '#C084FC',
  },
  typography: {
    displayFamily: '"Manrope", system-ui, sans-serif',
    sansFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", ui-monospace, monospace',
    scale: {
      hero: 'clamp(1.75rem, 2.6vw, 2.35rem)',
      section: '1.125rem',
      cardTitle: '0.9375rem',
      body: '0.875rem',
      caption: '0.75rem',
    },
  },
  spacing: {
    pageGutter: '1.25rem',
    sectionGap: '1.5rem',
    cardPadding: '1.25rem',
    compactCardPadding: '0.875rem',
    controlGap: '0.75rem',
  },
  radius: {
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    full: '9999px',
  },
  elevation: {
    flat: 'none',
    card: '0 8px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
    elevated: '0 16px 48px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
    drawer: '0 24px 64px rgba(0, 0, 0, 0.85), inset 1px 0 0 rgba(255, 255, 255, 0.06)',
  },
  blur: {
    nav: '14px',
    surface: '12px',
    modal: '18px',
  },
  iconSizes: {
    xs: 14,
    sm: 16,
    md: 18,
    lg: 22,
  },
  motion: {
    fastMs: 160,
    normalMs: 220,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
  },
} as const;

export type MaterialYouSeedId = 'lavender' | 'ocean' | 'sage' | 'peach' | 'monochrome';

export interface MaterialYouSeedDefinition {
  id: MaterialYouSeedId;
  labelId: string;
  labelEn: string;
  primarySwatch: string;
  containerSwatch: string;
  tertiarySwatch: string;
  surfaceDim: string;
  surfaceDimLight: string;
}

export const MATERIAL_YOU_SEEDS: readonly MaterialYouSeedDefinition[] = [
  {
    id: 'lavender',
    labelId: 'Iris Glass',
    labelEn: 'Iris Glass',
    primarySwatch: '#7C5CE6',
    containerSwatch: '#E8E2FF',
    tertiarySwatch: '#E7B8CC',
    surfaceDim: '#121216',
    surfaceDimLight: '#F4F3FA',
  },
  {
    id: 'ocean',
    labelId: 'Nordic Sky',
    labelEn: 'Nordic Sky',
    primarySwatch: '#2563EB',
    containerSwatch: '#DCEBFF',
    tertiarySwatch: '#C4B8DE',
    surfaceDim: '#12151A',
    surfaceDimLight: '#F2F6FC',
  },
  {
    id: 'sage',
    labelId: 'Mineral Moss',
    labelEn: 'Mineral Moss',
    primarySwatch: '#1B6E4A',
    containerSwatch: '#D7F0E4',
    tertiarySwatch: '#A7C4D2',
    surfaceDim: '#121614',
    surfaceDimLight: '#F1F7F4',
  },
  {
    id: 'peach',
    labelId: 'Warm Pearl',
    labelEn: 'Warm Pearl',
    primarySwatch: '#C2552B',
    containerSwatch: '#FCE5DA',
    tertiarySwatch: '#D1C39B',
    surfaceDim: '#161413',
    surfaceDimLight: '#FAF4F0',
  },
  {
    id: 'monochrome',
    labelId: 'Studio Silver',
    labelEn: 'Studio Silver',
    primarySwatch: '#272932',
    containerSwatch: '#E6E7EC',
    tertiarySwatch: '#B3B4BC',
    surfaceDim: '#131315',
    surfaceDimLight: '#F4F5F7',
  },
] as const;

export interface ThemeSemanticPalette {
  success: string;
  successText: string;
  warning: string;
  warningText: string;
  error: string;
  errorText: string;
  info: string;
  infoText: string;
}

export const LIQUID_GLASS_MATERIAL_YOU_TOKENS = {
  themeName: 'Liquid Glass × Material You',
  themeId: 'liquid-glass-material-you',
  defaultSeed: 'lavender' as MaterialYouSeedId,
  productName: 'WA AGENT',
  packageId: 'wa.agent.cuya',
  seeds: MATERIAL_YOU_SEEDS,
  /**
   * Legacy dark-mode semantic reference retained for backwards compatibility.
   * Prefer `semanticByTheme[themeMode]` or CSS custom properties (`--lg-*-text`)
   * so foreground text satisfies WCAG AA (>= 4.5:1) in both Light and Dark modes.
   */
  semantic: {
    success: '#10B981',
    successText: '#34D399',
    warning: '#F59E0B',
    warningText: '#FBBF24',
    error: '#F43F5E',
    errorText: '#FB7185',
  },
  semanticByTheme: {
    light: {
      success: '#059669',
      successText: '#065F46',
      warning: '#D97706',
      warningText: '#92400E',
      error: '#E11D48',
      errorText: '#9F1239',
      info: '#5B3FD9',
      infoText: '#6D28D9',
    },
    dark: {
      success: '#10B981',
      successText: '#34D399',
      warning: '#F59E0B',
      warningText: '#FBBF24',
      error: '#F43F5E',
      errorText: '#FDA4AF',
      info: '#A855F7',
      infoText: '#D8B4FE',
    },
  } satisfies Record<'light' | 'dark', ThemeSemanticPalette>,
  shape: {
    small: '12px',
    medium: '16px',
    large: '24px',
    extraLarge: '28px',
    full: '9999px',
  },
} as const;

export function getSemanticColors(themeMode: 'light' | 'dark'): ThemeSemanticPalette {
  return LIQUID_GLASS_MATERIAL_YOU_TOKENS.semanticByTheme[themeMode];
}

/**
 * Legacy token export retained strictly for backwards compatibility with baseline tests.
 * New UI surfaces should reference LIQUID_GLASS_MATERIAL_YOU_TOKENS and CSS custom properties (--md-* / --lg-*).
 */
export const OBSIDIAN_EMERALD_TOKENS = {
  themeName: 'Obsidian Emerald Core',
  themeId: 'obsidian-emerald-core',
  productName: 'WA AGENT',
  packageId: 'wa.agent.cuya',
  colors: {
    canvas: '#070B12',
    surface: '#0E1523',
    surfaceElevated: '#131D2E',
    surfaceInteractive: '#182438',
    border: '#1E293B',
    borderStrong: '#334155',
    primary: '#10B981',
    primaryHover: '#34D399',
    primaryMuted: 'rgba(16, 185, 129, 0.14)',
    primaryBorder: 'rgba(16, 185, 129, 0.35)',
    telemetry: '#06B6D4',
    telemetryBright: '#22D3EE',
    telemetryMuted: 'rgba(6, 182, 212, 0.14)',
    telemetryBorder: 'rgba(6, 182, 212, 0.35)',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    success: '#10B981',
    successText: '#34D399',
    warning: '#F59E0B',
    warningText: '#FBBF24',
    error: '#F43F5E',
    errorText: '#FB7185',
    info: '#06B6D4',
    infoText: '#22D3EE',
  },
  typography: LIQUID_GLASS_TOKENS.typography,
  spacing: LIQUID_GLASS_TOKENS.spacing,
  radius: LIQUID_GLASS_TOKENS.radius,
  elevation: LIQUID_GLASS_TOKENS.elevation,
  iconSizes: LIQUID_GLASS_TOKENS.iconSizes,
  motion: LIQUID_GLASS_TOKENS.motion,
} as const;

export type CoreThemeTone =
  | 'neutral'
  | 'purple'
  | 'lavender'
  | 'emerald'
  | 'cyan'
  | 'warning'
  | 'error';

export const CORE_TONE_CLASSES: Record<
  CoreThemeTone,
  {
    surface: string;
    border: string;
    text: string;
    icon: string;
  }
> = {
  neutral: {
    surface: 'bg-[var(--md-surface-container-high)]/85',
    border: 'border-[var(--md-outline-variant)]',
    text: 'text-[var(--md-on-surface-variant)]',
    icon: 'text-[var(--md-on-surface-variant)]',
  },
  purple: {
    surface: 'bg-[var(--md-secondary-container)]',
    border: 'border-[var(--md-outline)]',
    text: 'text-[var(--md-on-secondary-container)]',
    icon: 'text-[var(--md-primary)]',
  },
  lavender: {
    surface: 'bg-[var(--md-secondary-container)]',
    border: 'border-[var(--md-outline)]',
    text: 'text-[var(--md-primary)]',
    icon: 'text-[var(--md-primary)]',
  },
  emerald: {
    surface: 'bg-[#10B981]/10',
    border: 'border-[#10B981]/35',
    text: 'text-[var(--lg-success-text)]',
    icon: 'text-[var(--lg-success-text)]',
  },
  cyan: {
    surface: 'bg-[var(--md-secondary-container)]',
    border: 'border-[var(--md-outline)]',
    text: 'text-[var(--md-primary)]',
    icon: 'text-[var(--md-primary)]',
  },
  warning: {
    surface: 'bg-[#F59E0B]/10',
    border: 'border-[#F59E0B]/35',
    text: 'text-[var(--lg-warning-text)]',
    icon: 'text-[var(--lg-warning-text)]',
  },
  error: {
    surface: 'bg-[#F43F5E]/10',
    border: 'border-[#F43F5E]/35',
    text: 'text-[var(--lg-error-text)]',
    icon: 'text-[var(--lg-error-text)]',
  },
};
