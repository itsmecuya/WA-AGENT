import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { createBotApiRouter } from './apiController.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager, getContactInitialLetter, isNamedContact } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import type {
  BotActivityStats,
  CapturedStatusMedia,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  SyncedContact,
} from './types.ts';
import type { WhatsAppBotRuntime } from './whatsappRuntime.ts';

import { ContactsMediaView } from '../src/components/ContactsMediaView.tsx';
import { ErrorBoundary } from '../src/components/ErrorBoundary.tsx';
import { DEFAULT_AUTOREADSTORY_CONFIG, MockAutoReadStoryBridge } from '../src/core/botBridge.ts';
import {
  DEFAULT_CONTACTS_PAGE_SIZE,
  DEFAULT_MEDIA_PAGE_SIZE,
  PagedLoaderController,
  clearPersistedContactsMediaState,
  getPersistedContactsMediaState,
  groupContactsByMode,
  groupMediaByDate,
  groupMediaByKind,
  isSafeMediaUrl,
  mergeUniqueByKey,
  normalizeContactRecord,
  normalizeMediaRecord,
  savePersistedContactsMediaState,
} from '../src/core/contactsMediaState.ts';
import { WebBackendBotBridge } from '../src/core/webBackendBridge.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeEmptyStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
  };
}

function createRealStoryHandler(tmpDir: string, contacts: ContactManager): StoryAndMediaHandler {
  const cfg = new ConfigManager(tmpDir);
  const logger = new StructuredBotLogger();
  let stats = makeEmptyStats();
  return new StoryAndMediaHandler(tmpDir, cfg, contacts, logger, {
    getStats: () => stats,
    patchStats: (updater) => {
      stats = updater(stats);
    },
    rememberSentId: () => {},
  });
}

function writeMinimalPng(filePath: string): void {
  // Valid 1x1 transparent PNG
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.from(pngBase64, 'base64'));
}

async function startApiTestServer(tmpDir: string): Promise<{
  baseUrl: string;
  contactManager: ContactManager;
  storyHandler: StoryAndMediaHandler;
  configManager: ConfigManager;
  close: () => Promise<void>;
}> {
  const configManager = new ConfigManager(tmpDir);
  const contactManager = new ContactManager(tmpDir);
  const storyHandler = createRealStoryHandler(tmpDir, contactManager);

  const runtimeFacade = {
    getBotId: () => 'default',
    getConfig: () => configManager.get(),
    getContacts: () => contactManager.getAll(),
    getContactsCount: () => contactManager.getCount(),
    queryContactsPaginated: (query: PaginatedContactsQuery = {}) => {
      const cfg = configManager.get();
      return contactManager.queryPaginated({
        ...query,
        blackList: cfg.blackList ?? [],
        whiteList: cfg.whiteList ?? [],
        priorityNumbers: cfg.priorityNumbers ?? [],
      });
    },
    syncContacts: async () => contactManager.syncFromSocket(null),
    getCapturedMedia: () => storyHandler.getCapturedMedia(),
    getCapturedMediaCount: () => storyHandler.getCapturedMediaCount(),
    queryCapturedMediaPaginated: (query: PaginatedMediaQuery = {}) =>
      storyHandler.queryCapturedMediaPaginated(query),
    getCapturedMediaById: (id: string) => storyHandler.getCapturedMediaById(id),
    getDownloadsBaseDir: () => configManager.getDownloadsBaseDir(),
  } as unknown as WhatsAppBotRuntime;

  const app = express();
  app.use('/api', createBotApiRouter(runtimeFacade));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    contactManager,
    storyHandler,
    configManager,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function generateMockContacts(count: number): SyncedContact[] {
  const list: SyncedContact[] = [];
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < count; i += 1) {
    const num = `62812${String(1000000 + i).padStart(7, '0')}`;
    const isUnnamed = i % 5 === 0;
    const ch = alphabet[i % alphabet.length];
    list.push({
      jid: `${num}@s.whatsapp.net`,
      phoneNumber: num,
      name: isUnnamed ? num : `${ch}lpha Contact ${i}`,
      notify: isUnnamed ? undefined : `Nick_${i}`,
      lastSyncedAtMs: 1_760_000_000_000 + i * 1000,
    });
  }
  return list;
}

