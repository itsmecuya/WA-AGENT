import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { UI_COPY } from './i18n.ts';
import { buildDefaultWelcomeConfig } from './releaseNotifier.ts';

test('FIX-008: Dashboard and WelcomePopupModal share the exact same AppMark eye logo component', () => {
  const rootDir = process.cwd();
  const appMarkSrc = fs.readFileSync(path.join(rootDir, 'src', 'components', 'AppMark.tsx'), 'utf8');
  const dashboardSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'BotDashboardView.tsx'),
    'utf8'
  );
  const welcomeModalSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'WelcomePopupModal.tsx'),
    'utf8'
  );
  const appSrc = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');

  // Verify AppMark contains the segmented ring + eye silhouette SVG
  assert.match(appMarkSrc, /Eye \/ Read Story iris/);
  assert.match(appMarkSrc, /M11\.5 20C13\.8 15\.8/);

  // Both Dashboard and WelcomePopupModal use AppMark, never CuyaraMark
  assert.match(dashboardSrc, /import\s+\{\s*AppMark\s*\}\s+from\s+'\.\/AppMark'/);
  assert.match(dashboardSrc, /<AppMark\b/);

  assert.match(welcomeModalSrc, /import\s+\{\s*AppMark\s*\}\s+from\s+'\.\/AppMark'/);
  assert.match(welcomeModalSrc, /<AppMark\b/);
  assert.equal(welcomeModalSrc.includes('CuyaraMark'), false);

  // Sidebar & mobile nav in App.tsx also use AppMark next to CUYARA Core
  assert.match(appSrc, /import\s+\{\s*AppMark\s*\}\s+from\s+'\.\/components\/AppMark'/);
  assert.match(appSrc, /<AppMark\b/);
});

test('FIX-008: Dashboard and Welcome copywriting reflect mature CUYARA Core capabilities without demo wording', () => {
  const rootDir = process.cwd();
  const welcomeJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'cuyara-welcome.json'), 'utf8')
  ) as {
    badge: string;
    title: string;
    message: string;
  };
  const defaultWelcome = buildDefaultWelcomeConfig();

  assert.equal(welcomeJson.badge, defaultWelcome.badge);
  assert.equal(welcomeJson.title, defaultWelcome.title);
  assert.ok(welcomeJson.message.includes('WA AGENT'));
  assert.ok(defaultWelcome.message.includes('WA AGENT'));

  // Confirm platform concepts (multi-bot, automation, Gemini AI, media, activity control)
  assert.match(defaultWelcome.message, /multi-bot/i);
  assert.match(defaultWelcome.message, /otomatisasi/i);
  assert.match(defaultWelcome.message, /Gemini/i);
  assert.match(defaultWelcome.message, /media/i);
  assert.match(defaultWelcome.message, /isolasi/i);
  assert.equal(/\bdemo\b/i.test(defaultWelcome.message), false);

  // Confirm Dashboard ID/EN copywriting
  assert.match(UI_COPY.id.appSubtitle, /Platform Otomasi WhatsApp Android/i);
  assert.match(UI_COPY.id.dashboard.heroTitle, /Pusat Kendali Otomasi WhatsApp WA AGENT/i);
  assert.match(UI_COPY.id.dashboard.heroDesc, /AI Gemini/i);
  assert.match(UI_COPY.id.dashboard.heroDesc, /multi-device/i);
  assert.match(UI_COPY.id.dashboard.heroDesc, /media/i);
  assert.equal(/\bdemo\b/i.test(UI_COPY.id.dashboard.heroDesc), false);

  assert.match(UI_COPY.en.dashboard.heroDesc, /Gemini AI/i);
  assert.match(UI_COPY.en.dashboard.heroDesc, /multi-device/i);
  assert.equal(/\bdemo\b/i.test(UI_COPY.en.dashboard.heroDesc), false);

  // Preserve required nav labels
  assert.equal(UI_COPY.id.nav.logs, 'Running Bot');
  assert.equal(UI_COPY.en.nav.logs, 'Running Bot');
});
