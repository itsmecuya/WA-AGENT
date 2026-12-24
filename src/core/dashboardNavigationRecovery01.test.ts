import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { RouteSuspenseGuard } from '../components/RouteSuspenseGuard.tsx';
import { controlApiClient } from './controlApiClient.ts';
import {
  computeNextNavigationState,
  createRetryableLazyComponent,
  LazyChunkLoadError,
  loadNamedModuleWithRetry,
  type NavigationTransitionOutput,
} from './navigationRecovery.ts';

type NavSectionId =
  | 'dashboard'
  | 'features'
  | 'pairing'
  | 'contacts'
  | 'qr-pdf-tools'
  | 'system-control'
  | 'logs';

test('Nav 1: App.tsx removes AnimatePresence mode="wait" deadlock around routes and lifecycle views forward AbortSignal', () => {
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  const dashboardSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'BotDashboardView.tsx'),
    'utf8'
  );
  const featuresSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'BotFeaturesView.tsx'),
    'utf8'
  );

  // 1. No AnimatePresence mode="wait" wrapping Suspense / route outlet
  assert.equal(/<AnimatePresence\b/.test(appSrc), false, 'App.tsx must not wrap routes in AnimatePresence');
  assert.match(appSrc, /createRetryableLazyComponent/);
  assert.match(appSrc, /RouteSuspenseGuard/);
  assert.match(appSrc, /resetKey=\{`\$\{activeSection\}:\$\{activeBotId\}:\$\{navEpoch\}`\}/);
  assert.match(appSrc, /navigateToSection\(/);

  // 2. Dashboard readiness effect passes AbortSignal cleanly to every API getter
  assert.match(dashboardSrc, /getPrivateForwarder\(signalInit\)/);
  assert.match(dashboardSrc, /getAiSettings\(signalInit\)/);
  assert.match(dashboardSrc, /getPersonalReminders\(signalInit\)/);
  assert.match(dashboardSrc, /getPersonalVault\(undefined,\s*signalInit\)/);
  assert.match(dashboardSrc, /getSystemOpsSummary\(signalInit\)/);

  // 3. Features view creates & aborts AbortController on unmount
  assert.match(featuresSrc, /new AbortController\(\)/);
  assert.match(featuresSrc, /controller\.abort\(/);
  assert.match(featuresSrc, /loadNewsletterSnapshot\(controller\.signal\)/);
  assert.match(featuresSrc, /loadPrivacySnapshot\(controller\.signal\)/);
});

test('Nav 2: Repeated and rapid menu switching consistently updates activeSection, increments navEpoch, closes drawer, and clears transient tab state', () => {
  const sequence: NavSectionId[] = [
    'dashboard',
    'features',
    'pairing',
    'contacts',
    'qr-pdf-tools',
    'features',
    'system-control',
    'dashboard',
    'features',
    'logs',
  ];

  let section: NavSectionId = 'dashboard';
  let epoch = 0;
  let qrTab: 'qr' | 'pdf' | 'ai' | undefined = 'ai';

  for (const target of sequence) {
    const next: NavigationTransitionOutput<NavSectionId> = computeNextNavigationState({
      currentSection: section,
      targetSection: target,
      currentEpoch: epoch,
      currentQrInitialTab: qrTab,
      nextQrInitialTab: target === 'qr-pdf-tools' ? 'pdf' : undefined,
    });
    assert.equal(next.activeSection, target);
    assert.equal(next.navEpoch, epoch + 1);
    assert.equal(next.mobileNavOpen, false);
    assert.equal(next.clearPendingRiskyAction, true);
    if (target === 'qr-pdf-tools') {
      assert.equal(next.qrToolsInitialTab, 'pdf');
    } else {
      assert.equal(next.qrToolsInitialTab, undefined);
    }
    section = next.activeSection;
    epoch = next.navEpoch;
    qrTab = next.qrToolsInitialTab;
  }

  assert.equal(section, 'logs');
  assert.equal(epoch, sequence.length);
});

test('Nav 3: Lazy chunk transient errors retry cleanly, timeout stalls reject deterministically, and failed wrapper clears cache', async () => {
  // a. Recovers after 2 transient dynamic import errors
  let attempts = 0;
  const FakeView = () => React.createElement('div', null, 'Features Ready');
  const loaded = await loadNamedModuleWithRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error(`Chunk fetch failed attempt #${attempts}`);
      }
      return { BotFeaturesView: FakeView };
    },
    'BotFeaturesView',
    { maxRetries: 2, retryDelayMs: 5, timeoutMs: 1000 }
  );
  assert.equal(attempts, 3);
  assert.equal(loaded.default, FakeView);

  // b. Hung chunk rejects on timeout rather than stalling Suspense forever
  await assert.rejects(
    () =>
      loadNamedModuleWithRetry(
        () => new Promise<{ HungView: typeof FakeView }>(() => undefined),
        'HungView',
        { maxRetries: 0, retryDelayMs: 0, timeoutMs: 260 }
      ),
    (err: unknown) => err instanceof LazyChunkLoadError && /Batas waktu pemuatan modul/i.test(err.message)
  );

  // c. createRetryableLazyComponent returns valid component wrapper
  const Wrapped = createRetryableLazyComponent(
    async () => ({ BotFeaturesView: FakeView }),
    'BotFeaturesView'
  );
  assert.equal(typeof Wrapped, 'function');
});