function generateMockMedia(count: number): CapturedStatusMedia[] {
  const kinds: Array<'IMAGE' | 'VIDEO' | 'AUDIO'> = ['IMAGE', 'IMAGE', 'VIDEO', 'AUDIO'];
  const list: CapturedStatusMedia[] = [];
  const baseTs = 1_760_000_000_000;
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[i % kinds.length];
    const source = i % 7 === 0 ? 'VIEW_ONCE' : 'STATUS_STORY';
    const ext = kind === 'IMAGE' ? 'jpg' : kind === 'VIDEO' ? 'mp4' : 'ogg';
    const mime =
      kind === 'IMAGE' ? 'image/jpeg' : kind === 'VIDEO' ? 'video/mp4' : 'audio/ogg';
    list.push({
      id: `media_${String(i).padStart(5, '0')}`,
      senderJid: `62813${String(100000 + (i % 500)).padStart(6, '0')}@s.whatsapp.net`,
      senderName: `Sender ${i % 120}`,
      kind,
      source,
      fileName: `${source.toLowerCase()}_item_${i}.${ext}`,
      mimeType: mime,
      sizeLabel: `${120 + (i % 900)} KB`,
      caption: i % 3 === 0 ? `Promo katalog #${i}` : undefined,
      capturedAtMs: baseTs + i * 60_000,
      originalTimestampMs: baseTs + i * 60_000,
      localRelativePath: `status/62813000000/${source.toLowerCase()}_item_${i}.${ext}`,
      forwardedToOwner: i % 4 === 0,
    });
  }
  return list;
}

test('Scenario 1 & 2: ContactsMediaView renders MEDIA tab first (default active) and KONTAK second, supports tab switching', () => {
  clearPersistedContactsMediaState();
  const sampleMedia = generateMockMedia(3);
  const sampleContacts = generateMockContacts(3);

  const htmlDefault = renderToStaticMarkup(
    React.createElement(ContactsMediaView, {
      botId: 'bot-order-test',
      config: DEFAULT_AUTOREADSTORY_CONFIG,
      contacts: sampleContacts,
      capturedMedia: sampleMedia,
      busy: false,
      onSyncContacts: async () => {},
      onUpdateConfig: async () => {},
      getMediaFileUrl: (id, dl) => `/api/bot/media/${id}/file${dl ? '?download=1' : ''}`,
      getMediaThumbnailUrl: (id, w) => `/api/bot/media/${id}/thumb?w=${w ?? 320}`,
    })
  );

  const mediaTabIdx = htmlDefault.indexOf('data-tab="media"');
  const contactsTabIdx = htmlDefault.indexOf('data-tab="contacts"');
  assert.ok(mediaTabIdx > -1, 'MEDIA tab button must render');
  assert.ok(contactsTabIdx > -1, 'KONTAK tab button must render');
  assert.ok(mediaTabIdx < contactsTabIdx, 'MEDIA tab MUST appear before KONTAK tab');
  assert.match(htmlDefault, /id="panel-media"/, 'MEDIA panel must be active by default');
  assert.doesNotMatch(htmlDefault, /id="panel-contacts"/, 'KONTAK panel must not be merged into default scroll');

  const htmlContacts = renderToStaticMarkup(
    React.createElement(ContactsMediaView, {
      botId: 'bot-order-test',
      initialTab: 'contacts',
      config: DEFAULT_AUTOREADSTORY_CONFIG,
      contacts: sampleContacts,
      capturedMedia: sampleMedia,
      busy: false,
      onSyncContacts: async () => {},
      onUpdateConfig: async () => {},
    })
  );
  assert.match(htmlContacts, /id="panel-contacts"/, 'KONTAK panel renders cleanly when switched');
  assert.doesNotMatch(htmlContacts, /id="panel-media"/, 'MEDIA panel hidden when KONTAK tab is active');
});

test('Scenario 3: Empty data renders clean empty states without blank screen or crash', () => {
  clearPersistedContactsMediaState();
  const emptyMediaHtml = renderToStaticMarkup(
    React.createElement(ContactsMediaView, {
      botId: 'bot-empty',
      config: DEFAULT_AUTOREADSTORY_CONFIG,
      contacts: [],
      capturedMedia: [],
      busy: false,
      onSyncContacts: async () => {},
      onUpdateConfig: async () => {},
    })
  );
  assert.match(emptyMediaHtml, /Belum ada media tersimpan/);

  const emptyContactsHtml = renderToStaticMarkup(
    React.createElement(ContactsMediaView, {
      botId: 'bot-empty',
      initialTab: 'contacts',
      config: DEFAULT_AUTOREADSTORY_CONFIG,
      contacts: [],
      capturedMedia: [],
      busy: false,
      onSyncContacts: async () => {},
      onUpdateConfig: async () => {},
    })
  );
  assert.match(emptyContactsHtml, /Belum ada kontak tersinkron/);
});

