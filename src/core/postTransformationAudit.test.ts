import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_LOG_WINDOW_SIZE,
  formatExportedLogsText,
  getLogConnectionTone,
  getLogReliabilityBadgeTone,
  getLogSeverityFilterClass,
  getLogSeverityTextColor,
  getVisibleLogWindow,
  shouldAutoScrollLogs,
} from './logsViewModel.ts';
import {
  computeFocusTrapWrapIndex,
  GlassDrawer,
  GlassModal,
} from '../components/LiquidGlass.tsx';
import type { BotLogEntry } from './autoReadStoryTypes.ts';

const rootDir = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

test('Audit 1: .env.example documents PORT= and stays compatible with package.json and server.ts', () => {
  const envExample = readProjectFile('.env.example');
  const pkg = JSON.parse(readProjectFile('package.json')) as {
    scripts: { dev?: string; start?: string };
  };
  const serverSrc = readProjectFile('server.ts');

  const lines = envExample.split(/\r?\n/);
  assert.equal(lines.includes('PORT='), true, '.env.example must document PORT=');
  assert.equal(pkg.scripts.dev, 'PORT=3000 tsx server.ts');
  assert.equal(pkg.scripts.start, 'node server.ts');
  assert.match(serverSrc, /process\.env\.PORT/);
});

