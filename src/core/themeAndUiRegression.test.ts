import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  applyThemePreferencesToDocument,
  CORE_PREFERENCES_STORAGE_KEY,
  DEFAULT_CORE_PREFERENCES,
  GLASS_INTENSITY_MAX,
  GLASS_INTENSITY_MIN,
  loadCorePreferences,
  resetCorePreferences,
  sanitizeCorePreferences,
  saveCorePreferences,
  type ThemeDocumentLike,
} from './corePreferences.ts';
import {
  CORE_TONE_CLASSES,
  getSemanticColors,
  LIQUID_GLASS_MATERIAL_YOU_TOKENS,
  MATERIAL_YOU_SEEDS,
  type MaterialYouSeedId,
} from './designTokens.ts';
import { resolveAuthSessionDisplay } from './authSessionViewModel.ts';
import { MaterialYouPalettePicker } from '../components/MaterialYouPalettePicker.tsx';
import { MobileQuickActionsSheet } from '../components/MobileQuickActionsSheet.tsx';
import { GlassDropdown } from '../components/LiquidGlass.tsx';

const rootDir = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function createMockThemeDocument() {
  const classes = new Set<string>(['light']);
  const props = new Map<string, string>();
  const dataset: Record<string, string | undefined> = {};
  const metaAttrs = new Map<string, string>([['content', '#F4F3FA']]);

  const doc: ThemeDocumentLike = {
    documentElement: {
      classList: {
        toggle(token: string, force?: boolean) {
          const shouldAdd = force ?? !classes.has(token);
          if (shouldAdd) classes.add(token);
          else classes.delete(token);
          return shouldAdd;
        },
      },
      style: {
        colorScheme: 'light',
        setProperty(name: string, value: string) {
          props.set(name, value);
        },
      },
      dataset,
    },
    querySelector(selector: string) {
      if (selector === 'meta[name="theme-color"]') {
        return {
          setAttribute(name: string, value: string) {
            metaAttrs.set(name, value);
          },
        };
      }
      return null;
    },
  };

  return { doc, classes, props, dataset, metaAttrs };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function compositeHex(fgHex: string, alpha: number, bgHex: string): string {
  const [fr, fg, fb] = parseHexRgb(fgHex);
  const [br, bg, bb] = parseHexRgb(bgHex);
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(fr * alpha + br * (1 - alpha))}${toHex(fg * alpha + bg * (1 - alpha))}${toHex(
    fb * alpha + bb * (1 - alpha)
  )}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('Theme 1: Default theme is Light Mode with Iris Glass (lavender) seed and index.html matches', () => {
  const storage = createMemoryStorage();
  const initial = loadCorePreferences(storage);
  assert.equal(initial.themeMode, 'light');
  assert.equal(initial.materialYouSeed, 'lavender');
  assert.equal(initial.glassBlurIntensity, 100);
  assert.equal(initial.ambientLightingIntensity, 100);

  const indexHtml = readProjectFile('index.html');
  assert.match(indexHtml, /<html[^>]*class="light"/);
  assert.match(indexHtml, /<meta\s+name="theme-color"\s+content="#F4F3FA"\s*\/?>/i);
});

test('Theme 2: Five Material You seed palettes persist, restore, and map to Light & Dark CSS blocks', () => {
  const expectedSeeds: MaterialYouSeedId[] = ['lavender', 'ocean', 'sage', 'peach', 'monochrome'];
  assert.deepEqual(
    MATERIAL_YOU_SEEDS.map((s) => s.id),
    expectedSeeds
  );

  const indexCss = readProjectFile('src/index.css');
  const storage = createMemoryStorage();

  for (const seed of MATERIAL_YOU_SEEDS) {
    assert.equal(
      indexCss.includes(`:root[data-m3-seed="${seed.id}"]`),
      true,
      `Missing Light Mode CSS selector for seed "${seed.id}"`
    );
    assert.equal(
      indexCss.includes(`html.dark[data-m3-seed="${seed.id}"]`),
      true,
      `Missing Dark Mode CSS selector for seed "${seed.id}"`
    );

    const saved = saveCorePreferences({ materialYouSeed: seed.id }, storage);
    assert.equal(saved.materialYouSeed, seed.id);

    // Simulate app reopen reading from storage
    const restored = loadCorePreferences(storage);
    assert.equal(restored.materialYouSeed, seed.id);
  }
});

test('Theme 3: Light/Dark switching, persistence, restoration, and legacy preference preservation', () => {
  const storage = createMemoryStorage();

  // Explicit Dark Mode persists and restores
  saveCorePreferences({ themeMode: 'dark', materialYouSeed: 'ocean', glassBlurIntensity: 120 }, storage);
  const restoredDark = loadCorePreferences(storage);
  assert.equal(restoredDark.themeMode, 'dark');
  assert.equal(restoredDark.materialYouSeed, 'ocean');
  assert.equal(restoredDark.glassBlurIntensity, 120);

  // Legacy saved Dark Mode record missing new optional fields must NOT force user back to Light Mode
  storage.setItem(
    CORE_PREFERENCES_STORAGE_KEY,
    JSON.stringify({
      experienceMode: 'ADVANCED',
      themeMode: 'dark',
      compactDensity: true,
      logRetentionLimit: 500,
    })
  );
  const legacyDark = loadCorePreferences(storage);
  assert.equal(legacyDark.themeMode, 'dark');
  assert.equal(legacyDark.experienceMode, 'ADVANCED');
  assert.equal(legacyDark.compactDensity, true);
  assert.equal(legacyDark.logRetentionLimit, 500);
  assert.equal(legacyDark.materialYouSeed, 'lavender');
  assert.equal(legacyDark.glassBlurIntensity, 100);
  assert.equal(legacyDark.ambientLightingIntensity, 100);

  // Switch back to Light Mode preserves seed & intensity
  const switchedLight = saveCorePreferences({ themeMode: 'light' }, storage);
  assert.equal(switchedLight.themeMode, 'light');
  assert.equal(switchedLight.experienceMode, 'ADVANCED');
  assert.equal(switchedLight.materialYouSeed, 'lavender');

  // Reset restores defaults cleanly
  const reset = resetCorePreferences(storage);
  assert.deepEqual(reset, DEFAULT_CORE_PREFERENCES);
  assert.deepEqual(loadCorePreferences(storage), DEFAULT_CORE_PREFERENCES);
});

test('Theme 4: Invalid, corrupted, and out-of-range preferences recover safely without throwing', () => {
  const storage = createMemoryStorage();

  // Corrupted JSON
  storage.setItem(CORE_PREFERENCES_STORAGE_KEY, '{corrupted-json');
  assert.deepEqual(loadCorePreferences(storage), DEFAULT_CORE_PREFERENCES);

  // Non-object JSON values
  for (const raw of ['null', '42', '"dark"', '[]', 'true']) {
    storage.setItem(CORE_PREFERENCES_STORAGE_KEY, raw);
    assert.deepEqual(loadCorePreferences(storage), DEFAULT_CORE_PREFERENCES);
  }

  // Invalid theme/seed/intensity values sanitize safely
  const sanitized = sanitizeCorePreferences({
    themeMode: 'amoled-invalid',
    materialYouSeed: 'neon-pink',
    glassBlurIntensity: 999,
    ambientLightingIntensity: -50,
  });
  assert.equal(sanitized.themeMode, 'light');
  assert.equal(sanitized.materialYouSeed, 'lavender');
  assert.equal(sanitized.glassBlurIntensity, GLASS_INTENSITY_MAX);
  assert.equal(sanitized.ambientLightingIntensity, GLASS_INTENSITY_MIN);

  const nanSanitized = sanitizeCorePreferences({
    glassBlurIntensity: 'not-a-number',
    ambientLightingIntensity: Number.NaN,
  });
  assert.equal(nanSanitized.glassBlurIntensity, DEFAULT_CORE_PREFERENCES.glassBlurIntensity);
  assert.equal(nanSanitized.ambientLightingIntensity, DEFAULT_CORE_PREFERENCES.ambientLightingIntensity);
});

test('Theme 5: applyThemePreferencesToDocument synchronizes html classes, color-scheme, data-m3-seed, CSS vars, and theme-color meta', () => {
  const { doc, classes, props, dataset, metaAttrs } = createMockThemeDocument();

  for (const seed of MATERIAL_YOU_SEEDS) {
    // Light Mode
    const lightRes = applyThemePreferencesToDocument(
      {
        themeMode: 'light',
        materialYouSeed: seed.id,
        glassBlurIntensity: 85,
        ambientLightingIntensity: 110,
      },
      doc
    );
    assert.ok(lightRes);
    assert.equal(lightRes.isDark, false);
    assert.equal(classes.has('light'), true);
    assert.equal(classes.has('dark'), false);
    assert.equal(doc.documentElement.style.colorScheme, 'light');
    assert.equal(dataset.m3Seed, seed.id);
    assert.equal(props.get('--lg-blur-scale'), '0.85');
    assert.equal(props.get('--md-ambient-scale'), '1.10');
    assert.equal(metaAttrs.get('content'), seed.surfaceDimLight);

    // Dark Mode
    const darkRes = applyThemePreferencesToDocument(
      {
        themeMode: 'dark',
        materialYouSeed: seed.id,
        glassBlurIntensity: 125,
        ambientLightingIntensity: 60,
      },
      doc
    );
    assert.ok(darkRes);
    assert.equal(darkRes.isDark, true);
    assert.equal(classes.has('dark'), true);
    assert.equal(classes.has('light'), false);
    assert.equal(doc.documentElement.style.colorScheme, 'dark');
    assert.equal(dataset.m3Seed, seed.id);
    assert.equal(props.get('--lg-blur-scale'), '1.25');
    assert.equal(props.get('--md-ambient-scale'), '0.60');
    assert.equal(metaAttrs.get('content'), seed.surfaceDim);
  }

  // Missing document returns null gracefully (SSR / test env)
  assert.equal(applyThemePreferencesToDocument(DEFAULT_CORE_PREFERENCES, null), null);
});

test('UI-01: Semantic foreground color tokens and muted text satisfy WCAG AA (>= 4.5:1) across Light and Dark modes and all 5 Material You palettes', () => {
  const lightTokens = getSemanticColors('light');
  const darkTokens = getSemanticColors('dark');

  assert.equal(lightTokens, LIQUID_GLASS_MATERIAL_YOU_TOKENS.semanticByTheme.light);
  assert.equal(darkTokens, LIQUID_GLASS_MATERIAL_YOU_TOKENS.semanticByTheme.dark);

  // Light Mode: verify against white, all 5 surface containers, and tinted semantic badges (/10 & /15)
  const lightContainers = ['#FFFFFF', '#EFEDF8', '#E8E4F4', '#EAF1FA', '#E6F2EC', '#F5EAE2', '#ECEEF2'];
  const lightPairs: Array<[string, string, string]> = [
    ['successText', lightTokens.successText, '#10B981'],
    ['warningText', lightTokens.warningText, '#F59E0B'],
    ['errorText', lightTokens.errorText, '#F43F5E'],
    ['infoText', lightTokens.infoText, '#A855F7'],
  ];
  for (const [name, fg, tint] of lightPairs) {
    for (const bg of lightContainers) {
      assert.ok(
        contrastRatio(fg, bg) >= 4.5,
        `Light ${name} (${fg}) on ${bg} contrast ${contrastRatio(fg, bg).toFixed(2)}:1 < 4.5:1`
      );
      const tinted15 = compositeHex(tint, 0.15, bg);
      assert.ok(
        contrastRatio(fg, tinted15) >= 4.5,
        `Light ${name} (${fg}) on tinted ${tint}/15 over ${bg} contrast ${contrastRatio(fg, tinted15).toFixed(2)}:1 < 4.5:1`
      );
    }
  }

  // Dark Mode: verify against all 5 surface containers & high containers + /20 semantic tint
  const darkContainers = ['#121216', '#24242C', '#2C2C36', '#232A33', '#242B28', '#292522', '#25252A'];
  const darkPairs: Array<[string, string, string]> = [
    ['successText', darkTokens.successText, '#10B981'],
    ['warningText', darkTokens.warningText, '#F59E0B'],
    ['errorText', darkTokens.errorText, '#F43F5E'],
    ['infoText', darkTokens.infoText, '#A855F7'],
  ];
  for (const [name, fg, tint] of darkPairs) {
    for (const bg of darkContainers) {
      assert.ok(
        contrastRatio(fg, bg) >= 4.5,
        `Dark ${name} (${fg}) on ${bg} contrast ${contrastRatio(fg, bg).toFixed(2)}:1 < 4.5:1`
      );
      const tinted20 = compositeHex(tint, 0.2, bg);
      assert.ok(
        contrastRatio(fg, tinted20) >= 4.5,
        `Dark ${name} (${fg}) on tinted ${tint}/20 over ${bg} contrast ${contrastRatio(fg, tinted20).toFixed(2)}:1 < 4.5:1`
      );
    }
  }

  // Verify CORE_TONE_CLASSES routes semantic tones through CSS custom properties (no hardcoded dark-only hexes)
  assert.equal(CORE_TONE_CLASSES.emerald.text, 'text-[var(--lg-success-text)]');
  assert.equal(CORE_TONE_CLASSES.warning.text, 'text-[var(--lg-warning-text)]');
  assert.equal(CORE_TONE_CLASSES.error.text, 'text-[var(--lg-error-text)]');

  // Verify index.css defines matching semantic CSS vars and WCAG AA muted colors for all 5 seeds
  const indexCss = readProjectFile('src/index.css');
  assert.match(indexCss, /--lg-success-text:\s*#065F46;/);
  assert.match(indexCss, /--lg-warning-text:\s*#92400E;/);
  assert.match(indexCss, /--lg-error-text:\s*#9F1239;/);
  assert.match(indexCss, /--lg-info-text:\s*#6D28D9;/);
  assert.match(indexCss, /--lg-success-text:\s*#34D399;/);
  assert.match(indexCss, /--lg-warning-text:\s*#FBBF24;/);
  assert.match(indexCss, /--lg-error-text:\s*#FDA4AF;/);
  assert.match(indexCss, /--lg-info-text:\s*#D8B4FE;/);

  const mutedChecks: Array<[string, string, string]> = [
    ['Light lavender', '#5A5D6E', '#EFEDF8'],
    ['Light ocean', '#566070', '#EAF1FA'],
    ['Light sage', '#536059', '#E6F2EC'],
    ['Light peach', '#635751', '#F5EAE2'],
    ['Light mono', '#595D68', '#ECEEF2'],
    ['Dark lavender', '#9698A8', '#24242C'],
    ['Dark ocean', '#93A0B2', '#232A33'],
    ['Dark sage', '#93A49A', '#242B28'],
    ['Dark peach', '#A49991', '#292522'],
    ['Dark mono', '#9898A2', '#25252A'],
  ];
  for (const [label, fg, bg] of mutedChecks) {
    assert.ok(indexCss.includes(`--md-on-surface-muted: ${fg};`), `Missing ${label} muted var ${fg}`);
    assert.ok(
      contrastRatio(fg, bg) >= 4.5,
      `${label} muted (${fg}) on ${bg} contrast ${contrastRatio(fg, bg).toFixed(2)}:1 < 4.5:1`
    );
  }

  // authSessionViewModel toneClass must use theme-aware semantic tokens
  assert.equal(
    resolveAuthSessionDisplay({
      info: { isMock: false, sessionExists: true, authSessionStatus: 'AUTH_SESSION_VALID' },
      hydrated: true,
      language: 'id',
    }).toneClass,
    'font-medium text-[var(--lg-success-text)]'
  );
  assert.equal(
    resolveAuthSessionDisplay({
      info: { isMock: false, sessionExists: false, connectionState: 'LOGGED_OUT' },
      hydrated: true,
      language: 'id',
    }).toneClass,
    'font-medium text-[var(--lg-error-text)]'
  );
  assert.equal(
    resolveAuthSessionDisplay({
      info: { isMock: false, sessionExists: false, connectionState: 'DISCONNECTED' },
      hydrated: true,
      language: 'id',
    }).toneClass,
    'text-[var(--lg-warning-text)]'
  );
});

test('UI Regression: Zero un-themed dark-only semantic text hex classes remain in src/ components', () => {
  const srcDir = path.join(rootDir, 'src');
  const violations: string[] = [];
  const colorRe =
    /(?<![:\w-])(?:(?:hover|focus|focus-visible|active|group-hover):)?text-\[#(?:34D399|FBBF24|FB7185|6EE7B7|FCD34D|FDA4AF)\]/gi;

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(abs);
      } else if (
        /\.(ts|tsx)$/.test(entry.name) &&
        !entry.name.endsWith('.test.ts') &&
        entry.name !== 'designTokens.ts'
      ) {
        const lines = fs.readFileSync(abs, 'utf8').split('\n');
        lines.forEach((line, idx) => {
          colorRe.lastIndex = 0;
          const matches = line.match(colorRe);
          if (matches && matches.length > 0) {
            violations.push(`${path.relative(rootDir, abs)}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }
  };
  walk(srcDir);

  assert.deepEqual(
    violations,
    [],
    `Found un-themed light-mode semantic text colors:\n${violations.join('\n')}`
  );
});

test('UI Regression: MaterialYouPalettePicker, MobileQuickActionsSheet, and GlassDropdown satisfy accessibility invariants', () => {
  // MaterialYouPalettePicker closed trigger markup
  const pickerHtml = renderToStaticMarkup(
    React.createElement(MaterialYouPalettePicker, {
      value: 'ocean',
      language: 'id',
      onChange: () => undefined,
    })
  );
  assert.match(pickerHtml, /aria-haspopup="dialog"/);
  assert.match(pickerHtml, /aria-expanded="false"/);
  assert.match(pickerHtml, /aria-label="Pilih palet warna Material You"/);
  assert.match(pickerHtml, /Nordic Sky/);

  const pickerSrc = readProjectFile('src/components/MaterialYouPalettePicker.tsx');
  assert.match(pickerSrc, /triggerRef\.current\?\.focus\(\)/);
  assert.match(pickerSrc, /event\.stopPropagation\(\)/);
  assert.match(pickerSrc, /pointerdown/);

  // MobileQuickActionsSheet closed renders nothing
  const closedSheet = renderToStaticMarkup(
    React.createElement(MobileQuickActionsSheet, {
      open: false,
      onClose: () => undefined,
      language: 'id',
      experienceMode: 'BEGINNER',
      themeMode: 'light',
      materialYouSeed: 'lavender',
      backgroundGuardReady: true,
      backgroundGuardLabel: 'Guard',
      hasUpdate: false,
      checkingUpdate: false,
      isAdmin: false,
      sessionLabel: 'Local',
      sessionKind: 'local',
      canLockOwner: false,
      onChangeSeed: () => undefined,
      onChangeMode: () => undefined,
      onChangeThemeMode: () => undefined,
      onChangeLanguage: () => undefined,
      onOpenInspector: () => undefined,
      onOpenSettings: () => undefined,
      onOpenBackgroundGuard: () => undefined,
      onCheckUpdate: () => undefined,
      onOpenGuide: () => undefined,
      onOpenAdminUsers: () => undefined,
      onLockOwner: () => undefined,
      onLogout: () => undefined,
    })
  );
  assert.equal(closedSheet, '');

  // MobileQuickActionsSheet open renders dialog with all 5 Material You seeds, theme toggle, mode & language aria-pressed, and safe-area padding
  const openSheet = renderToStaticMarkup(
    React.createElement(MobileQuickActionsSheet, {
      open: true,
      onClose: () => undefined,
      language: 'en',
      experienceMode: 'ADVANCED',
      themeMode: 'dark',
      materialYouSeed: 'sage',
      backgroundGuardReady: false,
      backgroundGuardLabel: 'Background Guard',
      hasUpdate: true,
      latestVersion: '1.2.0',
      checkingUpdate: false,
      isAdmin: true,
      sessionLabel: 'Remote Session',
      sessionKind: 'remote',
      canLockOwner: true,
      authUsername: 'owner',
      onChangeSeed: () => undefined,
      onChangeMode: () => undefined,
      onChangeThemeMode: () => undefined,
      onChangeLanguage: () => undefined,
      onOpenInspector: () => undefined,
      onOpenSettings: () => undefined,
      onOpenBackgroundGuard: () => undefined,
      onCheckUpdate: () => undefined,
      onOpenGuide: () => undefined,
      onOpenAdminUsers: () => undefined,
      onLockOwner: () => undefined,
      onLogout: () => undefined,
    })
  );
  assert.match(openSheet, /role="dialog"/);
  assert.match(openSheet, /aria-modal="true"/);
  assert.match(openSheet, /safe-area-inset-bottom/);
  for (const seed of MATERIAL_YOU_SEEDS) {
    assert.equal(openSheet.includes(seed.labelEn), true, `Missing seed label ${seed.labelEn}`);
  }
  assert.match(openSheet, /aria-pressed="true"[^>]*>[^<]*<svg[^>]*>[\s\S]*?<\/svg><span>Dark<\/span>/);
  assert.match(openSheet, /aria-pressed="true"[^>]*>Tech<\/button>/);
  assert.match(openSheet, /aria-pressed="true"[^>]*>EN<\/button>/);
  assert.match(openSheet, /text-\[#92400E\] dark:text-\[#FBBF24\]/);
  assert.match(openSheet, /text-\[#9F1239\] dark:text-\[#FB7185\]/);

  // GlassDropdown trigger markup and Escape + focus restoration
  const dropdownHtml = renderToStaticMarkup(
    React.createElement(GlassDropdown, {
      label: 'Actions',
      options: [{ id: 'a', label: 'Run', onSelect: () => undefined }],
    })
  );
  assert.match(dropdownHtml, /aria-haspopup="menu"/);
  assert.match(dropdownHtml, /aria-expanded="false"/);
  const lgSrc = readProjectFile('src/components/LiquidGlass.tsx');
  assert.match(lgSrc, /export function GlassDropdown[\s\S]{0,1200}e\.key === 'Escape'/);
  assert.match(lgSrc, /export function GlassDropdown[\s\S]{0,1200}triggerRef\.current\?\.focus\(\)/);
});