test('Scenario 4 & 5: PagedLoaderController handles API timeout, HTTP error, and successful retry', async () => {
  const states: Array<{ error: string | null; count: number; loading: boolean }> = [];
  const loader = new PagedLoaderController<{ id: string }, { total: number }>(
    (item) => item.id,
    (s) => states.push({ error: s.error, count: s.items.length, loading: s.loadingInitial })
  );

  // Timeout simulation (request hangs longer than 40ms timeout)
  const timedOutOk = await loader.loadInitial(
    'media|q=|all',
    (_offset, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      }),
    { timeoutMs: 40, lang: 'id' }
  );
  assert.equal(timedOutOk, false);
  assert.match(loader.getState().error ?? '', /batas waktu/i);

  // API HTTP 500 error simulation
  const errOk = await loader.loadInitial(
    'media|q=|all',
    async () => {
      throw new Error('HTTP 500 Internal Server Error');
    },
    { force: true, lang: 'id' }
  );
  assert.equal(errOk, false);
  assert.match(loader.getState().error ?? '', /HTTP 500/);

  // Retry succeeds cleanly
  const retryOk = await loader.loadInitial(
    'media|q=|all',
    async () => ({
      items: [{ id: 'm1' }, { id: 'm2' }],
      meta: { total: 2 },
      hasMore: false,
      nextOffset: null,
    }),
    { force: true, lang: 'id' }
  );
  assert.equal(retryOk, true);
  assert.equal(loader.getState().error, null);
  assert.equal(loader.getState().items.length, 2);
  assert.ok(states.some((s) => s.loading === true), 'Loading indicator state must be emitted');
});

