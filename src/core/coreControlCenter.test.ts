import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  CORE_PREFERENCES_STORAGE_KEY,
  DEFAULT_CORE_PREFERENCES,
  loadCorePreferences,
  resetCorePreferences,
  sanitizeCorePreferences,
  saveCorePreferences,
} from './corePreferences.ts';
import { OBSIDIAN_EMERALD_TOKENS } from './designTokens.ts';
import {
  extractMigrationEnvelopeFromText,
  getAllMigrationSections,
  getEssentialMigrationSections,
  requiresPassphraseForEnvelope,
  summarizePreviewSelection,
  validateMigrationPassphrase,
} from './migrationHelpers.ts';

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

test('corePreferences: sanitizeCorePreferences normalizes invalid fields to safe defaults', () => {
  const sanitized = sanitizeCorePreferences({
    experienceMode: 'INVALID_MODE',
    compactDensity: 'yes',
    logRetentionLimit: 999,
    technicalDrawerDefaultTab: 'secret',
    notifyDisconnect: false,
  });

  assert.equal(sanitized.experienceMode, 'BEGINNER');
  assert.equal(sanitized.compactDensity, DEFAULT_CORE_PREFERENCES.compactDensity);
  assert.equal(sanitized.logRetentionLimit, DEFAULT_CORE_PREFERENCES.logRetentionLimit);
  assert.equal(
    sanitized.technicalDrawerDefaultTab,
    DEFAULT_CORE_PREFERENCES.technicalDrawerDefaultTab
  );
  assert.equal(sanitized.notifyDisconnect, false);
});

test('corePreferences: save, load, and reset persist cleanly in isolated local storage', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadCorePreferences(storage), DEFAULT_CORE_PREFERENCES);

  const saved = saveCorePreferences(
    {
      experienceMode: 'ADVANCED',
      compactDensity: true,
      logRetentionLimit: 500,
      technicalDrawerDefaultTab: 'bridge',
    },
    storage
  );

  assert.equal(saved.experienceMode, 'ADVANCED');
  assert.equal(saved.compactDensity, true);
  assert.equal(saved.logRetentionLimit, 500);
  assert.equal(saved.technicalDrawerDefaultTab, 'bridge');
  assert.ok(storage.getItem(CORE_PREFERENCES_STORAGE_KEY));
  assert.deepEqual(loadCorePreferences(storage), saved);

  const reset = resetCorePreferences(storage);
  assert.deepEqual(reset, DEFAULT_CORE_PREFERENCES);
  assert.deepEqual(loadCorePreferences(storage), DEFAULT_CORE_PREFERENCES);
});

test('migrationHelpers: validates passphrase strength, envelope JSON, and conflict selection metrics', () => {
  assert.ok(validateMigrationPassphrase('short', 'short', true));
  assert.ok(validateMigrationPassphrase('valid-pass-1', 'valid-pass-2', true));
  assert.equal(validateMigrationPassphrase('cuyara-core-pass-123', 'cuyara-core-pass-123', true), null);

  const invalidJson = extractMigrationEnvelopeFromText('{not valid');
  assert.equal(invalidJson.parsed, null);
  assert.ok(invalidJson.error);

  const validEnvelope = extractMigrationEnvelopeFromText(
    JSON.stringify({
      format: 'CUYARA_CORE_CONFIG_MIGRATION_V1',
      ciphertextB64: 'abc',
    })
  );
  assert.equal(validEnvelope.error, null);
  assert.equal(requiresPassphraseForEnvelope(validEnvelope.parsed), true);

  const essential = getEssentialMigrationSections();
  const all = getAllMigrationSections();
  assert.ok(essential.length > 0 && essential.length < all.length);

  const summary = summarizePreviewSelection(
    {
      valid: true,
      sourceFormat: 'CUYARA_ENC_BACKUP_V1',
      sourceProduct: 'CUYARA Lite',
      schemaVersion: 1,
      exportedAtMs: Date.now(),
      excludesAuthSession: true,
      excludesSecrets: true,
      warnings: [],
      availableSections: [
        {
          section: 'config',
          label: 'Core Bot Settings',
          incomingCount: 1,
          currentCount: 1,
          conflictCount: 1,
        },
        {
          section: 'workflows',
          label: 'Automation Workflows',
          incomingCount: 4,
          currentCount: 2,
          conflictCount: 1,
        },
        {
          section: 'templates',
          label: 'Message Templates',
          incomingCount: 3,
          currentCount: 0,
          conflictCount: 0,
        },
      ],
      conflicts: [
        {
          section: 'config',
          sectionLabel: 'Core Bot Settings',
          key: 'prefix',
          label: 'Command Prefix',
          currentSummary: '#',
          incomingSummary: '!',
        },
        {
          section: 'workflows',
          sectionLabel: 'Automation Workflows',
          key: 'wf-1',
          label: 'Auto Welcome',
          currentSummary: 'v1',
          incomingSummary: 'v2',
        },
      ],
    },
    ['config', 'workflows']
  );

  assert.equal(summary.selectedCount, 2);
  assert.equal(summary.incomingItemsTotal, 5);
  assert.equal(summary.matchingConflictsCount, 2);
});

test('Obsidian Emerald Core Control Center structural invariants hold across key UI components', () => {
  assert.equal(OBSIDIAN_EMERALD_TOKENS.themeName, 'Obsidian Emerald Core');
  assert.equal(OBSIDIAN_EMERALD_TOKENS.packageId, 'wa.agent.cuya');
  assert.equal(OBSIDIAN_EMERALD_TOKENS.colors.canvas, '#070B12');
  assert.equal(OBSIDIAN_EMERALD_TOKENS.colors.primary, '#10B981');
  assert.equal(OBSIDIAN_EMERALD_TOKENS.colors.telemetry, '#06B6D4');

  const rootDir = process.cwd();
  const appSrc = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
  const pluginSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'PluginEcosystemView.tsx'),
    'utf8'
  );
  const logsSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'LogsBridgeView.tsx'),
    'utf8'
  );
  const drawerSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'TechnicalDrawer.tsx'),
    'utf8'
  );

  // Confirm Obsidian Emerald Core surfaces replaced legacy Lite magenta (#E92E9A)
  for (const src of [appSrc, pluginSrc, logsSrc, drawerSrc]) {
    assert.equal(src.includes('#E92E9A'), false);
  }

  // Confirm CUYARA Core v1.0.0 baseline fallback in PluginEcosystemView
  assert.equal(pluginSrc.includes("'2.0.0'"), false);
  assert.match(pluginSrc, /snapshot\?\.coreVersion \?\? '1\.0\.0'/);

  // Confirm LogsBridgeView receives live command execution hook from App.tsx
  assert.match(appSrc, /onExecuteCommand=\{handleExecuteCommand\}/);
  assert.match(logsSrc, /onExecuteCommand\?:/);
});