test('Audit 2: Semantic status color helpers keep SUCCESS/CONNECTED/READY emerald, INFO purple, WARN amber, ERROR rose, and default neutral', () => {
  // Log severity text colors
  assert.match(getLogSeverityTextColor('SUCCESS'), /#34D399/);
  assert.match(getLogSeverityTextColor('INFO'), /#C084FC/);
  assert.match(getLogSeverityTextColor('WARN'), /#FBBF24/);
  assert.match(getLogSeverityTextColor('ERROR'), /#FB7185/);
  assert.notEqual(
    getLogSeverityTextColor('SUCCESS'),
    getLogSeverityTextColor('INFO'),
    'SUCCESS and INFO must not share identical color'
  );

  // Active severity filter pills
  assert.match(getLogSeverityFilterClass('SUCCESS', true), /#10B981/);
  assert.match(getLogSeverityFilterClass('SUCCESS', true), /#34D399/);
  assert.match(getLogSeverityFilterClass('INFO', true), /#A855F7/);
  assert.match(getLogSeverityFilterClass('INFO', true), /#C084FC/);
  assert.match(getLogSeverityFilterClass('WARN', true), /#F59E0B/);
  assert.match(getLogSeverityFilterClass('ERROR', true), /#F43F5E/);

  // Connection state tones
  assert.match(getLogConnectionTone('CONNECTED'), /#10B981/);
  assert.match(getLogConnectionTone('CONNECTED'), /#34D399/);
  assert.match(getLogConnectionTone('NETWORK_OFFLINE'), /#F59E0B/);
  assert.match(getLogConnectionTone('QR_REQUIRED'), /#F59E0B/);
  assert.match(getLogConnectionTone('PAIRING_CODE_REQUIRED'), /#F59E0B/);
  assert.match(getLogConnectionTone('CONNECTING'), /#A855F7/);
  assert.match(getLogConnectionTone('RECONNECTING'), /#A855F7/);
  assert.match(getLogConnectionTone('ERROR'), /#F43F5E/);
  assert.match(getLogConnectionTone('LOGGED_OUT'), /#F43F5E/);
  assert.match(getLogConnectionTone('DISCONNECTED'), /#A1A1AA/);

  // Reliability badge tones
  assert.match(getLogReliabilityBadgeTone('READY'), /#10B981/);
  assert.match(getLogReliabilityBadgeTone('STARTING'), /#F59E0B/);
  assert.match(getLogReliabilityBadgeTone('RESTARTING'), /#F59E0B/);
  assert.match(getLogReliabilityBadgeTone('DEGRADED'), /#F43F5E/);
});

test('Audit 2b: Key UI components maintain cohesive semantic status styling without purple-emerald clashes', () => {
  const logsSrc = readProjectFile('src/components/LogsBridgeView.tsx');
  assert.match(logsSrc, /isLiveStreaming[\s\S]{0,220}bg-\[#10B981\]\/10/);
  assert.match(logsSrc, /commandResult\.ok \? 'text-\[#065F46\] dark:text-\[#34D399\]' : 'text-\[#9F1239\] dark:text-\[#FB7185\]'/);
  assert.match(logsSrc, /<AlertCircle className="h-3\.5 w-3\.5"/);

  const migrationSrc = readProjectFile('src/components/EncryptedConfigMigrationPanel.tsx');
  assert.equal(
    migrationSrc.includes('border-[#9333EA]/40 bg-[#9333EA]/10 px-3 py-2 text-xs text-[#6EE7B7]'),
    false
  );
  assert.equal(
    migrationSrc.includes('border-[#9333EA]/40 bg-[#9333EA]/10 p-3 text-xs text-[#6EE7B7]'),
    false
  );

  const qrSrc = readProjectFile('src/components/QrPdfAiToolsView.tsx');
  assert.equal(qrSrc.includes('hover:text-[#6EE7B7]'), false);

  const recoverySrc = readProjectFile('src/components/ActivityRecoveryPanel.tsx');
  assert.match(recoverySrc, /ev\.severity === 'SUCCESS'\s*\?\s*'text-\[#065F46\] dark:text-\[#34D399\]'/);
  assert.match(recoverySrc, /item\.lifecycleState === 'READY' \? 'text-\[#065F46\] dark:text-\[#34D399\]'/);

  const techDrawerSrc = readProjectFile('src/components/TechnicalDrawer.tsx');
  assert.match(techDrawerSrc, /d\.lifecycleState === 'READY' \? 'text-\[#065F46\] dark:text-\[#34D399\]'/);

  const dashSrc = readProjectFile('src/components/BotDashboardView.tsx');
  assert.match(dashSrc, /entry\.severity === 'SUCCESS'\s*\?\s*'text-\[#065F46\] dark:text-\[#34D399\]'/);
  assert.match(dashSrc, /opsSummary\?\.remoteTunnelState === 'CONNECTED'\s*\?\s*'text-\[#065F46\] dark:text-\[#34D399\]'/);

  const groupSrc = readProjectFile('src/components/GroupIntelligencePanels.tsx');
  assert.match(groupSrc, /if \(state === 'CONNECTED'\) return 'border-\[#10B981\]\/50/);

  const pairSrc = readProjectFile('src/components/PairingSessionView.tsx');
  assert.match(
    pairSrc,
    /info\.connectionState === 'CONNECTED' && info\.sessionExists[\s\S]{0,180}text-\[#065F46\] dark:text-\[#34D399\]/
  );

  const sysSrc = readProjectFile('src/components/SystemControlView.tsx');
  assert.match(sysSrc, /item\.outcome === 'SUCCESS' \? 'text-\[#065F46\] dark:text-\[#34D399\]'/);

  const multiBotSrc = readProjectFile('src/components/MultiBotView.tsx');
  assert.match(multiBotSrc, /healthScore >= 80\s*\?\s*'border-\[#10B981\]\/45/);
  assert.match(multiBotSrc, /intelAcc\.diagnosisStatus === 'HEALTHY'\s*\?\s*'border-\[#10B981\]\/45/);

  const pluginSrc = readProjectFile('src/components/PluginEcosystemView.tsx');
  assert.match(pluginSrc, /if \(status === 'ACTIVE'\)[\s\S]{0,90}text-\[#065F46\] dark:text-\[#34D399\]/);
});

test('Audit 3: GlassModal and GlassDrawer provide focus-trap wrapping math and proper ARIA semantics', () => {
  // Focus trap wrap behavior
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: 0, totalCount: 3, shiftKey: true }), 2);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: 2, totalCount: 3, shiftKey: false }), 0);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: 1, totalCount: 3, shiftKey: false }), null);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: 1, totalCount: 3, shiftKey: true }), null);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: -1, totalCount: 3, shiftKey: false }), 0);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: -1, totalCount: 3, shiftKey: true }), 2);
  assert.equal(computeFocusTrapWrapIndex({ currentIndex: 0, totalCount: 0, shiftKey: false }), null);

  // Modal ARIA markup
  const modalHtml = renderToStaticMarkup(
    React.createElement(GlassModal, {
      open: true,
      onClose: () => undefined,
      title: 'Confirm Security Action',
      subtitle: 'Re-enter your passphrase to continue.',
      children: React.createElement('button', { type: 'button' }, 'Confirm'),
    })
  );
  assert.match(modalHtml, /role="dialog"/);
  assert.match(modalHtml, /aria-modal="true"/);
  assert.match(modalHtml, /aria-labelledby="[^"]+-modal-title"/);
  assert.match(modalHtml, /aria-describedby="[^"]+-modal-subtitle"/);
  assert.match(modalHtml, /role="presentation"/);

  // Drawer ARIA markup
  const drawerHtml = renderToStaticMarkup(
    React.createElement(GlassDrawer, {
      open: true,
      onClose: () => undefined,
      ariaLabel: 'Technical Inspector',
      side: 'right',
      children: React.createElement('div', null, 'Inspector content'),
    })
  );
  assert.match(drawerHtml, /role="dialog"/);
  assert.match(drawerHtml, /aria-modal="true"/);
  assert.match(drawerHtml, /aria-label="Technical Inspector"/);
  assert.match(drawerHtml, /h-dvh/);

  // Closed dialogs render nothing
  assert.equal(
    renderToStaticMarkup(
      React.createElement(GlassModal, {
        open: false,
        onClose: () => undefined,
        title: 'Hidden',
        children: React.createElement('div', null, 'Body'),
      })
    ),
    ''
  );

  // Verify focus restoration + scroll lock helper wired in LiquidGlass source
  const lgSrc = readProjectFile('src/components/LiquidGlass.tsx');
  assert.match(lgSrc, /acquireBodyScrollLock/);
  assert.match(lgSrc, /triggerEl\.focus\(\)/);
  assert.match(lgSrc, /e\.key === 'Escape'/);
});

test('Audit 4: All 21 remaining NavSectionId routes remain present with accessible mobile drawer and safe-area main padding', () => {
  const appSrc = readProjectFile('src/App.tsx');
  const expectedIds = [
    'dashboard',
    'studio-inbox',
    'bots',
    'pairing',
    'features',
    'lists',
    'post-story',
    'contacts',
    'scheduler-broadcast',
    'personal-reminders',
    'personal-vault',
    'plugins-ecosystem',
    'automation-studio',
    'routing-control',
    'private-forwarder',
    'qr-pdf-tools',
    'system-control',
    'logs',
    'architecture',
    'github',
    'about',
  ];

  for (const id of expectedIds) {
    assert.equal(appSrc.includes(`id: '${id}'`), true, `Missing nav item id: ${id}`);
  }
  assert.equal(expectedIds.length, 21);
  for (const removedId of ['business-store', 'payment-settings', 'student-workspace']) {
    assert.equal(appSrc.includes(`id: '${removedId}'`), false, `Removed nav item still present: ${removedId}`);
  }
  assert.match(appSrc, /id="mobile-nav-drawer"/);
  assert.match(appSrc, /aria-controls="mobile-nav-drawer"/);
  assert.match(appSrc, /aria-expanded=\{mobileNavOpen\}/);
  assert.match(appSrc, /aria-current=\{active \? 'page' : undefined\}/);
  assert.match(appSrc, /useDialogAccessibility\(/);
  assert.match(appSrc, /pb-\[calc\(5\.75rem\+env\(safe-area-inset-bottom,0px\)\)\]/);
  assert.match(appSrc, /isDrawerSectionActive/);
});

test('Audit 5: Windowed log rendering preserves order, prevents loss/duplication, respects auto-scroll pause, and exports all matching logs', () => {
  const total = 200;
  const entries: BotLogEntry[] = Array.from({ length: total }, (_, idx) => ({
    id: `log-${idx}`,
    timestampMs: 1_700_000_000_000 + idx * 1000,
    category: idx % 2 === 0 ? 'SYSTEM' : 'CONNECTION',
    severity: idx % 5 === 0 ? 'SUCCESS' : idx % 7 === 0 ? 'WARN' : 'INFO',
    message: `Event message #${idx}`,
  }));

  // Windowed mode slices latest 120 without mutating original array
  const windowed = getVisibleLogWindow(entries, false, DEFAULT_LOG_WINDOW_SIZE);
  assert.equal(windowed.isWindowed, true);
  assert.equal(windowed.visibleEntries.length, DEFAULT_LOG_WINDOW_SIZE);
  assert.equal(windowed.hiddenCount, total - DEFAULT_LOG_WINDOW_SIZE);
  assert.equal(windowed.visibleEntries[0].id, 'log-80');
  assert.equal(windowed.visibleEntries[windowed.visibleEntries.length - 1].id, 'log-199');
  assert.equal(entries.length, total);

  // Expanded mode returns all entries with zero duplicates
  const expanded = getVisibleLogWindow(entries, true, DEFAULT_LOG_WINDOW_SIZE);
  assert.equal(expanded.isWindowed, false);
  assert.equal(expanded.hiddenCount, 0);
  assert.equal(expanded.visibleEntries.length, total);
  assert.equal(new Set(expanded.visibleEntries.map((e) => e.id)).size, total);

  // Auto-scroll guard
  assert.equal(shouldAutoScrollLogs({ autoScroll: true, userScrolledUp: false }), true);
  assert.equal(shouldAutoScrollLogs({ autoScroll: true, userScrolledUp: true }), false);
  assert.equal(shouldAutoScrollLogs({ autoScroll: false, userScrolledUp: false }), false);
  assert.equal(shouldAutoScrollLogs({ autoScroll: false, userScrolledUp: true }), false);

  // Export formats ALL filtered entries, not just the 120-row window
  const exported = formatExportedLogsText(entries, (ms) => String(ms));
  const exportedLines = exported.split('\n');
  assert.equal(exportedLines.length, total);
  assert.match(exportedLines[0], /Event message #0/);
  assert.match(exportedLines[total - 1], /Event message #199/);

  // LogsBridgeView wires scroll anchor preservation, collapse toggle, and delayed URL revoke
  const logsSrc = readProjectFile('src/components/LogsBridgeView.tsx');
  assert.match(logsSrc, /pendingScrollAnchorRef/);
  assert.match(logsSrc, /handleToggleShowAllLogs/);
  assert.match(logsSrc, /Collapse to Latest/);
  assert.match(logsSrc, /setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 1000\)/);
});