test('Scenario 6: Broken / missing thumbnail HTTP 404 & security path traversal do not crash server or sibling cards', async () => {
  const tmpDir = makeTempDir('cuyara-fix005-thumb-');
  const srv = await startApiTestServer(tmpDir);
  try {
    const downloadsDir = srv.configManager.getDownloadsBaseDir();
    const validRel = path.join('status', '62812000001', 'good.png');
    writeMinimalPng(path.join(downloadsDir, validRel));

    const mediaIndexPath = path.join(tmpDir, 'media_index.json');
    const records: CapturedStatusMedia[] = [
      {
        id: 'good-img',
        senderJid: '62812000001@s.whatsapp.net',
        senderName: 'Budi',
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: 'good.png',
        mimeType: 'image/png',
        sizeLabel: '68 B',
        capturedAtMs: Date.now(),
        localRelativePath: validRel,
      },
      {
        id: 'missing-img',
        senderJid: '62812000001@s.whatsapp.net',
        senderName: 'Budi',
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: 'missing.jpg',
        mimeType: 'image/jpeg',
        sizeLabel: '12 KB',
        capturedAtMs: Date.now() - 1000,
        localRelativePath: 'status/62812000001/does-not-exist.jpg',
      },
      {
        id: 'escape-img',
        senderJid: '62812000001@s.whatsapp.net',
        senderName: 'Attacker',
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: 'secret.txt',
        mimeType: 'image/png',
        sizeLabel: '1 KB',
        capturedAtMs: Date.now() - 2000,
        localRelativePath: '../../etc/passwd',
      },
    ];
    fs.writeFileSync(mediaIndexPath, JSON.stringify(records, null, 2), 'utf8');

    // Re-open server so StoryAndMediaHandler loads media_index.json
    await srv.close();
    const srv2 = await startApiTestServer(tmpDir);
    try {
      const okRes = await fetch(`${srv2.baseUrl}/api/bot/media/good-img/thumb?w=320`);
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff');
      const etag = okRes.headers.get('etag');
      assert.ok(etag && etag.length > 4, 'ETag header must be returned');

      // Conditional 304 Not Modified
      const cachedRes = await fetch(`${srv2.baseUrl}/api/bot/media/good-img/thumb?w=320`, {
        headers: { 'If-None-Match': etag },
      });
      assert.equal(cachedRes.status, 304);

      // Missing file returns clean 404 JSON
      const missingRes = await fetch(`${srv2.baseUrl}/api/bot/media/missing-img/thumb?w=320`);
      assert.equal(missingRes.status, 404);

      // Path traversal inside localRelativePath returns 403
      const escapeRes = await fetch(`${srv2.baseUrl}/api/bot/media/escape-img/thumb?w=320`);
      assert.equal(escapeRes.status, 403);

      // Encoded traversal in media id returns 400
      const badIdRes = await fetch(`${srv2.baseUrl}/api/bot/media/..%2Fsecret/thumb`);
      assert.equal(badIdRes.status, 400);

      // Verify unsafe URL schemes rejected by client validator
      assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
      assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
      assert.equal(isSafeMediaUrl('//evil.example/a.jpg'), false);
      assert.equal(isSafeMediaUrl('/api/bot/media/good-img/thumb?w=320'), true);
      assert.equal(isSafeMediaUrl('https://localhost:3000/api/bot/media/good-img/file'), true);
    } finally {
      await srv2.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 7, 8, 9, 10, 11: Real HTTP pagination, search (case-insensitive, preserves original casing), dynamic real categories, and legacy backward compatibility', async () => {
  const tmpDir = makeTempDir('cuyara-fix005-api-');
  try {
    const sampleContacts: SyncedContact[] = [
      { jid: '628111000001@s.whatsapp.net', phoneNumber: '628111000001', name: 'Andi Wijaya', notify: 'AndiW', lastSyncedAtMs: 1000 },
      { jid: '628111000002@s.whatsapp.net', phoneNumber: '628111000002', name: 'Budi Santoso', notify: 'BudSan', lastSyncedAtMs: 1000 },
      { jid: '628111000003@s.whatsapp.net', phoneNumber: '628111000003', name: '628111000003', lastSyncedAtMs: 1000 },
      { jid: '628111000004@s.whatsapp.net', phoneNumber: '628111000004', name: 'Citra Lestari', notify: 'CLestari', lastSyncedAtMs: 1000 },
      { jid: '628111000005@s.whatsapp.net', phoneNumber: '628111000005', name: 'Dina Putri', lastSyncedAtMs: 1000 },
    ];
    fs.writeFileSync(path.join(tmpDir, 'contacts.json'), JSON.stringify(sampleContacts), 'utf8');

    // Only IMAGE and VIDEO exist — AUDIO/DOCUMENT must NOT appear in availableKinds!
    const sampleMedia: CapturedStatusMedia[] = [
      {
        id: 'img-1',
        senderJid: '628111000001@s.whatsapp.net',
        senderName: 'Andi Wijaya',
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: 'status_promo_ramadan.jpg',
        mimeType: 'image/jpeg',
        sizeLabel: '180 KB',
        caption: 'Diskon Besar Hari Ini',
        capturedAtMs: 1_760_000_300_000,
        localRelativePath: 'status/628111000001/status_promo_ramadan.jpg',
      },
      {
        id: 'vid-1',
        senderJid: '628111000002@s.whatsapp.net',
        senderName: 'Budi Santoso',
        kind: 'VIDEO',
        source: 'VIEW_ONCE',
        fileName: 'viewonce_demo.mp4',
        mimeType: 'video/mp4',
        sizeLabel: '2.1 MB',
        caption: 'Demo Produk Baru',
        capturedAtMs: 1_760_000_200_000,
        localRelativePath: 'viewonce/628111000002/viewonce_demo.mp4',
      },
      {
        id: 'img-2',
        senderJid: '628111000004@s.whatsapp.net',
        senderName: 'Citra Lestari',
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: 'status_banner.png',
        mimeType: 'image/png',
        sizeLabel: '95 KB',
        capturedAtMs: 1_760_000_100_000,
        localRelativePath: 'status/628111000004/status_banner.png',
      },
    ];
    fs.writeFileSync(path.join(tmpDir, 'media_index.json'), JSON.stringify(sampleMedia), 'utf8');

    const srv = await startApiTestServer(tmpDir);
    try {
      // Legacy endpoints without pagination params MUST still return plain JSON arrays
      const legacyContacts = (await (await fetch(`${srv.baseUrl}/api/bot/contacts`)).json()) as SyncedContact[];
      assert.ok(Array.isArray(legacyContacts) && legacyContacts.length === 5);
      const legacyMedia = (await (await fetch(`${srv.baseUrl}/api/bot/media`)).json()) as CapturedStatusMedia[];
      assert.ok(Array.isArray(legacyMedia) && legacyMedia.length === 3);

      // Media pagination + real availableKinds (no fake AUDIO/DOCUMENT)
      const mediaPage1 = (await (
        await fetch(`${srv.baseUrl}/api/bot/media?paginated=1&limit=2&offset=0`)
      ).json()) as PaginatedMediaResponse;
      assert.equal(mediaPage1.items.length, 2);
      assert.equal(mediaPage1.total, 3);
      assert.equal(mediaPage1.hasMore, true);
      assert.equal(mediaPage1.nextOffset, 2);
      assert.deepEqual(mediaPage1.availableKinds, ['IMAGE', 'VIDEO']);
      assert.equal(mediaPage1.kindCounts.IMAGE, 2);
      assert.equal(mediaPage1.kindCounts.VIDEO, 1);
      assert.equal(mediaPage1.kindCounts.AUDIO, undefined);

      // Media search (caption + case-insensitive)
      const mediaSearch = (await (
        await fetch(`${srv.baseUrl}/api/bot/media?q=DISKON`)
      ).json()) as PaginatedMediaResponse;
      assert.equal(mediaSearch.items.length, 1);
      assert.equal(mediaSearch.items[0].id, 'img-1');

      // Media category filter
      const mediaVid = (await (
        await fetch(`${srv.baseUrl}/api/bot/media?kind=VIDEO`)
      ).json()) as PaginatedMediaResponse;
      assert.equal(mediaVid.items.length, 1);
      assert.equal(mediaVid.items[0].id, 'vid-1');

      // Limit clamping security check (>100 capped to 100)
      const clamped = (await (
        await fetch(`${srv.baseUrl}/api/bot/media?limit=99999&offset=-50`)
      ).json()) as PaginatedMediaResponse;
      assert.equal(clamped.limit, 100);
      assert.equal(clamped.offset, 0);

      // Contact pagination + facet counts
      const cPage1 = (await (
        await fetch(`${srv.baseUrl}/api/bot/contacts?limit=2&offset=0`)
      ).json()) as PaginatedContactsResponse;
      assert.equal(cPage1.items.length, 2);
      assert.equal(cPage1.total, 5);
      assert.equal(cPage1.hasMore, true);
      assert.equal(cPage1.nextOffset, 2);
      assert.equal(cPage1.counts.named, 4);
      assert.equal(cPage1.counts.unnamed, 1);

      // Contact case-insensitive search MUST preserve original contact name casing!
      const cSearch = (await (
        await fetch(`${srv.baseUrl}/api/bot/contacts?q=aNdI%20wIjAyA`)
      ).json()) as PaginatedContactsResponse;
      assert.equal(cSearch.items.length, 1);
      assert.equal(cSearch.items[0].name, 'Andi Wijaya');
      assert.equal(cSearch.items[0].notify, 'AndiW');

      // Letter filter
      const cLetter = (await (
        await fetch(`${srv.baseUrl}/api/bot/contacts?letter=C`)
      ).json()) as PaginatedContactsResponse;
      assert.equal(cLetter.items.length, 1);
      assert.equal(cLetter.items[0].name, 'Citra Lestari');

      // Grouping helpers
      assert.equal(isNamedContact(sampleContacts[0]), true);
      assert.equal(isNamedContact(sampleContacts[2]), false);
      assert.equal(getContactInitialLetter(sampleContacts[2]), '#');
      const groupedContacts = groupContactsByMode(sampleContacts, 'SAVED_STATUS', 'id');
      assert.equal(groupedContacts.length, 2);
      const normMedia = sampleMedia.map((m) => normalizeMediaRecord(m)!);
      assert.equal(groupMediaByKind(normMedia, 'id').length, 2);
      assert.ok(groupMediaByDate(normMedia, 'id', 1_760_000_400_000).length >= 1);
    } finally {
      await srv.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 12 & 15: Infinite scroll deduplication, no duplicate offset refetch, and stale response ignored when switching tabs mid-load', async () => {
  const fetchedOffsets: number[] = [];
  const loader = new PagedLoaderController<{ id: string }, { total: number }>(
    (item) => item.id,
    () => {}
  );

  // Page 1 (offset 0)
  await loader.loadInitial('contacts|all', async (offset) => {
    fetchedOffsets.push(offset);
    return {
      items: [{ id: 'c1' }, { id: 'c2' }],
      meta: { total: 4 },
      hasMore: true,
      nextOffset: 2,
    };
  });

  // Calling loadInitial with same key without force MUST NOT refetch offset 0
  const redundant = await loader.loadInitial('contacts|all', async (offset) => {
    fetchedOffsets.push(offset);
    return { items: [], meta: { total: 4 }, hasMore: false, nextOffset: null };
  });
  assert.equal(redundant, false);
  assert.deepEqual(fetchedOffsets, [0]);

  // Page 2 with overlapping 'c2' must deduplicate cleanly
  await loader.loadNextPage('contacts|all', async (offset) => {
    fetchedOffsets.push(offset);
    return {
      items: [{ id: 'c2' }, { id: 'c3' }, { id: 'c4' }],
      meta: { total: 4 },
      hasMore: false,
      nextOffset: null,
    };
  });
  assert.deepEqual(
    loader.getState().items.map((x) => x.id),
    ['c1', 'c2', 'c3', 'c4']
  );

  // Explicit mergeUniqueByKey check
  const merged = mergeUniqueByKey([{ id: 'a', v: 1 }], [{ id: 'a', v: 2 }, { id: 'b', v: 3 }], (x) => x.id);
  assert.deepEqual(merged, [{ id: 'a', v: 2 }, { id: 'b', v: 3 }]);

  // Scenario 15: Slow request starts, then tab switches (cancel()) or query changes mid-flight
  let resolveSlow!: (v: { items: Array<{ id: string }>; meta: { total: number }; hasMore: boolean; nextOffset: null }) => void;
  let abortedFlag = false;
  const slowPromise = loader.loadInitial('media|slow', (_offset, signal) => {
    signal.addEventListener('abort', () => {
      abortedFlag = true;
    });
    return new Promise((resolve) => {
      resolveSlow = resolve;
    });
  });

  // Switch tab cancels in-flight request and loads fresh key
  const fastPromise = loader.loadInitial('media|fast', async () => ({
    items: [{ id: 'fresh-item' }],
    meta: { total: 1 },
    hasMore: false,
    nextOffset: null,
  }));
  await fastPromise;

  // Late stale response resolves AFTER fast response — MUST be ignored!
  resolveSlow({
    items: [{ id: 'stale-item' }],
    meta: { total: 1 },
    hasMore: false,
    nextOffset: null,
  });
  await slowPromise;

  assert.equal(abortedFlag, true, 'Superseded request AbortSignal must fire');
  assert.deepEqual(
    loader.getState().items.map((x) => x.id),
    ['fresh-item'],
    'Stale response must NEVER overwrite newer tab/query data'
  );
});

test('Scenario 13, 14 & 18: Scale test — 5,000 contacts & 2,500 media items paginate fast and NEVER render all items at once', () => {
  const tmpDir = makeTempDir('cuyara-fix005-scale-');
  try {
    const bigContacts = generateMockContacts(5000);
    const bigMedia = generateMockMedia(2500);
    fs.writeFileSync(path.join(tmpDir, 'contacts.json'), JSON.stringify(bigContacts), 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'media_index.json'), JSON.stringify(bigMedia), 'utf8');

    const cm = new ContactManager(tmpDir);
    const sh = createRealStoryHandler(tmpDir, cm);

    // Cold query (builds sorted cache once)
    const t0 = performance.now();
    const cPage1 = cm.queryPaginated({ limit: DEFAULT_CONTACTS_PAGE_SIZE, offset: 0 });
    const cColdMs = performance.now() - t0;

    // Warm query (hits sorted index cache)
    const t1 = performance.now();
    const cPage2 = cm.queryPaginated({ limit: DEFAULT_CONTACTS_PAGE_SIZE, offset: 40 });
    const cWarmMs = performance.now() - t1;

    // Search across 5,000 contacts
    const t2 = performance.now();
    const cSearch = cm.queryPaginated({ q: 'Contact 4999', limit: 40, offset: 0 });
    const cSearchMs = performance.now() - t2;

    assert.equal(cPage1.total, 5000);
    assert.equal(cPage1.items.length, 40);
    assert.equal(cPage1.hasMore, true);
    assert.equal(cPage2.items.length, 40);
    assert.equal(cSearch.items.length, 1);
    assert.equal(cSearch.items[0].name.endsWith('4999'), true);
    // Ensure deterministic non-overlapping pagination across page 1 & page 2
    const p1Set = new Set(cPage1.items.map((c) => c.jid));
    for (const c of cPage2.items) {
      assert.equal(p1Set.has(c.jid), false, `Duplicate contact across pages: ${c.jid}`);
    }

    // Media 2,500 items
    const t3 = performance.now();
    const mPage1 = sh.queryCapturedMediaPaginated({ limit: DEFAULT_MEDIA_PAGE_SIZE, offset: 0 });
    const mColdMs = performance.now() - t3;

    const t4 = performance.now();
    const mPage2 = sh.queryCapturedMediaPaginated({ limit: DEFAULT_MEDIA_PAGE_SIZE, offset: 30 });
    const mWarmMs = performance.now() - t4;

    const t5 = performance.now();
    const mFilter = sh.queryCapturedMediaPaginated({ kind: 'VIDEO', q: 'Promo', limit: 30, offset: 0 });
    const mFilterMs = performance.now() - t5;

    assert.equal(mPage1.total, 2500);
    assert.equal(mPage1.items.length, 30);
    assert.equal(mPage1.hasMore, true);
    assert.equal(mPage2.items.length, 30);
    assert.ok(mFilter.filteredTotal > 0 && mFilter.items.length <= 30);

    // Scenario 18: DOM / SSR render verification — MUST render ONLY 30 media cards (ZERO <video> elements!) & ONLY 40 contact cards!
    clearPersistedContactsMediaState();
    const tRenderMedia = performance.now();
    const mediaHtml = renderToStaticMarkup(
      React.createElement(ContactsMediaView, {
        botId: 'scale-bot',
        config: DEFAULT_AUTOREADSTORY_CONFIG,
        contacts: bigContacts,
        capturedMedia: bigMedia,
        busy: false,
        onSyncContacts: async () => {},
        onUpdateConfig: async () => {},
        getMediaFileUrl: (id) => `/api/bot/media/${id}/file`,
        getMediaThumbnailUrl: (id) => `/api/bot/media/${id}/thumb?w=320`,
      })
    );
    const renderMediaMs = performance.now() - tRenderMedia;

    const renderedMediaCards = (mediaHtml.match(/data-media-card="/g) ?? []).length;
    const eagerVideoTags = (mediaHtml.match(/<video\b/g) ?? []).length;
    assert.equal(renderedMediaCards, DEFAULT_MEDIA_PAGE_SIZE, 'Must render only 1 page (30) of 2,500 media items');
    assert.equal(eagerVideoTags, 0, 'Must NOT mount eager <video> decoders inside media grid');

    const tRenderContacts = performance.now();
    const contactsHtml = renderToStaticMarkup(
      React.createElement(ContactsMediaView, {
        botId: 'scale-bot',
        initialTab: 'contacts',
        config: DEFAULT_AUTOREADSTORY_CONFIG,
        contacts: bigContacts,
        capturedMedia: bigMedia,
        busy: false,
        onSyncContacts: async () => {},
        onUpdateConfig: async () => {},
      })
    );
    const renderContactsMs = performance.now() - tRenderContacts;

    const renderedContactCards = (contactsHtml.match(/data-contact-card="/g) ?? []).length;
    assert.equal(renderedContactCards, DEFAULT_CONTACTS_PAGE_SIZE, 'Must render only 1 page (40) of 5,000 contacts');

    // Sanity upper bounds so massive regressions are caught immediately
    assert.ok(cWarmMs < 200, `Warm contacts pagination too slow: ${cWarmMs.toFixed(2)}ms`);
    assert.ok(mWarmMs < 200, `Warm media pagination too slow: ${mWarmMs.toFixed(2)}ms`);

    console.log(
      `[FIX-005 PERF] contacts(5000): cold=${cColdMs.toFixed(2)}ms warm=${cWarmMs.toFixed(2)}ms search=${cSearchMs.toFixed(2)}ms ssr40=${renderContactsMs.toFixed(2)}ms | media(2500): cold=${mColdMs.toFixed(2)}ms warm=${mWarmMs.toFixed(2)}ms filter=${mFilterMs.toFixed(2)}ms ssr30=${renderMediaMs.toFixed(2)}ms`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 16: Re-opening view restores active tab, search, filters, and scroll position per botId', () => {
  clearPersistedContactsMediaState();
  savePersistedContactsMediaState('bot-alpha', {
    activeTab: 'contacts',
    contactsSearch: 'Budi',
    contactsGroup: 'NAMED',
    contactsLetter: 'B',
    contactsScrollTop: 480,
    mediaSearch: 'promo',
    mediaKind: 'IMAGE',
    mediaScrollTop: 220,
  });

  const restoredAlpha = getPersistedContactsMediaState('bot-alpha');
  assert.equal(restoredAlpha.activeTab, 'contacts');
  assert.equal(restoredAlpha.contactsSearch, 'Budi');
  assert.equal(restoredAlpha.contactsScrollTop, 480);
  assert.equal(restoredAlpha.mediaSearch, 'promo');
  assert.equal(restoredAlpha.mediaScrollTop, 220);

  // Different bot defaults cleanly back to MEDIA first!
  const defaultBeta = getPersistedContactsMediaState('bot-beta');
  assert.equal(defaultBeta.activeTab, 'media');
  assert.equal(defaultBeta.contactsSearch, '');
  assert.equal(defaultBeta.contactsScrollTop, 0);
});

test('Scenario 17: Blank screen root causes prevented — detached getMediaFileUrl works, malformed payloads never crash, ErrorBoundary renders fallback', async () => {
  // 1. Detached/unbound WebBackendBotBridge methods MUST NOT throw TypeError on this.activeBotId
  const prevWindow = (globalThis as { window?: unknown }).window;
  try {
    const bridge = new WebBackendBotBridge();
    bridge.setActiveBotId('bot-detached-test');
    const detachedFileUrl = bridge.getMediaFileUrl;
    const detachedThumbUrl = bridge.getMediaThumbnailUrl;
    assert.doesNotThrow(() => detachedFileUrl('sample_01', false));
    assert.match(detachedFileUrl('sample_01', true), /\/api\/bot\/media\/sample_01\/file/);
    assert.match(detachedFileUrl('sample_01', true), /botId=bot-detached-test/);
    assert.match(detachedThumbUrl('sample_01', 320), /\/api\/bot\/media\/sample_01\/thumb\?w=320/);
    bridge.dispose();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    }
  }

  // 2. Malformed/null contact & media entries + missing config arrays never crash render
  assert.equal(normalizeContactRecord(null), null);
  assert.equal(normalizeMediaRecord(undefined), null);
  const corruptConfig = {
    ...DEFAULT_AUTOREADSTORY_CONFIG,
    blackList: undefined as unknown as string[],
    whiteList: null as unknown as string[],
    priorityNumbers: undefined as unknown as string[],
  };
  const corruptContacts = [
    null,
    { jid: '628123456789@s.whatsapp.net', name: null, phoneNumber: undefined },
    { phoneNumber: '628987654321' },
  ] as unknown as SyncedContact[];
  const corruptMedia = [
    null,
    { id: 'broken-1', kind: 'UNKNOWN_TYPE', mimeType: 'application/pdf', capturedAtMs: Number.NaN },
  ] as unknown as CapturedStatusMedia[];

  assert.doesNotThrow(() => {
    const html = renderToStaticMarkup(
      React.createElement(ContactsMediaView, {
        botId: 'corrupt-bot',
        config: corruptConfig,
        contacts: corruptContacts,
        capturedMedia: corruptMedia,
        busy: false,
        onSyncContacts: async () => {},
        onUpdateConfig: async () => {},
        getMediaFileUrl: () => {
          throw new Error('simulated url builder error');
        },
      })
    );
    assert.match(html, /broken-1/);
  });

  // 3. ErrorBoundary static error derivation & fallback render
  const derived = ErrorBoundary.getDerivedStateFromError(new Error('Boom render crash'));
  assert.equal(derived.hasError, true);
  assert.equal(derived.errorMessage, 'Boom render crash');
  const boundaryInstance = new ErrorBoundary({
    children: React.createElement('div', null, 'child'),
    title: 'Gagal memuat',
    retryLabel: 'Coba Lagi',
  });
  boundaryInstance.state = derived;
  const fallbackHtml = renderToStaticMarkup(boundaryInstance.render() as React.ReactElement);
  assert.match(fallbackHtml, /Gagal memuat/);
  assert.match(fallbackHtml, /Coba Lagi/);
  assert.match(fallbackHtml, /Boom render crash/);

  // 4. MockAutoReadStoryBridge also supports optional paginated methods
  const mockBridge = new MockAutoReadStoryBridge();
  const mockMediaPage = await mockBridge.getCapturedMediaPage({ limit: 10, offset: 0 });
  const mockContactsPage = await mockBridge.getContactsPage({ limit: 10, offset: 0 });
  assert.equal(typeof mockMediaPage.total, 'number');
  assert.equal(typeof mockContactsPage.total, 'number');
});
