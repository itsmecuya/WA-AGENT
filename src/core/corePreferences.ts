/**
 * Persistent UI preferences for WA AGENT Control Center.
 * Stored strictly in localStorage as non-sensitive presentation & safety flags.
 * Never stores WhatsApp sessions, pairing keys, passphrases, or API tokens.
 */

import { MATERIAL_YOU_SEEDS, type MaterialYouSeedId } from './designTokens';

export type ExperienceMode = 'BEGINNER' | 'ADVANCED';
export type ThemeMode = 'light' | 'dark';
export type TechnicalDrawerTab = 'runtime' | 'whatsapp' | 'plugins' | 'bridge' | 'reliability';

const VALID_MATERIAL_YOU_SEEDS: ReadonlySet<string> = new Set([
  'lavender',
  'ocean',
  'sage',
  'peach',
  'monochrome',
]);

export interface CoreUiPreferences {
  experienceMode: ExperienceMode;
  themeMode: ThemeMode;
  compactDensity: boolean;
  confirmRiskyActions: boolean;
  dashboardAutoRefresh: boolean;
  logAutoScroll: boolean;
  logRetentionLimit: 100 | 250 | 500;
  notifyDisconnect: boolean;
  notifyPluginError: boolean;
  technicalDrawerDefaultTab: TechnicalDrawerTab;
  materialYouSeed: MaterialYouSeedId;
  glassBlurIntensity: number;
  ambientLightingIntensity: number;
}

export const CORE_PREFERENCES_STORAGE_KEY = 'cuyara_core_ui_preferences_v1';

export const GLASS_INTENSITY_MIN = 0;
export const GLASS_INTENSITY_MAX = 150;

export function clampGlassIntensity(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(GLASS_INTENSITY_MAX, Math.max(GLASS_INTENSITY_MIN, Math.round(num)));
}

export const DEFAULT_CORE_PREFERENCES: CoreUiPreferences = {
  experienceMode: 'BEGINNER',
  themeMode: 'light',
  compactDensity: false,
  confirmRiskyActions: true,
  dashboardAutoRefresh: true,
  logAutoScroll: true,
  logRetentionLimit: 250,
  notifyDisconnect: true,
  notifyPluginError: true,
  technicalDrawerDefaultTab: 'runtime',
  materialYouSeed: 'lavender',
  glassBlurIntensity: 100,
  ambientLightingIntensity: 100,
};

export function sanitizeCorePreferences(raw: unknown): CoreUiPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CORE_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const retention = obj.logRetentionLimit;
  const normalizedRetention: 100 | 250 | 500 =
    retention === 100 || retention === 250 || retention === 500
      ? retention
      : DEFAULT_CORE_PREFERENCES.logRetentionLimit;

  const drawerTab = obj.technicalDrawerDefaultTab;
  const normalizedTab: TechnicalDrawerTab =
    drawerTab === 'runtime' ||
    drawerTab === 'whatsapp' ||
    drawerTab === 'plugins' ||
    drawerTab === 'bridge' ||
    drawerTab === 'reliability'
      ? drawerTab
      : DEFAULT_CORE_PREFERENCES.technicalDrawerDefaultTab;

  const rawSeed = obj.materialYouSeed;
  const normalizedSeed: MaterialYouSeedId =
    typeof rawSeed === 'string' && VALID_MATERIAL_YOU_SEEDS.has(rawSeed)
      ? (rawSeed as MaterialYouSeedId)
      : DEFAULT_CORE_PREFERENCES.materialYouSeed;

  return {
    experienceMode: obj.experienceMode === 'ADVANCED' ? 'ADVANCED' : 'BEGINNER',
    themeMode: obj.themeMode === 'dark' ? 'dark' : 'light',
    compactDensity:
      typeof obj.compactDensity === 'boolean'
        ? obj.compactDensity
        : DEFAULT_CORE_PREFERENCES.compactDensity,
    confirmRiskyActions:
      typeof obj.confirmRiskyActions === 'boolean'
        ? obj.confirmRiskyActions
        : DEFAULT_CORE_PREFERENCES.confirmRiskyActions,
    dashboardAutoRefresh:
      typeof obj.dashboardAutoRefresh === 'boolean'
        ? obj.dashboardAutoRefresh
        : DEFAULT_CORE_PREFERENCES.dashboardAutoRefresh,
    logAutoScroll:
      typeof obj.logAutoScroll === 'boolean'
        ? obj.logAutoScroll
        : DEFAULT_CORE_PREFERENCES.logAutoScroll,
    logRetentionLimit: normalizedRetention,
    notifyDisconnect:
      typeof obj.notifyDisconnect === 'boolean'
        ? obj.notifyDisconnect
        : DEFAULT_CORE_PREFERENCES.notifyDisconnect,
    notifyPluginError:
      typeof obj.notifyPluginError === 'boolean'
        ? obj.notifyPluginError
        : DEFAULT_CORE_PREFERENCES.notifyPluginError,
    technicalDrawerDefaultTab: normalizedTab,
    materialYouSeed: normalizedSeed,
    glassBlurIntensity: clampGlassIntensity(
      obj.glassBlurIntensity,
      DEFAULT_CORE_PREFERENCES.glassBlurIntensity
    ),
    ambientLightingIntensity: clampGlassIntensity(
      obj.ambientLightingIntensity,
      DEFAULT_CORE_PREFERENCES.ambientLightingIntensity
    ),
  };
}

