import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import JSZip from 'jszip';
import type { WASocket, WAMessage } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { extractTikTokVideoCandidatesFromHtml, MediaEngine } from './mediaEngine.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import { StickerPlugin } from './stickerPlugin.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import {
  WhatsAppBotRuntime,
  resolveMessageAccessContext,
} from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function buildStoredZip(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = zlib.crc32(entry.content) >>> 0;
    const size = entry.content.length;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, entry.content);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function buildMinimalDocxBuffer(paragraphText: string): Buffer {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Baris kedua dokumen DOCX untuk CUYARA Core PDF converter.</w:t></w:r></w:p>
  </w:body>
</w:document>`;

  return buildStoredZip([
    { name: '[Content_Types].xml', content: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', content: Buffer.from(rels, 'utf8') },
    { name: 'word/document.xml', content: Buffer.from(docXml, 'utf8') },
  ]);
}

function escapeXmlValue(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toExcelColName(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

async function buildMinimalXlsxBuffer(
  sheetName: string,
  rows: Array<Array<string | number>>
): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXmlValue(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cellXfs count="1"><xf numFmtId="0"/></cellXfs>
</styleSheet>`
  );
  const rowsXml = rows
    .map((row, rIdx) => {
      const cellsXml = row
        .map((cell, cIdx) => {
          const ref = `${toExcelColName(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXmlValue(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

test('First-pairing defaults and MultiBot config preservation match specification without overwriting existing settings', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.accessMode, 'SELF');
  assert.equal(DEFAULT_SERVER_CONFIG.autoReadStatus, false);
  assert.equal(DEFAULT_SERVER_CONFIG.autoLikeStatus, false);
  assert.equal(DEFAULT_SERVER_CONFIG.downloadMediaStatus, true);
  assert.equal(DEFAULT_SERVER_CONFIG.sensorNomor, false);
  assert.equal(DEFAULT_SERVER_CONFIG.antiTelpon, false);
  assert.equal(DEFAULT_SERVER_CONFIG.autoKickStory, false);
  assert.equal(DEFAULT_SERVER_CONFIG.viewOnce, true);
  assert.equal('viewOnceDiagnosticCaptionEnabled' in DEFAULT_SERVER_CONFIG, false);
  assert.equal(DEFAULT_SERVER_CONFIG.antiDeleteMessage, true);
  assert.equal(DEFAULT_SERVER_CONFIG.antiEditMessage, true);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.accessMode, 'SELF');

  const dir = makeTempDir('cuyara-p5-cfg-');
  try {
    const cfgDir = path.join(dir, 'existing-bot');
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(
      path.join(cfgDir, 'config.json'),
      JSON.stringify({
        autoReadStatus: true,
        accessMode: 'PUBLIC',
        viewOnce: false,
      }),
      'utf8'
    );
    const loaded = new ConfigManager(cfgDir);
    assert.equal(loaded.get().autoReadStatus, true);
    assert.equal(loaded.get().accessMode, 'PUBLIC');
    assert.equal(loaded.get().viewOnce, false);

    const mgr = new MultiBotManager(dir);
    const created = mgr.addBot({ label: 'Fresh Bot' });
    assert.equal(created.config.accessMode, 'SELF');
    assert.equal(created.config.downloadMediaStatus, true);
    assert.equal(created.config.autoReadStatus, false);
    await mgr.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Access Control: SELF default, no hardcoded 08172300004 backdoor, legitimate PAIRED_DEVICE/@lid owner, group gating, and #self/#public/#pinreset commands', async () => {
  const mockSock = {
    user: { id: '628999888777:2@s.whatsapp.net', lid: '1122334455@lid' },
    signalRepository: {
      lidMapping: {
        getPNForLID: async (lid: string) => {
          if (lid === '777888999@lid') return '628172300004:0@s.whatsapp.net';
          if (lid === '555444333@lid') return '628123123123:0@s.whatsapp.net';
          if (lid === '1122334455@lid') return '628999888777:2@s.whatsapp.net';
          return null;
        },
      },
    },
  } as unknown as WASocket;

  const formerBackdoorDm = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '628172300004@s.whatsapp.net', fromMe: false },
  } as WAMessage);
  assert.equal(formerBackdoorDm.isOwner, false);
  assert.equal(formerBackdoorDm.matchedOwnerReason, 'NON_OWNER');

  const formerBackdoorLidGroup = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '12036300112233@g.us', participant: '777888999@lid', fromMe: false },
  } as WAMessage);
  assert.equal(formerBackdoorLidGroup.isOwner, false);
  assert.equal(formerBackdoorLidGroup.matchedOwnerReason, 'NON_OWNER');
  assert.equal(formerBackdoorLidGroup.senderDigits, '628172300004');

  const pairedLidOwner = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '12036300112233@g.us', participant: '1122334455@lid', fromMe: false },
  } as WAMessage);
  assert.equal(pairedLidOwner.isOwner, true);
  assert.equal(pairedLidOwner.matchedOwnerReason, 'PAIRED_DEVICE');
  assert.equal(pairedLidOwner.senderDigits, '628999888777');

  const pairedPnOwner = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '628999888777@s.whatsapp.net', fromMe: false },
  } as WAMessage);
  assert.equal(pairedPnOwner.isOwner, true);
  assert.equal(pairedPnOwner.matchedOwnerReason, 'PAIRED_DEVICE');

  const fromMeCtx = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '628123123123@s.whatsapp.net', fromMe: true },
  } as WAMessage);
  assert.equal(fromMeCtx.isOwner, true);
  assert.equal(fromMeCtx.matchedOwnerReason, 'FROM_ME');

  const outsiderPm = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '555444333@lid', fromMe: false },
  } as WAMessage);
  assert.equal(outsiderPm.isOwner, false);
  assert.equal(outsiderPm.senderDigits, '628123123123');

  const outsiderGroup = await resolveMessageAccessContext(mockSock, {
    key: { remoteJid: '12036300112233@g.us', participant: '628123123123@s.whatsapp.net', fromMe: false },
  } as WAMessage);
  assert.equal(outsiderGroup.isOwner, false);

  const dir = makeTempDir('cuyara-p5-cmd-');
  try {
    const cfg = new ConfigManager(dir);
    const contacts = new ContactManager(dir);
    const logger = new StructuredBotLogger(100);
    const handler = new CommandHandler({
      configManager: cfg,
      contactManager: contacts,
      logger,
      isConnected: () => true,
      getUptimeMs: () => 5000,
      postStory: async () => ({ accepted: true, isMock: false, commandPreview: '', message: 'ok' }),
      listJoinedGroups: async () => [],
    });

    const nonOwnerPublic = await handler.execute('#public', 'WHATSAPP', false);
    assert.equal(nonOwnerPublic.ok, false);
    assert.equal(cfg.get().accessMode, 'SELF');

    const nonOwnerPinReset = await handler.execute('#pinreset', 'WHATSAPP', false);
    assert.equal(nonOwnerPinReset.ok, false);

    const ownerPublic = await handler.execute('#public', 'WHATSAPP', true);
    assert.equal(ownerPublic.ok, true);
    assert.equal(cfg.get().accessMode, 'PUBLIC');

    const ownerSelf = await handler.execute('#self', 'WHATSAPP', true);
    assert.equal(ownerSelf.ok, true);
    assert.equal(cfg.get().accessMode, 'SELF');

    const rt = new WhatsAppBotRuntime(dir);
    assert.equal(rt.getConfig().accessMode, 'SELF');
    await rt.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Priority StoryAndMediaHandler resolves @lid to whitelist/priority PN BEFORE isAllowedByFilter', async () => {
  const dir = makeTempDir('cuyara-p5-story-');
  try {
    const cfg = new ConfigManager(dir);
    cfg.update({
      autoReadStatus: false,
      downloadMediaStatus: true,
      whiteList: ['628555111222'],
      priorityNumbers: ['628555111222'],
      forwardTargetMode: 'OWNER',
    });
    const contacts = new ContactManager(dir);
    const logger = new StructuredBotLogger(100);
    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const captured: Array<{ senderJid: string; kind: string }> = [];

    const mockSock = {
      user: { id: '628172300004:1@s.whatsapp.net' },
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid: string) =>
            lid === '999000111@lid' ? '628555111222:0@s.whatsapp.net' : null,
        },
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: 'OUT_STORY_1' } };
      },
      readMessages: async () => {},
    } as unknown as WASocket;

    const storyHandler = new StoryAndMediaHandler(dir, cfg, contacts, logger, {
      getStats: () => ({
        storiesRead: 0,
        storiesLiked: 0,
        mediaDownloaded: 0,
        viewOnceCaptured: 0,
        callsRejected: 0,
        groupKicks: 0,
        storiesPosted: 0,
      }),
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('fake-jpeg-bytes'),
      resolveDestination: () => '628172300004@s.whatsapp.net',
    });

    await storyHandler.handleStatusMessage(mockSock, {
      key: {
        remoteJid: 'status@broadcast',
        participant: '999000111@lid',
        id: 'STORY_LID_1',
        fromMe: false,
      },
      pushName: 'Kontak Prioritas LID',
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Story prioritas dari @lid',
        },
      },
    } as WAMessage);

    const mediaList = storyHandler.getCapturedMedia();
    for (const item of mediaList) {
      captured.push({ senderJid: item.senderJid, kind: item.kind });
    }
    assert.equal(captured.length, 1);
    assert.equal(captured[0].senderJid, '628555111222@s.whatsapp.net');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '628172300004@s.whatsapp.net');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('StickerPlugin #sa processes replied video into playable 1:1 MP4 via FFmpeg (never raw video) and MediaEngine handles TikTok errors', async () => {
  const loginRes = extractTikTokVideoCandidatesFromHtml(
    '<html><script>window.__DATA__={"needlogin":true}</script><div>Login to see this post</div></html>'
  );
  assert.equal(loginRes.videoUrls.length, 0);
  assert.match(loginRes.unavailableReason || '', /login/i);

  const regionRes = extractTikTokVideoCandidatesFromHtml(
    '<html><body>Sorry, this video is not available in your country/region.</body></html>'
  );
  assert.equal(regionRes.videoUrls.length, 0);
  assert.match(regionRes.unavailableReason || '', /wilayah|region/i);

  const okRes = extractTikTokVideoCandidatesFromHtml(
    '{"playAddr":"https:\\u002F\\u002Fv16-webapp.tiktok.com\\u002Fvideo.mp4"}'
  );
  assert.equal(okRes.videoUrls.length, 1);
  assert.equal(okRes.videoUrls[0], 'https://v16-webapp.tiktok.com/video.mp4');

  // Synthesize real 1-second 320x240 MP4 video + audio via ffmpeg and pass through StickerPlugin #sa
  const dir = makeTempDir('cuyara-p5-sa-');
  try {
    const sampleMp4Path = path.join(dir, 'input-video.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=magenta:s=320x240:d=1',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest',
      sampleMp4Path,
    ]);
    const inputBuf = fs.readFileSync(sampleMp4Path);

    const logger = new StructuredBotLogger(100);
    const mediaEngine = new MediaEngine(dir);
    const sentPayloads: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628172300004:1@s.whatsapp.net' },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sentPayloads.push({ jid, content });
        return { key: { id: `SA_OUT_${sentPayloads.length}` } };
      },
    } as unknown as WASocket;

    const stickerPlugin = new StickerPlugin(
      logger,
      {
        patchStats: () => undefined,
        rememberSentId: () => undefined,
        downloadMediaFn: async () => inputBuf,
      },
      mediaEngine
    );

    const repliedVideoMsg: WAMessage = {
      key: { remoteJid: '628172300004@s.whatsapp.net', id: 'SA_CMD_1', fromMe: true },
      message: {
        extendedTextMessage: {
          text: '#sa',
          contextInfo: {
            stanzaId: 'QUOTED_VID_1',
            quotedMessage: {
              videoMessage: {
                mimetype: 'video/mp4',
                seconds: 1,
              },
            },
          },
        },
      },
    };

    const handled = await stickerPlugin.handleWhatsAppStickerCommand(
      mockSock,
      repliedVideoMsg,
      'sa',
      ''
    );
    assert.equal(handled, true);
    const mp4Message = sentPayloads.find((p) => Buffer.isBuffer(p.content.video));
    assert.ok(mp4Message, 'Expected #sa to send a processed video/mp4 buffer');
    assert.equal(mp4Message.content.mimetype, 'video/mp4');
    assert.notEqual(
      Buffer.compare(mp4Message.content.video as Buffer, inputBuf),
      0,
      'Output MP4 must be processed by FFmpeg, never raw untouched input'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('OpenPluginHost supports folder plugins with ./lib/, single-file plugins/*.js, OWNER access gate, and recentLogs', async () => {
  const dir = makeTempDir('cuyara-p5-plg-');
  try {
    const pluginsDir = path.join(dir, 'plugins');
    fs.mkdirSync(pluginsDir, { recursive: true });

    const folderDir = path.join(pluginsDir, 'folder-owner');
    fs.mkdirSync(path.join(folderDir, 'lib'), { recursive: true });
    fs.writeFileSync(
      path.join(folderDir, 'lib', 'helper.js'),
      'export function formatBadge(v) { return `[HELPER:${v}]`; }\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(folderDir, 'manifest.json'),
      JSON.stringify({
        id: 'folder-owner',
        name: 'Folder Owner Plugin',
        displayName: 'Folder Owner Utility',
        version: '1.2.0',
        author: 'CUYARA QA',
        description: 'Folder plugin dengan lib/',
        compatibility: '>=1.0.0',
        access: 'OWNER',
        commands: ['folderinfo'],
        permissions: ['commands:register', 'logs:write'],
      }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(folderDir, 'index.js'),
      `import { formatBadge } from './lib/helper.js';
export default function initPlugin(api) {
  api.log('INFO', 'Folder plugin loaded');
  api.registerCommand('folderinfo', async ({ argsText }) => formatBadge(argsText || 'ok'));
}\n`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(pluginsDir, 'quick-single.js'),
      `export const manifest = {
  id: 'quick-single',
  name: 'Quick Single',
  displayName: 'Quick Single-File Plugin',
  version: '1.0.0',
  author: 'Community',
  description: 'Single file plugin',
  compatibility: '>=1.0.0',
  access: 'PUBLIC',
  commands: ['singleping'],
  permissions: ['commands:register', 'logs:write'],
};
export default function initPlugin(api) {
  api.registerCommand('singleping', async ({ senderName }) => {
    api.log('INFO', 'singleping called');
    return 'SINGLE_OK:' + senderName;
  });
}\n`,
      'utf8'
    );

    const cfg = new ConfigManager(dir);
    cfg.update({ accessMode: 'PUBLIC' });
    const logger = new StructuredBotLogger(100);
    const host = new OpenPluginHost(dir, cfg, logger, pluginsDir, {
      getBotStatus: () => ({
        connectionState: 'CONNECTED',
        connectedName: 'CUYARA',
        coreVersion: '1.2.0',
      }),
    });

    const validationBad = await host.validatePluginSubmission({
      id: 'bad-traversal',
      commands: ['bad'],
      code: `import x from '../secret.js'; export default function initPlugin(api) {}`,
    });
    assert.equal(validationBad.valid, false);
    assert.equal(validationBad.errors.some((e) => e.includes('../')), true);

    await host.initializeAll();
    const unapprovedSnap = host.getSnapshot();
    assert.equal(unapprovedSnap.plugins.find((p) => p.id === 'folder-owner')?.trustLevel, 'UNTRUSTED');
    assert.equal(unapprovedSnap.plugins.find((p) => p.id === 'folder-owner')?.status, 'ERROR');
    assert.equal(unapprovedSnap.plugins.find((p) => p.id === 'quick-single')?.trustLevel, 'UNTRUSTED');
    assert.equal(unapprovedSnap.plugins.find((p) => p.id === 'quick-single')?.status, 'ERROR');

    await host.approvePluginForOwner('folder-owner', { acceptUntrustedRisk: true });
    await host.approvePluginForOwner('quick-single', { acceptUntrustedRisk: true });

    const snap = host.getSnapshot();
    const folderRec = snap.plugins.find((p) => p.id === 'folder-owner');
    const singleRec = snap.plugins.find((p) => p.id === 'quick-single');
    assert.ok(folderRec);
    assert.ok(singleRec);
    assert.equal(folderRec.status, 'ACTIVE');
    assert.equal(folderRec.trustLevel, 'OWNER_APPROVED');
    assert.equal(folderRec.pluginSourceType, 'DIRECTORY');
    assert.equal(folderRec.access, 'OWNER');
    assert.equal(folderRec.displayName, 'Folder Owner Utility');
    assert.equal(folderRec.author, 'CUYARA QA');

    assert.equal(singleRec.status, 'ACTIVE');
    assert.equal(singleRec.trustLevel, 'OWNER_APPROVED');
    assert.equal(singleRec.pluginSourceType, 'SINGLE_FILE');
    assert.equal(singleRec.access, 'PUBLIC');

    const blocked = await host.executeExternalCommand('folderinfo', {
      argsText: 'test',
      remoteJid: '628999111@s.whatsapp.net',
      senderName: 'Guest',
      isOwner: false,
      source: 'WHATSAPP',
    });
    assert.match(blocked.output || '', /hanya untuk pemilik bot/i);

    const allowedOwner = await host.executeExternalCommand('folderinfo', {
      argsText: 'halo',
      remoteJid: '628172300004@s.whatsapp.net',
      senderName: 'Owner',
      isOwner: true,
      source: 'WHATSAPP',
    });
    assert.equal(allowedOwner.output, '[HELPER:halo]');

    const singleOut = await host.executeExternalCommand('singleping', {
      argsText: '',
      remoteJid: '628999111@s.whatsapp.net',
      senderName: 'Guest',
      isOwner: false,
      source: 'WHATSAPP',
    });
    assert.equal(singleOut.output, 'SINGLE_OK:Guest');

    const refreshedSnap = host.getSnapshot();
    const singleAfter = refreshedSnap.plugins.find((p) => p.id === 'quick-single');
    assert.ok(singleAfter?.recentLogs && singleAfter.recentLogs.length >= 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QrPdfPlugin converts real DOCX and multi-column XLSX to PDF, enforces ZIP safety, and serves /api/bot/pdf/document', async () => {
  const dir = makeTempDir('cuyara-p5-pdf-');
  const srvDir = makeTempDir('cuyara-p5-pdfsrv-');
  const handle = await startCuyaraServer({
    port: 0,
    storageDir: srvDir,
    skipViteMiddleware: true,
  });

  try {
    const logger = new StructuredBotLogger(100);
    const plugin = new QrPdfPlugin(dir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    // 1. Real DOCX -> PDF
    const docxBuf = buildMinimalDocxBuffer('Laporan Pengujian CUYARA DOCX ke PDF');
    const docxPdf = await plugin.generatePdfFromDocument({
      fileName: 'laporan.docx',
      dataBase64: docxBuf.toString('base64'),
      title: 'Laporan Word',
    });
    assert.equal(docxPdf.record.sourceFormat, 'DOCX');
    assert.equal(docxPdf.buffer.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.equal(docxPdf.record.pageCount >= 1, true);

    // 2. Real XLSX (>5 columns triggers LANDSCAPE) -> PDF
    const xlsxBuf = await buildMinimalXlsxBuffer('Penjualan', [
      ['No', 'Kode', 'Produk', 'Kategori', 'Stok', 'Harga', 'Total'],
      [1, 'SKU-01', 'Kopi Arabica', 'Minuman', 25, 45000, 1125000],
      [2, 'SKU-02', 'Teh Hijau', 'Minuman', 12, 30000, 360000],
    ]);

    const xlsxPdf = await plugin.generatePdfFromDocument({
      fileName: 'rekap.xlsx',
      dataBase64: xlsxBuf.toString('base64'),
    });
    assert.equal(xlsxPdf.record.sourceFormat, 'XLSX');
    assert.equal(xlsxPdf.record.orientation, 'LANDSCAPE');
    assert.equal(xlsxPdf.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

    // 3. ZIP traversal guard rejects ../ in ZIP entries
    const badZip = buildStoredZip([
      { name: '../../evil.xml', content: Buffer.from('<bad/>', 'utf8') },
    ]);
    await assert.rejects(
      () =>
        plugin.generatePdfFromDocument({
          fileName: 'evil.docx',
          dataBase64: badZip.toString('base64'),
        }),
      /path traversal|tidak aman|mencurigakan/i
    );

    // 4. Legacy binary .doc reports honest LibreOffice soffice dependency
    await assert.rejects(
      () =>
        plugin.generatePdfFromDocument({
          fileName: 'lama.doc',
          dataBase64: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).toString('base64'),
        }),
      /LibreOffice|soffice/i
    );

    // 5. HTTP endpoint /api/bot/pdf/document & /api/bot/pdf/:id/file
    const addr = handle.server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseHttp = `http://127.0.0.1:${addr.port}`;

    const res = await fetch(`${baseHttp}/api/bot/pdf/document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'api-test.docx',
        dataBase64: docxBuf.toString('base64'),
        title: 'API Word PDF',
      }),
    });
    assert.equal(res.status, 200);
    const created = (await res.json()) as { id: string; downloadUrl: string; sourceFormat?: string };
    assert.equal(created.sourceFormat, 'DOCX');

    const fileRes = await fetch(`${baseHttp}${created.downloadUrl}`);
    assert.equal(fileRes.status, 200);
    assert.match(fileRes.headers.get('content-type') || '', /application\/pdf/i);
    const downloadedBytes = Buffer.from(await fileRes.arrayBuffer());
    assert.equal(downloadedBytes.subarray(0, 5).toString('utf8'), '%PDF-');
  } finally {
    await handle.close();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(srvDir, { recursive: true, force: true });
  }
});

test('Tahap 3: PDF Maker handles TXT/CSV, wide 14-col XLSX, corrupt media errors, and WhatsApp nested #pdf/#topdf containers', async () => {
  const dir = makeTempDir('cuyara-pdf-tahap3-');
  try {
    const logger = new StructuredBotLogger(100);
    const plugin = new QrPdfPlugin(dir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    // 1. Plain TXT & CSV -> PDF
    const txtPdf = await plugin.generatePdfFromDocument({
      fileName: 'catatan.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Baris pertama catatan penting.\nBaris kedua dengan teks panjang yang harus dibungkus rapi ke halaman PDF.\n', 'utf8'),
      title: 'Catatan Kuliah',
    });
    assert.equal(txtPdf.record.sourceFormat, 'TXT');
    assert.equal(txtPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    const csvPdf = await plugin.generatePdfFromDocument({
      fileName: 'data.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Kode,Nama,Stok,Harga\nA1,Kopi,10,25000\nA2,Teh,5,15000\n', 'utf8'),
    });
    assert.equal(csvPdf.record.sourceFormat, 'CSV');
    assert.equal(csvPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // 2. Wide 14-column XLSX renders cleanly without narrow-column crash/overflow
    const header = Array.from({ length: 14 }, (_, i) => `Kolom_${i + 1}_PanjangSekali`);
    const row1 = Array.from({ length: 14 }, (_, i) => `NilaiDataVeryLongToken_${i + 1}`);
    const wideXlsxBuf = await buildMinimalXlsxBuffer('Rekap14', [header, row1]);
    const widePdf = await plugin.generatePdfFromDocument({
      fileName: 'rekap14.xlsx',
      buffer: wideXlsxBuf,
    });
    assert.equal(widePdf.record.orientation, 'LANDSCAPE');
    assert.equal(widePdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // 3. Corrupt image & already-PDF give clear Indonesian errors
    await assert.rejects(
      () =>
        plugin.generatePdfFromImages({
          title: 'Bad Image',
          images: [{ fileName: 'rusak.jpg', dataBase64: Buffer.from('not-an-image').toString('base64') }],
        }),
      /rusak|tidak didukung/i
    );

    await assert.rejects(
      () =>
        plugin.generatePdfFromDocument({
          fileName: 'sudah.pdf',
          buffer: txtPdf.buffer,
        }),
      /sudah berformat PDF/i
    );

    // 4. Non-PNG/JPG image (WebP) converted seamlessly to PDF via ImageMagick/FFmpeg
    const webpPath = path.join(dir, 'sample.webp');
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#E92E9A:s=160x160:d=1',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      webpPath,
    ]);
    const webpImgPdf = await plugin.generatePdfFromImages({
      title: 'WebP Doc',
      images: [{ fileName: 'foto.webp', buffer: fs.readFileSync(webpPath) }],
    });
    assert.equal(webpImgPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(webpImgPdf.record.pageCount, 1);

    // 5. WhatsApp extractReplyOrDirectMediaMsg resolves ephemeral & deviceSentMessage + image-as-document + PDF
    const extractor = plugin as unknown as {
      extractReplyOrDirectMediaMsg: (msg: WAMessage) => { kind: string; fileName: string } | null;
    };

    const ephemeralImageDoc = {
      key: { remoteJid: '628111111@s.whatsapp.net', id: 'eph_img_doc' },
      message: {
        ephemeralMessage: {
          message: {
            documentWithCaptionMessage: {
              message: {
                documentMessage: {
                  fileName: 'scan_ktp.jpg',
                  mimetype: 'image/jpeg',
                },
              },
            },
          },
        },
      },
    } as unknown as WAMessage;
    const resImgDoc = extractor.extractReplyOrDirectMediaMsg(ephemeralImageDoc);
    assert.equal(resImgDoc?.kind, 'IMAGE');
    assert.equal(resImgDoc?.fileName, 'scan_ktp.jpg');

    const deviceSentPdf = {
      key: { remoteJid: '628111111@s.whatsapp.net', id: 'dev_pdf' },
      message: {
        deviceSentMessage: {
          message: {
            extendedTextMessage: {
              text: '#topdf',
              contextInfo: {
                stanzaId: 'q_doc',
                quotedMessage: {
                  documentMessage: {
                    fileName: 'modul.pdf',
                    mimetype: 'application/pdf',
                  },
                },
              },
            },
          },
        },
      },
    } as unknown as WAMessage;
    const resPdf = extractor.extractReplyOrDirectMediaMsg(deviceSentPdf);
    assert.equal(resPdf?.kind, 'PDF');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