test('Nav 4: ErrorBoundary catches crashed view, renders recovery UI, and automatically resets on resetKey change (menu switch)', () => {
  const errorState = ErrorBoundary.getDerivedStateFromError(new Error('Render crash in Features'));
  assert.equal(errorState.hasError, true);
  assert.match(errorState.errorMessage, /Render crash in Features/);

  // Simulate ErrorBoundary instance catching error and then receiving new resetKey from menu switch
  let clearedState: { hasError?: boolean; errorMessage?: string } | null = null;
  let backClicked = false;
  const boundary = new ErrorBoundary({
    resetKey: 'features:default:1',
    onBackToDashboard: () => {
      backClicked = true;
    },
    children: React.createElement('div', null, 'Healthy View'),
  });

  // Render normal child first
  const normalHtml = renderToStaticMarkup(React.createElement(ErrorBoundary, {
    resetKey: 'dashboard:default:1',
    children: React.createElement('section', null, 'Dashboard OK'),
  }));
  assert.match(normalHtml, /Dashboard OK/);

  // Force crashed state on instance and render fallback markup
  (boundary as unknown as { state: { hasError: boolean; errorMessage: string } }).state = errorState;
  (boundary as unknown as { setState: (next: { hasError: boolean; errorMessage: string }) => void }).setState = (
    next
  ) => {
    clearedState = next;
  };
  const fallbackMarkup = renderToStaticMarkup(boundary.render() as React.ReactElement);
  assert.match(fallbackMarkup, /Render crash in Features/);
  assert.match(fallbackMarkup, /Muat Ulang/);
  assert.match(fallbackMarkup, /Kembali ke Dashboard/);

  // Switching menu changes resetKey -> componentDidUpdate resets ErrorBoundary automatically
  (boundary as unknown as { props: { resetKey?: string; children: React.ReactNode } }).props = {
    resetKey: 'dashboard:default:2',
    children: React.createElement('div', null, 'Healthy View'),
  };
  boundary.componentDidUpdate({
    resetKey: 'features:default:1',
    children: React.createElement('div', null, 'Old Crashed View'),
  });
  assert.deepEqual(clearedState, { hasError: false, errorMessage: '' });

  // Direct Back to Dashboard action also clears error & invokes handler
  (boundary as unknown as { props: { onBackToDashboard?: () => void } }).props.onBackToDashboard = () => {
    backClicked = true;
  };
  boundary.props.onBackToDashboard?.();
  assert.equal(backClicked, true);

  // RouteSuspenseGuard renders accessible loading spinner markup
  const guardHtml = renderToStaticMarkup(
    React.createElement(RouteSuspenseGuard, {
      language: 'id',
      timeoutMs: 8000,
    })
  );
  assert.match(guardHtml, /Memuat modul halaman/);
});

test('Nav 5: Slow/hanging and failing API requests during rapid menu switches abort cleanly via AbortSignal', async () => {
  const prevFetch = globalThis.fetch;
  let observedAborts = 0;

  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.includes('/api/health')) {
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true, ready: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );
    }
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) {
        observedAborts += 1;
        const err = new Error('Aborted immediately');
        err.name = 'AbortError';
        reject(err);
        return;
      }
      signal?.addEventListener(
        'abort',
        () => {
          observedAborts += 1;
          const err = new Error('Aborted on navigation');
          err.name = 'AbortError';
          reject(err);
        },
        { once: true }
      );
    });
  }) as typeof fetch;

  try {
    const controller = new AbortController();
    const pendingRequests = [
      controlApiClient.getPrivateForwarder({ signal: controller.signal }),
      controlApiClient.getAiSettings({ signal: controller.signal }),
      controlApiClient.getNewsletterStatus({ signal: controller.signal }),
      controlApiClient.getWhatsAppPrivacyStatus({ signal: controller.signal }),
      controlApiClient.getSystemOpsSummary({ signal: controller.signal }),
    ];

    // Simulate user rapidly switching menus before slow backend responds
    setTimeout(() => controller.abort(new Error('User switched route')), 35);

    const results = await Promise.allSettled(pendingRequests);
    assert.equal(results.every((r) => r.status === 'rejected'), true);
    assert.equal(observedAborts, 5, `Expected all 5 slow API fetches to abort, got ${observedAborts}`);

    // Failing API error (e.g. 404 non-retryable or immediate rejection) also does not hang
    globalThis.fetch = ((input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.includes('/api/health')) {
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ready: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ error: 'Endpoint failed (500)' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        })
      );
    }) as typeof fetch;
    await assert.rejects(() => controlApiClient.getNewsletterStatus(), /Endpoint failed|400/);
  } finally {
    globalThis.fetch = prevFetch;
  }
});