export function loadCorePreferences(storage?: Pick<Storage, 'getItem'>): CoreUiPreferences {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return { ...DEFAULT_CORE_PREFERENCES };
    const raw = store.getItem(CORE_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CORE_PREFERENCES };
    return sanitizeCorePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CORE_PREFERENCES };
  }
}

export function saveCorePreferences(
  prefs: Partial<CoreUiPreferences>,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): CoreUiPreferences {
  const current = loadCorePreferences(storage);
  const next = sanitizeCorePreferences({ ...current, ...prefs });
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function resetCorePreferences(
  storage?: Pick<Storage, 'setItem'>
): CoreUiPreferences {
  const next = { ...DEFAULT_CORE_PREFERENCES };
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export interface ThemeDocumentLike {
  documentElement: {
    classList: { toggle: (token: string, force?: boolean) => boolean | void };
    style: {
      colorScheme: string;
      setProperty: (name: string, value: string) => void;
    };
    dataset: Record<string, string | undefined>;
  };
  querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
}

export function applyThemePreferencesToDocument(
  prefs: Pick<
    CoreUiPreferences,
    'themeMode' | 'materialYouSeed' | 'glassBlurIntensity' | 'ambientLightingIntensity'
  >,
  doc?: ThemeDocumentLike | null
): { isDark: boolean; seedId: MaterialYouSeedId; themeColor: string } | null {
  const target = doc ?? (typeof document !== 'undefined' ? (document as unknown as ThemeDocumentLike) : null);
  if (!target) return null;

  const safePrefs = sanitizeCorePreferences(prefs);
  const seedId = safePrefs.materialYouSeed;
  const isDark = safePrefs.themeMode === 'dark';
  const seedMeta = MATERIAL_YOU_SEEDS.find((s) => s.id === seedId) ?? MATERIAL_YOU_SEEDS[0];
  const themeColor = isDark ? seedMeta.surfaceDim : seedMeta.surfaceDimLight;

  target.documentElement.classList.toggle('dark', isDark);
  target.documentElement.classList.toggle('light', !isDark);
  target.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  target.documentElement.dataset.m3Seed = seedId;
  target.documentElement.style.setProperty(
    '--lg-blur-scale',
    (safePrefs.glassBlurIntensity / 100).toFixed(2)
  );
  target.documentElement.style.setProperty(
    '--md-ambient-scale',
    (safePrefs.ambientLightingIntensity / 100).toFixed(2)
  );

  const themeMeta = target.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', themeColor);
  }

  return { isDark, seedId, themeColor };
}
