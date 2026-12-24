import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import http from 'node:http';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { PersonalReminderTodoManager, parseIngatScheduleArgs } from './personalReminderTodoManager.ts';
import { PersonalVaultManager } from './personalVaultManager.ts';
import { CommandHandler } from './commandHandler.ts';
import { createBotApiRouter } from './apiController.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('PersonalReminderTodoManager parses #ingat schedules in Asia/Jakarta, handles snooze, prevents duplicates, and persists across restarts', () => {
  const dir = makeTempDir('cuyara-rem-');
  try {
    const logger = new StructuredBotLogger(100, { botId: 'bot-1', botLabel: 'Bot 1' });
    const fixedNow = Date.parse('2026-06-15T06:00:00.000Z'); // 13:00 WIB

    const parsed1 = parseIngatScheduleArgs('15:00 bayar listrik', 'Asia/Jakarta', fixedNow);
    if (!parsed1.ok) assert.fail(parsed1.error);
    assert.equal(parsed1.repeat, 'ONCE');
    assert.equal(parsed1.dateYmd, '2026-06-15');
    assert.equal(parsed1.timeHhMm, '15:00');
    assert.equal(parsed1.message, 'bayar listrik');

    const parsedDaily = parseIngatScheduleArgs('daily 07:00 minum air putih', 'Asia/Jakarta', fixedNow);
    if (!parsedDaily.ok) assert.fail(parsedDaily.error);
    assert.equal(parsedDaily.repeat, 'DAILY');
    assert.equal(parsedDaily.timeHhMm, '07:00');
    assert.equal(parsedDaily.message, 'minum air putih');

    const parsedOffset = parseIngatScheduleArgs('+30m cek oven', 'Asia/Jakarta', fixedNow);
    if (!parsedOffset.ok) assert.fail(parsedOffset.error);
    assert.equal(parsedOffset.timeHhMm, '13:30');
    assert.equal(parsedOffset.message, 'cek oven');

    const mgr = new PersonalReminderTodoManager(dir, 'bot-1', logger);
    const remOnce = mgr.upsertReminder(
      {
        title: parsed1.message,
        message: parsed1.message,
        scheduleDateYmd: parsed1.dateYmd,
        scheduleTimeHhMm: parsed1.timeHhMm,
        repeat: 'ONCE',
        channel: 'BOTH',
        source: 'WHATSAPP',
      },
      fixedNow
    );
    const remDaily = mgr.upsertReminder(
      {
        title: parsedDaily.message,
        message: parsedDaily.message,
        scheduleDateYmd: parsedDaily.dateYmd,
        scheduleTimeHhMm: parsedDaily.timeHhMm,
        repeat: 'DAILY',
        channel: 'ANDROID_LOCAL',
        source: 'DASHBOARD',
      },
      fixedNow
    );

    // Before trigger time -> nothing due
    assert.equal(mgr.evaluateDueReminders(fixedNow + 60_000).length, 0);

    // Snooze remOnce by 15 minutes from 13:00 WIB -> 13:15 WIB
    const snoozed = mgr.snoozeReminder(remOnce.id, 15, fixedNow);
    assert.equal(snoozed.status, 'SNOOZED');
    assert.equal(snoozed.scheduleTimeHhMm, '13:15');

    // At 13:16 WIB -> remOnce triggers once, then marked COMPLETED; second tick does NOT duplicate
    const at1316 = fixedNow + 16 * 60_000;
    const dueFirst = mgr.evaluateDueReminders(at1316);
    assert.equal(dueFirst.length, 1);
    assert.equal(dueFirst[0].id, remOnce.id);

    const dueRepeat = mgr.evaluateDueReminders(at1316 + 5000);
    assert.equal(dueRepeat.length, 0);

    // Check daily reminder advances to next day after its trigger time
    const dailyTargetMs = remDaily.nextTriggerAtMs;
    const dueDaily = mgr.evaluateDueReminders(dailyTargetMs + 1000);
    assert.equal(dueDaily.length, 1);
    assert.equal(dueDaily[0].id, remDaily.id);

    // Reload from disk and verify persistence
    const mgrReloaded = new PersonalReminderTodoManager(dir, 'bot-1', logger);
    const snap = mgrReloaded.getSnapshot();
    const reloadedOnce = snap.reminders.find((r) => r.id === remOnce.id);
    const reloadedDaily = snap.reminders.find((r) => r.id === remDaily.id);
    assert.ok(reloadedOnce);
    assert.equal(reloadedOnce.status, 'COMPLETED');
    assert.equal(reloadedOnce.triggerCount, 1);
    assert.ok(reloadedDaily);
    assert.equal(reloadedDaily.status, 'ACTIVE');
    assert.ok(reloadedDaily.nextTriggerAtMs > dailyTargetMs);

    // Personal To-Do CRUD
    const todo1 = mgrReloaded.upsertTodo({ title: 'Beli kebutuhan rumah', priority: 'HIGH' });
    const todo2 = mgrReloaded.upsertTodo({ title: 'Cek tagihan internet', priority: 'NORMAL' });
    assert.equal(mgrReloaded.getSnapshot().todos.length, 2);
    mgrReloaded.toggleTodo(todo1.id, true);
    assert.equal(
      mgrReloaded.getSnapshot().todos.find((t) => t.id === todo1.id)?.completed,
      true
    );
    const cleared = mgrReloaded.clearCompletedTodos();
    assert.equal(cleared, 1);
    assert.equal(mgrReloaded.getSnapshot().todos.length, 1);
    assert.equal(mgrReloaded.getSnapshot().todos[0].id, todo2.id);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PersonalVaultManager saves quoted text, links, contacts, and original media files (#save), supports search/filters, export, and delete cleanup', async () => {
  const dir = makeTempDir('cuyara-vault-');
  try {
    const logger = new StructuredBotLogger(100, { botId: 'bot-v', botLabel: 'Bot V' });
    const vault = new PersonalVaultManager(dir, 'bot-v', logger);

    // 1. Quoted link message via #save
    const linkReplyMsg = {
      key: { remoteJid: '6281234567890@s.whatsapp.net', id: 'MSG_1', fromMe: true },
      pushName: 'Owner',
      message: {
        extendedTextMessage: {
          text: '#save Referensi | Bacaan cloud #cloud #penting',
          contextInfo: {
            stanzaId: 'QUOTED_1',
            participant: '628111222333@s.whatsapp.net',
            quotedMessage: {
              conversation: 'Cek dokumentasi di https://github.com/itsmecuya/CUYARA-Core segera',
            },
          },
        },
      },
    } as unknown as WAMessage;

    const savedLink = await vault.saveFromWhatsAppMessage({
      sock: null,
      msg: linkReplyMsg,
      argsText: 'Referensi | Bacaan cloud #cloud #penting',
    });
    assert.equal(savedLink.item.itemType, 'LINK');
    assert.equal(savedLink.item.category, 'Referensi');
    assert.deepEqual(savedLink.item.tags, ['cloud', 'penting']);
    assert.equal(savedLink.item.note, 'Bacaan cloud');
    assert.deepEqual(savedLink.item.links, ['https://github.com/itsmecuya/CUYARA-Core']);

    // 2. Quoted document media via #save keeping original filename, MIME, and binary content
    const fakePdfBytes = Buffer.from('%PDF-1.4\n%cuyara-vault-test\n', 'utf8');
    const docReplyMsg = {
      key: { remoteJid: '120363000111@g.us', id: 'MSG_2', fromMe: true },
      message: {
        extendedTextMessage: {
          text: '#save Dokumen | Invoice bulanan #invoice',
          contextInfo: {
            stanzaId: 'QUOTED_DOC',
            participant: '628555666777@s.whatsapp.net',
            quotedMessage: {
              documentMessage: {
                fileName: 'invoice-listrik-juni.pdf',
                mimetype: 'application/pdf',
                caption: 'Tagihan Juni',
              },
            },
          },
        },
      },
    } as unknown as WAMessage;

    const savedDoc = await vault.saveFromWhatsAppMessage({
      sock: {} as WASocket,
      msg: docReplyMsg,
      argsText: 'Dokumen | Invoice bulanan #invoice',
      downloadMediaFn: async () => fakePdfBytes,
    });
    assert.equal(savedDoc.item.itemType, 'DOCUMENT');
    assert.equal(savedDoc.item.sourceChatType, 'GROUP');
    assert.ok(savedDoc.item.media);
    assert.equal(savedDoc.item.media.fileName, 'invoice-listrik-juni.pdf');
    assert.equal(savedDoc.item.media.mimeType, 'application/pdf');
    assert.equal(savedDoc.item.media.sizeBytes, fakePdfBytes.length);

    const resolvedDoc = vault.resolveMediaFilePath(savedDoc.item.id);
    assert.ok(resolvedDoc);
    assert.deepEqual(fs.readFileSync(resolvedDoc.filePath), fakePdfBytes);

    // 3. Quoted voice note (AUDIO with ptt=true -> VOICE_NOTE)
    const fakeOggBytes = Buffer.from('OggS-voice-note-payload', 'utf8');
    const vnReplyMsg = {
      key: { remoteJid: '628222333444@s.whatsapp.net', id: 'MSG_3', fromMe: true },
      message: {
        extendedTextMessage: {
          text: '#save',
          contextInfo: {
            stanzaId: 'QUOTED_VN',
            quotedMessage: {
              audioMessage: {
                mimetype: 'audio/ogg; codecs=opus',
                ptt: true,
              },
            },
          },
        },
      },
    } as unknown as WAMessage;

    const savedVn = await vault.saveFromWhatsAppMessage({
      sock: null,
      msg: vnReplyMsg,
      argsText: '',
      downloadMediaFn: async () => fakeOggBytes,
    });
    assert.equal(savedVn.item.itemType, 'VOICE_NOTE');
    assert.equal(savedVn.item.media?.ptt, true);

    // 4. Quoted contact card (vCard)
    const contactReplyMsg = {
      key: { remoteJid: '628222333444@s.whatsapp.net', id: 'MSG_4', fromMe: true },
      message: {
        extendedTextMessage: {
          text: '#save',
          contextInfo: {
            stanzaId: 'QUOTED_CONTACT',
            quotedMessage: {
              contactMessage: {
                displayName: 'Teknisi AC',
                vcard: 'BEGIN:VCARD\nFN:Teknisi AC\nTEL;type=CELL:+628771234567\nEND:VCARD',
              },
            },
          },
        },
      },
    } as unknown as WAMessage;
    const savedContact = await vault.saveFromWhatsAppMessage({
      sock: null,
      msg: contactReplyMsg,
      argsText: '',
    });
    assert.equal(savedContact.item.itemType, 'CONTACT');
    assert.equal(savedContact.item.contactInfo?.displayName, 'Teknisi AC');
    assert.deepEqual(savedContact.item.contactInfo?.phoneNumbers, ['+628771234567']);

    // Search & filter checks
    vault.updateItem(savedLink.item.id, { favorite: true });
    assert.equal(vault.getSnapshot({ q: 'invoice' }).items.length, 1);
    assert.equal(vault.getSnapshot({ itemType: 'VOICE_NOTE' }).items.length, 1);
    assert.equal(vault.getSnapshot({ favoriteOnly: true }).items.length, 1);
    assert.equal(vault.getSnapshot({ tag: 'cloud' }).items.length, 1);

    // Export JSON check
    const exported = vault.exportArchive();
    assert.equal(exported.items.length, 4);
    assert.equal(exported.stats.favoritesCount, 1);

    // Delete doc item removes file from disk cleanly
    const docDiskPath = resolvedDoc.filePath;
    assert.equal(vault.deleteItem(savedDoc.item.id), true);
    assert.equal(fs.existsSync(docDiskPath), false);
    assert.equal(vault.getSnapshot().items.length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CommandHandler executes #ingat, #todo tambah/done, #save, and #vault cleanly', async () => {
  const dir = makeTempDir('cuyara-cmd-ptools-');
  try {
    const configManager = new ConfigManager(dir);
    const contactManager = new ContactManager(dir);
    const logger = new StructuredBotLogger(100, { botId: 'cmd-bot', botLabel: 'Cmd Bot' });
    const personalReminderTodo = new PersonalReminderTodoManager(dir, 'cmd-bot', logger);
    const personalVault = new PersonalVaultManager(dir, 'cmd-bot', logger);

    const handler = new CommandHandler({
      botId: 'cmd-bot',
      configManager,
      contactManager,
      personalReminderTodo,
      personalVault,
      logger,
      getUptimeMs: () => 1000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    const resIngat = await handler.execute('#ingat 15:00 bayar listrik', 'WHATSAPP', true);
    assert.equal(resIngat.ok, true);
    assert.match(resIngat.output, /Pengingat Pribadi Tersimpan/);
    assert.equal(personalReminderTodo.getSnapshot().reminders.length, 1);

    const resTodoPersonal = await handler.execute('#todo tambah beli kebutuhan rumah', 'WHATSAPP', true);
    assert.equal(resTodoPersonal.ok, true);
    assert.match(resTodoPersonal.output, /To-Do pribadi disimpan/);
    assert.equal(personalReminderTodo.getSnapshot().todos.length, 1);

    const resSaveDirect = await handler.execute('#save catatan penting #pribadi', 'WHATSAPP', true);
    assert.equal(resSaveDirect.ok, true);
    assert.match(resSaveDirect.output, /Tersimpan ke Personal Vault/);

    const resVaultSearch = await handler.execute('#vault cari penting', 'WHATSAPP', true);
    assert.equal(resVaultSearch.ok, true);
    assert.match(resVaultSearch.output, /catatan penting/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('API routes /api/bot/personal-reminders/* and /api/bot/vault/* support full CRUD, file download, and JSON export', async () => {
  const dir = makeTempDir('cuyara-ptools-api-');
  let runtime: WhatsAppBotRuntime | null = null;
  let server: http.Server | null = null;
  try {
    runtime = new WhatsAppBotRuntime(dir, { botId: 'api-bot', botLabel: 'API Bot' });
    const app = express();
    app.use('/api', createBotApiRouter(runtime));
    server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api`;

    // Personal Reminders API
    const remCreate = await fetch(`${baseUrl}/bot/personal-reminders/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Minum vitamin',
        scheduleTimeHhMm: '08:00',
        repeat: 'DAILY',
        channel: 'BOTH',
      }),
    });
    assert.equal(remCreate.status, 200);
    const remCreatedBody = (await remCreate.json()) as {
      item: { id: string; title: string };
      snapshot: { reminders: unknown[] };
    };
    assert.equal(remCreatedBody.item.title, 'Minum vitamin');
    assert.equal(remCreatedBody.snapshot.reminders.length, 1);

    const todoCreate = await fetch(`${baseUrl}/bot/personal-reminders/todos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Beli token PLN', priority: 'HIGH' }),
    });
    assert.equal(todoCreate.status, 200);
    const todoBody = (await todoCreate.json()) as {
      item: { id: string; completed: boolean };
    };
    assert.equal(todoBody.item.completed, false);

    const todoToggle = await fetch(
      `${baseUrl}/bot/personal-reminders/todos/${todoBody.item.id}/toggle`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
    );
    assert.equal(todoToggle.status, 200);
    const toggled = (await todoToggle.json()) as { item: { completed: boolean } };
    assert.equal(toggled.item.completed, true);

    // Personal Vault API
    const payloadBuf = Buffer.from('hello-vault-attachment', 'utf8');
    const vaultCreate = await fetch(`${baseUrl}/bot/vault/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemType: 'DOCUMENT',
        title: 'Catatan Lampiran',
        textContent: 'Lihat file terlampir',
        category: 'Kerja',
        tags: ['arsip'],
        favorite: true,
        mediaBase64: payloadBuf.toString('base64'),
        mimeType: 'text/plain',
        fileName: 'lampiran.txt',
      }),
    });
    assert.equal(vaultCreate.status, 200);
    const vaultBody = (await vaultCreate.json()) as {
      item: { id: string };
      snapshot: { stats: { totalItems: number; favoritesCount: number } };
    };
    assert.equal(vaultBody.snapshot.stats.totalItems, 1);
    assert.equal(vaultBody.snapshot.stats.favoritesCount, 1);

    const fileRes = await fetch(`${baseUrl}/bot/vault/items/${vaultBody.item.id}/file?download=1`);
    assert.equal(fileRes.status, 200);
    const downloadedText = await fileRes.text();
    assert.equal(downloadedText, 'hello-vault-attachment');

    const exportRes = await fetch(`${baseUrl}/bot/vault/export`);
    assert.equal(exportRes.status, 200);
    const exported = (await exportRes.json()) as { items: unknown[] };
    assert.equal(exported.items.length, 1);
  } finally {
    if (server) server.close();
    if (runtime) await runtime.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
