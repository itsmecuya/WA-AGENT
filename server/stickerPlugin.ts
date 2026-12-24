import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  downloadMediaMessage,
  extractMessageContent,
  getContentType,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import type { StructuredBotLogger } from './logger.ts';
import {
  checkBinaryAvailable,
  createAudioCardFallbackPngBuffer,
  detectFileSignatureKind,
  downloadPublicTikTokVideo,
  downloadSafeAudioFromUrl,
  isTikTokUrl,
  MediaEngine,
  probeMediaFile,
  renderAudioVisualBackdropPng,
} from './mediaEngine.ts';
import {
  convertImageViaHost,
  hasAndroidBitmapBridge,
  renderAudioCardPngViaHost,
  renderBratPngViaHost,
  runMediaCommand,
} from './nativeCommandRunner.ts';
import {
  isBaileysMediaPayload,
  prepareBaileysMediaTempEnvironment,
  prepareMediaDownloadTempEnvironment,
  withScopedBaileysTempWorkspace,
  withTempWorkspace,
} from './tempDirectoryManager.ts';
import type { BotActivityStats } from './types.ts';

export const CUYARA_STICKER_EXIF_DEFAULTS = {
  packId: 'wa.agent.cuya',
  packName: 'WA AGENT * SURYA ALFARIZKY @ITSME.CUYA',
  publisher: 'CUYARA / @ITSME.CUYA',
} as const;

export interface StickerExifMetadataOptions {
  packId?: string;
  packName?: string;
  publisher?: string;
  emojis?: string[];
}

export function buildWhatsAppStickerExifPayload(meta?: StickerExifMetadataOptions): Buffer {
  const payloadObj = {
    'sticker-pack-id': meta?.packId || CUYARA_STICKER_EXIF_DEFAULTS.packId,
    'sticker-pack-name': meta?.packName || CUYARA_STICKER_EXIF_DEFAULTS.packName,
    'sticker-pack-publisher': meta?.publisher || CUYARA_STICKER_EXIF_DEFAULTS.publisher,
    emojis: meta?.emojis ?? ['✨'],
  };
  const jsonBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
  const tiffHeader = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const combined = Buffer.concat([tiffHeader, jsonBuf]);
  combined.writeUInt32LE(jsonBuf.length, 14);
  return combined;
}

interface RiffChunk {
  fourcc: string;
  payload: Buffer;
}

function parseWebpChunks(webpBuffer: Buffer): RiffChunk[] | null {
  if (
    !Buffer.isBuffer(webpBuffer) ||
    webpBuffer.length < 12 ||
    webpBuffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    webpBuffer.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return null;
  }
  const chunks: RiffChunk[] = [];
  let offset = 12;
  while (offset + 8 <= webpBuffer.length) {
    const fourcc = webpBuffer.subarray(offset, offset + 4).toString('ascii');
    const size = webpBuffer.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(webpBuffer.length, dataStart + size);
    chunks.push({
      fourcc,
      payload: Buffer.from(webpBuffer.subarray(dataStart, dataEnd)),
    });
    offset = dataStart + size + (size % 2);
  }
  return chunks;
}

export function injectWhatsAppStickerExif(
  webpBuffer: Buffer,
  meta?: StickerExifMetadataOptions
): Buffer {
  const chunks = parseWebpChunks(webpBuffer);
  if (!chunks || chunks.length === 0) return webpBuffer;

  const exifPayload = buildWhatsAppStickerExifPayload(meta);
  const existingVp8x = chunks.find((c) => c.fourcc === 'VP8X' && c.payload.length >= 10);
  const contentChunks = chunks.filter((c) => c.fourcc !== 'VP8X' && c.fourcc !== 'EXIF');

  let vp8xPayload: Buffer;
  if (existingVp8x) {
    vp8xPayload = Buffer.from(existingVp8x.payload.subarray(0, 10));
    vp8xPayload[0] = vp8xPayload[0] | 0x08;
  } else {
    let width = 512;
    let height = 512;
    let hasAlpha = chunks.some((c) => c.fourcc === 'ALPH');

    const vp8l = chunks.find((c) => c.fourcc === 'VP8L' && c.payload.length >= 5);
    const vp8 = chunks.find((c) => c.fourcc === 'VP8 ' && c.payload.length >= 10);

    if (vp8l && vp8l.payload[0] === 0x2f) {
      const bits = vp8l.payload.readUInt32LE(1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
      if (((bits >> 28) & 1) === 1) {
        hasAlpha = true;
      }
    } else if (
      vp8 &&
      vp8.payload[3] === 0x9d &&
      vp8.payload[4] === 0x01 &&
      vp8.payload[5] === 0x2a
    ) {
      width = vp8.payload.readUInt16LE(6) & 0x3fff;
      height = vp8.payload.readUInt16LE(8) & 0x3fff;
    }

    vp8xPayload = Buffer.alloc(10, 0);
    vp8xPayload[0] = 0x08 | (hasAlpha ? 0x10 : 0x00);
    const wMinus1 = Math.max(0, width - 1);
    const hMinus1 = Math.max(0, height - 1);
    vp8xPayload[4] = wMinus1 & 0xff;
    vp8xPayload[5] = (wMinus1 >> 8) & 0xff;
    vp8xPayload[6] = (wMinus1 >> 16) & 0xff;
    vp8xPayload[7] = hMinus1 & 0xff;
    vp8xPayload[8] = (hMinus1 >> 8) & 0xff;
    vp8xPayload[9] = (hMinus1 >> 16) & 0xff;
  }

  const outputChunks: RiffChunk[] = [
    { fourcc: 'VP8X', payload: vp8xPayload },
    ...contentChunks,
    { fourcc: 'EXIF', payload: exifPayload },
  ];

  const encodedChunks: Buffer[] = [];
  let totalPayloadLen = 4; // 'WEBP'
  for (const chunk of outputChunks) {
    const header = Buffer.alloc(8);
    header.write(chunk.fourcc.slice(0, 4).padEnd(4, ' '), 0, 4, 'ascii');
    header.writeUInt32LE(chunk.payload.length, 4);
    encodedChunks.push(header, chunk.payload);
    totalPayloadLen += 8 + chunk.payload.length;
    if (chunk.payload.length % 2 === 1) {
      encodedChunks.push(Buffer.from([0x00]));
      totalPayloadLen += 1;
    }
  }

  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(totalPayloadLen, 4);
  riffHeader.write('WEBP', 8, 4, 'ascii');
  return Buffer.concat([riffHeader, ...encodedChunks]);
}

export function extractWhatsAppStickerExif(
  webpBuffer: Buffer
): Record<string, unknown> | null {
  const chunks = parseWebpChunks(webpBuffer);
  if (!chunks) return null;
  const exifChunk = chunks.find((c) => c.fourcc === 'EXIF');
  if (!exifChunk || exifChunk.payload.length === 0) return null;
  const raw = exifChunk.payload;
  const jsonStart = raw.indexOf(0x7b); // '{'
  if (jsonStart < 0) return null;
  try {
    return JSON.parse(raw.subarray(jsonStart).toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}


function assertBinary(cmd: 'ffmpeg' | 'convert', purpose: string): void {
  if (cmd === 'convert' && hasAndroidBitmapBridge()) {
    return;
  }
  if (!checkBinaryAvailable(cmd)) {
    throw new Error(`Binary "${cmd}" tidak tersedia untuk ${purpose}.`);
  }
}

function cleanBratText(raw: string, maxChars = 160): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

function escapeImageMagickLiteral(raw: string): string {
  // Prevent @file expansion or %format escapes in ImageMagick caption/draw arguments
  return raw.replace(/%/g, '%%').replace(/^@/, '\\@');
}

function formatSecLabel(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface StickerSourceMedia {
  syntheticMsg: WAMessage;
  kind: 'IMAGE' | 'VIDEO' | 'STICKER' | 'AUDIO' | 'DOCUMENT';
  isAnimatedVideo?: boolean;
  mimeType?: string;
}

const NESTED_MESSAGE_CONTAINER_KEYS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'deviceSentMessage',
  'groupStatusMessage',
  'groupStatusMessageV2',
  'associatedChildMessage',
  'editedMessage',
  'botInvokeMessage',
] as const;

function unwrapNestedMessageLayer(
  rawMessage: WAMessage['message'] | null | undefined
): Record<string, unknown> | null {
  if (!rawMessage || typeof rawMessage !== 'object') return null;
  let current: unknown = extractMessageContent(rawMessage) ?? rawMessage;
  for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth += 1) {
    const obj = current as Record<string, unknown>;
    let unwrappedNext: WAMessage['message'] | null | undefined;

    for (const key of NESTED_MESSAGE_CONTAINER_KEYS) {
      const candidate = obj[key];
      if (candidate && typeof candidate === 'object') {
        const inner = (candidate as { message?: WAMessage['message'] }).message;
        if (inner && typeof inner === 'object') {
          unwrappedNext = inner;
          break;
        }
      }
    }

    if (!unwrappedNext && obj.templateMessage && typeof obj.templateMessage === 'object') {
      const tpl = obj.templateMessage as {
        hydratedTemplate?: Record<string, unknown>;
        fourRowTemplate?: Record<string, unknown>;
      };
      const tplInner = tpl.hydratedTemplate ?? tpl.fourRowTemplate;
      if (tplInner && typeof tplInner === 'object') {
        current = tplInner;
        continue;
      }
    }

    if (unwrappedNext) {
      current = extractMessageContent(unwrappedNext) ?? unwrappedNext;
      continue;
    }

    const extracted = extractMessageContent(obj as WAMessage['message']);
    if (extracted && extracted !== obj && typeof extracted === 'object') {
      current = extracted;
      continue;
    }
    return obj;
  }
  return current && typeof current === 'object' ? (current as Record<string, unknown>) : null;
}

function classifyDirectContent(
  unwrapped: Record<string, unknown>,
  targetMsg: WAMessage
): StickerSourceMedia | null {
  const cType = getContentType(unwrapped as Parameters<typeof getContentType>[0]);
  if ((cType === 'videoMessage' && unwrapped.videoMessage) || (cType === 'ptvMessage' && unwrapped.ptvMessage) || unwrapped.videoMessage || unwrapped.ptvMessage) {
    const vidObj = (unwrapped.videoMessage ?? unwrapped.ptvMessage) as { mimetype?: string; gifPlayback?: boolean };
    return {
      syntheticMsg: targetMsg,
      kind: 'VIDEO',
      isAnimatedVideo: true,
      mimeType: String(vidObj?.mimetype || 'video/mp4'),
    };
  }
  if ((cType === 'audioMessage' && unwrapped.audioMessage) || unwrapped.audioMessage) {
    const mime = String((unwrapped.audioMessage as { mimetype?: string }).mimetype || 'audio/ogg');
    return { syntheticMsg: targetMsg, kind: 'AUDIO', mimeType: mime };
  }
  if ((cType === 'imageMessage' && unwrapped.imageMessage) || unwrapped.imageMessage) {
    const mime = String((unwrapped.imageMessage as { mimetype?: string }).mimetype || 'image/jpeg');
    return { syntheticMsg: targetMsg, kind: 'IMAGE', mimeType: mime };
  }
  if ((cType === 'stickerMessage' && unwrapped.stickerMessage) || unwrapped.stickerMessage) {
    const mime = String((unwrapped.stickerMessage as { mimetype?: string }).mimetype || 'image/webp');
    return { syntheticMsg: targetMsg, kind: 'STICKER', mimeType: mime };
  }
  if ((cType === 'documentMessage' && unwrapped.documentMessage) || unwrapped.documentMessage) {
    const doc = unwrapped.documentMessage as { mimetype?: string; fileName?: string };
    const mime = String(doc.mimetype || '').toLowerCase();
    const fname = String(doc.fileName || '').toLowerCase();
    if (mime.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|3gp|gif)$/i.test(fname)) {
      return { syntheticMsg: targetMsg, kind: 'VIDEO', isAnimatedVideo: true, mimeType: mime || 'video/mp4' };
    }
    if (mime.startsWith('audio/') || /\.(mp3|ogg|opus|wav|m4a|aac|flac)$/i.test(fname)) {
      return { syntheticMsg: targetMsg, kind: 'AUDIO', mimeType: mime || 'audio/mpeg' };
    }
    if (mime.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(fname)) {
      return { syntheticMsg: targetMsg, kind: mime.includes('webp') ? 'STICKER' : 'IMAGE', mimeType: mime || 'image/jpeg' };
    }
    return {
      syntheticMsg: targetMsg,
      kind: 'DOCUMENT',
      mimeType: mime || 'application/octet-stream',
    };
  }
  return null;
}

function findQuotedContextInfo(
  node: unknown,
  depth = 0
): {
  quotedMessage?: WAMessage['message'];
  stanzaId?: string;
  participant?: string;
  remoteJid?: string;
} | null {
  if (!node || typeof node !== 'object' || depth > 8) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findQuotedContextInfo(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  if (record.contextInfo && typeof record.contextInfo === 'object') {
    const ctx = record.contextInfo as {
      quotedMessage?: WAMessage['message'];
      stanzaId?: string;
      participant?: string;
      remoteJid?: string;
    };
    if (ctx.quotedMessage && typeof ctx.quotedMessage === 'object') {
      return ctx;
    }
  }

  for (const [key, value] of Object.entries(record)) {
    if (key === 'quotedMessage' || key === 'contextInfo') continue;
    if (value && typeof value === 'object') {
      const found = findQuotedContextInfo(value, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export function extractQuotedTextForMediaFallback(msg: WAMessage): string {
  const direct = unwrapNestedMessageLayer(msg.message);
  if (!direct) return '';
  const ctxInfo = findQuotedContextInfo(direct);
  if (!ctxInfo?.quotedMessage) return '';
  const q = unwrapNestedMessageLayer(ctxInfo.quotedMessage);
  if (!q) return '';
  if (typeof q.conversation === 'string') return q.conversation;
  if (q.extendedTextMessage && typeof q.extendedTextMessage === 'object') {
    return String((q.extendedTextMessage as { text?: string }).text || '');
  }
  if (q.imageMessage && typeof q.imageMessage === 'object') {
    return String((q.imageMessage as { caption?: string }).caption || '');
  }
  if (q.videoMessage && typeof q.videoMessage === 'object') {
    return String((q.videoMessage as { caption?: string }).caption || '');
  }
  if (q.documentMessage && typeof q.documentMessage === 'object') {
    return String((q.documentMessage as { caption?: string }).caption || '');
  }
  return '';
}

export function resolveStickerSourceMedia(
  msg: WAMessage,
  selfUserId?: string,
  selfUserLid?: string
): StickerSourceMedia | null {
  const directUnwrapped = unwrapNestedMessageLayer(msg.message);
  if (!directUnwrapped) return null;

  const normalizedDirectMsg: WAMessage = {
    ...msg,
    message: directUnwrapped as WAMessage['message'],
  };
  const directMatch = classifyDirectContent(directUnwrapped, normalizedDirectMsg);
  if (directMatch) return directMatch;

  const ctxInfo = findQuotedContextInfo(directUnwrapped) ?? findQuotedContextInfo(msg.message);
  if (ctxInfo?.quotedMessage) {
    const quotedUnwrapped = unwrapNestedMessageLayer(ctxInfo.quotedMessage);
    if (!quotedUnwrapped) return null;
    const selfDigits = (selfUserId || '').split('@')[0]?.split(':')[0] || '';
    const selfLidUser = (selfUserLid || '').split('@')[0]?.split(':')[0] || '';
    const partDigits = (ctxInfo.participant || '').split('@')[0]?.split(':')[0] || '';
    const isFromSelf = Boolean(
      partDigits && ((selfDigits && selfDigits === partDigits) || (selfLidUser && selfLidUser === partDigits))
    );
    const quotedMsg: WAMessage = {
      key: {
        remoteJid: ctxInfo.remoteJid || msg.key.remoteJid,
        id: ctxInfo.stanzaId || `quoted_${Date.now()}`,
        participant: ctxInfo.participant || undefined,
        fromMe: isFromSelf,
      },
      message: quotedUnwrapped as WAMessage['message'],
    };
    return classifyDirectContent(quotedUnwrapped, quotedMsg);
  }
  return null;
}

const STICKER_SCALE_PAD_VF =
  'format=rgba,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p';

function readAndValidateWebpOutput(outPath: string, contextLabel: string): Buffer {
  if (!fs.existsSync(outPath)) {
    throw new Error(`Output stiker WebP (${contextLabel}) tidak ditemukan.`);
  }
  const raw = fs.readFileSync(outPath);
  if (raw.length < 16 || !parseWebpChunks(raw)) {
    throw new Error(`Output stiker WebP (${contextLabel}) kosong atau bukan RIFF/WEBP yang valid.`);
  }
  const withExif = injectWhatsAppStickerExif(raw);
  if (withExif.length < 24 || !parseWebpChunks(withExif)) {
    throw new Error(`Gagal menyematkan metadata EXIF WhatsApp pada stiker (${contextLabel}).`);
  }
  return withExif;
}

async function encodeStaticWebpSticker(
  inPath: string,
  outPath: string,
  options?: { quality?: number; already512Canvas?: boolean; contextLabel?: string }
): Promise<Buffer> {
  const quality = options?.quality ?? 80;
  const vfArgs = options?.already512Canvas ? [] : ['-vf', STICKER_SCALE_PAD_VF];
  const hasFfmpeg = checkBinaryAvailable('ffmpeg');
  let lastErr: unknown = null;

  if (hasFfmpeg) {
    const pixFmtArgs = ['-pix_fmt', 'yuva420p'];
    // Primary FFmpeg command: no -preset (not supported uniformly in FFmpegKit libwebp) and no -vsync
    const primaryArgs = [
      '-y',
      '-i',
      inPath,
      ...vfArgs,
      ...pixFmtArgs,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-lossless',
      '0',
      '-compression_level',
      '4',
      '-q:v',
      String(quality),
      '-an',
      outPath,
    ];
    try {
      await runMediaCommand('ffmpeg', primaryArgs, { timeoutMs: 25_000 });
      return readAndValidateWebpOutput(outPath, options?.contextLabel || 'static-libwebp');
    } catch (err) {
      lastErr = err;
    }

    // Minimal FFmpeg fallback without optional libwebp private options
    const minimalArgs = [
      '-y',
      '-i',
      inPath,
      ...vfArgs,
      ...pixFmtArgs,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-q:v',
      String(quality),
      '-an',
      outPath,
    ];
    try {
      await runMediaCommand('ffmpeg', minimalArgs, { timeoutMs: 25_000 });
      return readAndValidateWebpOutput(outPath, options?.contextLabel || 'static-libwebp-min');
    } catch (err) {
      lastErr = err;
    }
  }

  // Native Android Bitmap WebP fallback (handles devices where FFmpeg libwebp encoder is unavailable)
  const convertedByHost = await convertImageViaHost({
    inputPath: inPath,
    outputPath: outPath,
    format: 'webp',
    quality,
    squareSize: options?.already512Canvas ? undefined : 512,
  }).catch((err) => {
    lastErr = err;
    return false;
  });
  if (convertedByHost) {
    return readAndValidateWebpOutput(outPath, options?.contextLabel || 'android-bitmap-webp');
  }

  const reason = lastErr instanceof Error ? lastErr.message : 'Encoder WebP tidak tersedia';
  throw new Error(`Gagal mengonversi gambar ke stiker WebP: ${reason}`);
}

export async function mediaToWebpSticker(inputBuffer: Buffer, isVideo: boolean): Promise<Buffer> {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new Error('Buffer media input kosong.');
  }
  if (isVideo) {
    assertBinary('ffmpeg', 'konversi video ke stiker WebP animasi');
  } else if (!checkBinaryAvailable('ffmpeg') && !hasAndroidBitmapBridge()) {
    assertBinary('ffmpeg', 'konversi media ke stiker WebP');
  }

  return await withTempWorkspace(
    { feature: isVideo ? 'sticker-video' : 'sticker-image', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const inPath = path.join(workDir, isVideo ? 'input.mp4' : 'input.bin');
      const outPath = path.join(workDir, 'sticker.webp');
      fs.writeFileSync(inPath, inputBuffer);

      if (!isVideo) {
        return await encodeStaticWebpSticker(inPath, outPath, {
          quality: 80,
          contextLabel: 'image-sticker',
        });
      }

      const encodeAnim = async (codec: 'libwebp_anim' | 'libwebp', q: number, fps = 12): Promise<Buffer> => {
        const args =
          codec === 'libwebp_anim'
            ? [
                '-y',
                '-i',
                inPath,
                '-t',
                '6',
                '-vf',
                `fps=${fps},${STICKER_SCALE_PAD_VF}`,
                '-pix_fmt',
                'yuva420p',
                '-c:v',
                'libwebp_anim',
                '-lossless',
                '0',
                '-compression_level',
                '4',
                '-q:v',
                String(q),
                '-loop',
                '0',
                '-an',
                outPath,
              ]
            : [
                '-y',
                '-i',
                inPath,
                '-t',
                '6',
                '-vf',
                `fps=${fps},${STICKER_SCALE_PAD_VF}`,
                '-pix_fmt',
                'yuva420p',
                '-c:v',
                'libwebp',
                '-q:v',
                String(q),
                '-loop',
                '0',
                '-an',
                outPath,
              ];
        await runMediaCommand('ffmpeg', args, { timeoutMs: 25_000 });
        return readAndValidateWebpOutput(outPath, `animated-${codec}`);
      };

      let animBuf: Buffer;
      try {
        animBuf = await encodeAnim('libwebp', 65, 12);
      } catch {
        animBuf = await encodeAnim('libwebp_anim', 65, 12);
      }

      // Adaptive re-encode if animated sticker exceeds WhatsApp 950 KB limit
      if (animBuf.length > 950 * 1024) {
        try {
          const compact = await encodeAnim('libwebp', 42, 10);
          if (compact.length < animBuf.length) {
            animBuf = compact;
          }
        } catch {
          try {
            const compactFallback = await encodeAnim('libwebp_anim', 42, 10);
            if (compactFallback.length < animBuf.length) {
              animBuf = compactFallback;
            }
          } catch {
            // Keep original validated animated buffer if compact pass fails
          }
        }
      }
      return animBuf;
    }
  );
}

export async function webpStickerToPng(stickerBuffer: Buffer): Promise<Buffer> {
  return await withTempWorkspace(
    { feature: 'sticker-toimg', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const inPath = path.join(workDir, 'input.webp');
      const outPath = path.join(workDir, 'output.png');
      fs.writeFileSync(inPath, stickerBuffer);

      const decodedByHost = await convertImageViaHost({
        inputPath: inPath,
        outputPath: outPath,
        format: 'png',
      }).catch(() => false);
      if (!decodedByHost) {
        try {
          await runMediaCommand('convert', [`${inPath}[0]`, outPath], { timeoutMs: 15_000 });
        } catch {
          await runMediaCommand('ffmpeg', ['-y', '-i', inPath, '-frames:v', '1', outPath], {
            timeoutMs: 15_000,
          });
        }
      }
      return fs.readFileSync(outPath);
    }
  );
}

export async function audioToOggOpus(inputBuffer: Buffer): Promise<Buffer> {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length < 16) {
    throw new Error('File audio kosong atau rusak (terlalu kecil).');
  }
  assertBinary('ffmpeg', 'konversi audio ke OGG/Opus');
  return await withTempWorkspace(
    { feature: 'sticker-audio-ogg', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const inPath = path.join(workDir, 'input.media');
      const outPath = path.join(workDir, 'voice.ogg');
      fs.writeFileSync(inPath, inputBuffer);
      try {
        await runMediaCommand(
          'ffmpeg',
          ['-y', '-i', inPath, '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', outPath],
          { timeoutMs: 25_000 }
        );
      } catch {
        throw new Error('Gagal mengekstrak audio (OGG/Opus): file kosong, rusak, atau format audio tidak didukung.');
      }
      if (!fs.existsSync(outPath)) {
        throw new Error('Gagal membuat file voice note OGG/Opus.');
      }
      const outBuf = fs.readFileSync(outPath);
      if (outBuf.length < 16) {
        throw new Error('Output voice note OGG/Opus kosong.');
      }
      return outBuf;
    }
  );
}

export async function audioToMp3Buffer(inputBuffer: Buffer): Promise<Buffer> {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length < 16) {
    throw new Error('File audio kosong atau rusak (terlalu kecil).');
  }
  assertBinary('ffmpeg', 'konversi audio ke MP3');
  return await withTempWorkspace(
    { feature: 'sticker-audio-mp3', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const inPath = path.join(workDir, 'input.media');
      const outPath = path.join(workDir, 'audio.mp3');
      fs.writeFileSync(inPath, inputBuffer);
      try {
        await runMediaCommand(
          'ffmpeg',
          ['-y', '-i', inPath, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', outPath],
          { timeoutMs: 25_000 }
        );
      } catch {
        throw new Error('Gagal mengekstrak audio (MP3): file kosong, rusak, atau format audio tidak didukung.');
      }
      if (!fs.existsSync(outPath)) {
        throw new Error('Gagal membuat file audio MP3.');
      }
      const outBuf = fs.readFileSync(outPath);
      if (outBuf.length < 16) {
        throw new Error('Output audio MP3 kosong.');
      }
      return outBuf;
    }
  );
}

export async function renderBratFramePng(
  text: string,
  outPngPath: string,
  variant: 'white' | 'green' = 'white'
): Promise<void> {
  const cleanedText = cleanBratText(text) || 'cuyara';
  const renderedByHost = await renderBratPngViaHost(cleanedText, outPngPath, variant).catch(() => false);
  if (renderedByHost) {
    return;
  }

  assertBinary('convert', 'render teks stiker Brat');
  const safe = escapeImageMagickLiteral(cleanedText);
  const bg = variant === 'green' ? '#8ACE00' : '#FFFFFF';
  await runMediaCommand(
    'convert',
    [
      '-size',
      '430x430',
      '-background',
      bg,
      '-fill',
      '#080808',
      '-font',
      'DejaVu-Sans',
      '-gravity',
      'center',
      `caption:${safe}`,
      '-gravity',
      'center',
      '-extent',
      '512x512',
      '-blur',
      '0x0.65',
      outPngPath,
    ],
    { timeoutMs: 15_000 }
  );
}

export async function generateBratSticker(
  rawText: string,
  variant: 'white' | 'green' = 'white'
): Promise<Buffer> {
  const text = cleanBratText(rawText);
  if (!text) {
    throw new Error('Teks untuk stiker #brat wajib diisi.');
  }
  return await withTempWorkspace(
    { feature: 'sticker-brat', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const pngPath = path.join(workDir, 'brat.png');
      const webpPath = path.join(workDir, 'brat.webp');
      await renderBratFramePng(text, pngPath, variant);
      return await encodeStaticWebpSticker(pngPath, webpPath, {
        quality: 82,
        already512Canvas: true,
        contextLabel: 'brat-sticker',
      });
    }
  );
}

export async function generateBratVideoSticker(
  rawText: string,
  variant: 'white' | 'green' = 'white'
): Promise<Buffer> {
  const text = cleanBratText(rawText);
  if (!text) {
    throw new Error('Teks untuk stiker #bratvideo wajib diisi.');
  }
  const words = text.split(/\s+/).filter(Boolean).slice(0, 14);
  return await withTempWorkspace(
    { feature: 'sticker-bratvideo', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      let frameIndex = 1;
      for (let i = 0; i < words.length; i += 1) {
        const partial = words.slice(0, i + 1).join(' ');
        const framePath = path.join(workDir, `frame_${String(frameIndex).padStart(3, '0')}.png`);
        await renderBratFramePng(partial, framePath, variant);
        frameIndex += 1;
      }
      // Hold final frame slightly longer for clean loop readability
      const lastFrame = path.join(workDir, `frame_${String(frameIndex - 1).padStart(3, '0')}.png`);
      const holdFrame = path.join(workDir, `frame_${String(frameIndex).padStart(3, '0')}.png`);
      fs.copyFileSync(lastFrame, holdFrame);

      const outPath = path.join(workDir, 'bratvideo.webp');
      try {
        await runMediaCommand(
          'ffmpeg',
          [
            '-y',
            '-framerate',
            '2.5',
            '-i',
            path.join(workDir, 'frame_%03d.png'),
            '-c:v',
            'libwebp_anim',
            '-lossless',
            '0',
            '-compression_level',
            '4',
            '-q:v',
            '72',
            '-loop',
            '0',
            '-an',
            outPath,
          ],
          { timeoutMs: 30_000 }
        );
        return readAndValidateWebpOutput(outPath, 'bratvideo-libwebp_anim');
      } catch {
        await runMediaCommand(
          'ffmpeg',
          [
            '-y',
            '-framerate',
            '2.5',
            '-i',
            path.join(workDir, 'frame_%03d.png'),
            '-c:v',
            'libwebp',
            '-q:v',
            '72',
            '-loop',
            '0',
            '-an',
            outPath,
          ],
          { timeoutMs: 30_000 }
        );
        return readAndValidateWebpOutput(outPath, 'bratvideo-libwebp');
      }
    }
  );
}

export async function generateStickerAudioCard(
  rawTitle: string,
  durationSeconds?: number
): Promise<Buffer> {
  const title = cleanBratText(rawTitle || 'CUYARA AUDIO NOTE', 60) || 'CUYARA AUDIO NOTE';
  const durationBadge =
    typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? formatSecLabel(durationSeconds)
      : 'VOICE';

  return await withTempWorkspace(
    { feature: 'sticker-audio-card', prefix: 'cuyara-stk-' },
    async ({ path: workDir }) => {
      const pngPath = path.join(workDir, 'audio_card.png');
      const webpPath = path.join(workDir, 'audio_card.webp');
      const renderedByHost = await renderAudioCardPngViaHost({
        title,
        badgeLabel: `CUYARA AUDIO · ${durationBadge}`,
        outPngPath: pngPath,
        canvasSize: 512,
        transparent: true,
      }).catch(() => false);

    if (!renderedByHost) {
      let generatedViaConvert = false;
      if (checkBinaryAvailable('convert')) {
        const safeTitle = escapeImageMagickLiteral(title);
        try {
          await runMediaCommand(
            'convert',
            [
              '-size',
              '512x512',
              'xc:none',
              '-fill',
              '#141217',
              '-stroke',
              '#E92E9A',
              '-strokewidth',
              '6',
              '-draw',
              'roundrectangle 28,96 484,416 42,42',
              '-stroke',
              'none',
              '-fill',
              '#E92E9A',
              '-draw',
              'circle 116,256 116,204',
              '-fill',
              '#F6F2F6',
              '-draw',
              'polygon 104,232 104,280 142,256',
              '-fill',
              '#E92E9A',
              '-draw',
              'roundrectangle 192,238 206,274 6,6',
              '-draw',
              'roundrectangle 218,214 232,298 6,6',
              '-draw',
              'roundrectangle 244,228 258,284 6,6',
              '-draw',
              'roundrectangle 270,198 284,314 6,6',
              '-draw',
              'roundrectangle 296,222 310,290 6,6',
              '-draw',
              'roundrectangle 322,208 336,304 6,6',
              '-draw',
              'roundrectangle 348,236 362,276 6,6',
              '-draw',
              'roundrectangle 374,218 388,294 6,6',
              '-draw',
              'roundrectangle 400,242 414,270 6,6',
              '-fill',
              '#F6F2F6',
              '-font',
              'DejaVu-Sans-Bold',
              '-pointsize',
              '24',
              '-gravity',
              'north',
              '-annotate',
              '+0+128',
              safeTitle,
              '-fill',
              '#35C98A',
              '-font',
              'DejaVu-Sans-Mono-Bold',
              '-pointsize',
              '20',
              '-gravity',
              'south',
              '-annotate',
              '+0+126',
              `CUYARA AUDIO · ${durationBadge}`,
              pngPath,
            ],
            { timeoutMs: 15_000 }
          );
          generatedViaConvert = fs.existsSync(pngPath) && fs.statSync(pngPath).size > 0;
        } catch {
          generatedViaConvert = false;
        }
      }
      if (!generatedViaConvert) {
        fs.writeFileSync(pngPath, createAudioCardFallbackPngBuffer(512, true));
      }
    }

      return await encodeStaticWebpSticker(pngPath, webpPath, {
        quality: 85,
        already512Canvas: true,
        contextLabel: 'audio-card-sticker',
      });
    }
  );
}

export interface StickerPluginCallbacks {
  botId?: string;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  downloadTikTokFn?: typeof downloadPublicTikTokVideo;
  downloadMediaFn?: (sock: WASocket, targetMsg: WAMessage) => Promise<Buffer>;
}

function extractFirstHttpUrl(raw: string): { url: string | null; remainingText: string } {
  const match = /https?:\/\/[^\s<>'"]+/i.exec(raw);
  if (!match) return { url: null, remainingText: raw.trim() };
  const cleanedUrl = match[0].replace(/[),.;!?]+$/, '');
  const remainingText = `${raw.slice(0, match.index)} ${raw.slice(match.index + match[0].length)}`.trim();
  return { url: cleanedUrl, remainingText };
}

export class StickerPlugin {
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: StickerPluginCallbacks;
  private readonly mediaEngine: MediaEngine;
  private readonly baileysSilentLogger = pino({ level: 'silent' });

  constructor(
    logger: StructuredBotLogger,
    callbacks: StickerPluginCallbacks,
    mediaEngine?: MediaEngine
  ) {
    this.logger = logger;
    this.callbacks = callbacks;
    const fallbackRoot = process.env.BOT_STORAGE_DIR || path.resolve(process.cwd(), 'data', 'core');
    this.mediaEngine = mediaEngine ?? new MediaEngine(fallbackRoot, { botId: callbacks.botId });
  }

  getMediaEngine(): MediaEngine {
    return this.mediaEngine;
  }

  private async downloadMedia(sock: WASocket, targetMsg: WAMessage): Promise<Buffer> {
    if (this.callbacks.downloadMediaFn) {
      return this.callbacks.downloadMediaFn(sock, targetMsg);
    }
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;
    const buf = await withScopedBaileysTempWorkspace(
      { feature: 'sticker-media-download', botId: this.callbacks.botId },
      async () =>
        await downloadMediaMessage(
          targetMsg,
          'buffer',
          {},
          reuploadFn
            ? {
                logger: this.baileysSilentLogger,
                reuploadRequest: reuploadFn,
              }
            : undefined
        )
    );
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      throw new Error('Media kosong atau gagal didekripsi dari WhatsApp.');
    }
    return buf;
  }

  async handleWhatsAppStickerCommand(
    sock: WASocket,
    msg: WAMessage,
    commandName: string,
    argsText: string
  ): Promise<boolean> {
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid) return false;

    const sendReply = async (content: Parameters<WASocket['sendMessage']>[1]) => {
      const sent = isBaileysMediaPayload(content)
        ? await withScopedBaileysTempWorkspace(
            { feature: 'sticker-media-upload', botId: this.callbacks.botId },
            async () => await sock.sendMessage(remoteJid, content, { quoted: msg })
          )
        : await sock.sendMessage(remoteJid, content, { quoted: msg });
      this.callbacks.rememberSentId(sent?.key?.id);
      this.callbacks.patchStats((prev) => ({
        ...prev,
        messagesOut: (prev.messagesOut ?? 0) + 1,
      }));
    };

    const cmd = String(commandName ?? '').trim().toLowerCase();

    try {
      if (cmd === 's' || cmd === 'sticker' || cmd === 'stiker') {
        const source = resolveStickerSourceMedia(msg, sock.user?.id, sock.user?.lid);
        if (!source || (source.kind !== 'IMAGE' && source.kind !== 'VIDEO')) {
          await sendReply({
            text: 'Kirim atau reply foto/video/GIF dengan perintah #s atau #sticker.',
          });
          return true;
        }
        const rawBuf = await this.downloadMedia(sock, source.syntheticMsg);
        const webpBuf = await mediaToWebpSticker(rawBuf, source.kind === 'VIDEO');
        await sendReply({ sticker: webpBuf });
        this.callbacks.patchStats((prev) => ({
          ...prev,
          stickersCreated: (prev.stickersCreated ?? 0) + 1,
        }));
        this.logger.push('SUCCESS', 'STICKER', `Stiker ${source.kind} berhasil dibuat & dikirim.`);
        return true;
      }

      if (cmd === 'toimg') {
        const source = resolveStickerSourceMedia(msg, sock.user?.id, sock.user?.lid);
        if (!source || source.kind !== 'STICKER') {
          await sendReply({
            text: 'Reply sebuah stiker dengan perintah #toimg untuk mengubahnya menjadi gambar PNG.',
          });
          return true;
        }
        const webpBuf = await this.downloadMedia(sock, source.syntheticMsg);
        const pngBuf = await webpStickerToPng(webpBuf);
        await sendReply({
          image: pngBuf,
          caption: 'CUYARA Sticker -> Image (#toimg)',
          mimetype: 'image/png',
        });
        this.logger.push('SUCCESS', 'STICKER', 'Konversi stiker ke gambar (#toimg) berhasil.');
        return true;
      }

      if (cmd === 'brat' || cmd === 'bratgreen') {
        const useGreen = cmd === 'bratgreen' || /^--green(?:\s+|$)/i.test(argsText);
        const text = argsText.replace(/^--green(?:\s+|$)/i, '').trim();
        if (!text) {
          await sendReply({ text: 'Contoh penggunaan: #brat halo cuyara core' });
          return true;
        }
        const webpBuf = await generateBratSticker(text, useGreen ? 'green' : 'white');
        await sendReply({ sticker: webpBuf });
        this.callbacks.patchStats((prev) => ({
          ...prev,
          stickersCreated: (prev.stickersCreated ?? 0) + 1,
        }));
        this.logger.push('SUCCESS', 'STICKER', `Stiker #${cmd} berhasil dibuat.`);
        return true;
      }

      if (cmd === 'bratvideo' || cmd === 'bratvid') {
        const useGreen = /^--green(?:\s+|$)/i.test(argsText);
        const text = argsText.replace(/^--green(?:\s+|$)/i, '').trim();
        if (!text) {
          await sendReply({ text: 'Contoh penggunaan: #bratvideo halo cuyara core' });
          return true;
        }
        const webpBuf = await generateBratVideoSticker(text, useGreen ? 'green' : 'white');
        await sendReply({ sticker: webpBuf });
        this.callbacks.patchStats((prev) => ({
          ...prev,
          stickersCreated: (prev.stickersCreated ?? 0) + 1,
        }));
        this.logger.push('SUCCESS', 'STICKER', 'Stiker animasi #bratvideo berhasil dibuat.');
        return true;
      }

      if (cmd === 'stickeraudio' || cmd === 'stikeraudio' || cmd === 'sa') {
        const wantsWebp = /(?:^|\s)--(?:webp|sticker)(?:\s|$)/i.test(argsText);
        const wantsMp3 = !wantsWebp && /(?:^|\s)--mp3(?:\s|$)/i.test(argsText);
        const wantsAudioOnly = !wantsWebp && /(?:^|\s)--(?:audio|ptt|mp3)(?:\s|$)/i.test(argsText);
        const strippedArgs = argsText
          .replace(/(?:^|\s)--(?:mp4|webp|sticker|audio|ptt|mp3)(?=\s|$)/gi, ' ')
          .trim();
        const source = resolveStickerSourceMedia(msg, sock.user?.id, sock.user?.lid);
        let { url: urlFromArgs, remainingText } = extractFirstHttpUrl(strippedArgs);

        if (!source && !urlFromArgs) {
          const quotedText = extractQuotedTextForMediaFallback(msg);
          const quotedUrl = extractFirstHttpUrl(quotedText).url;
          if (quotedUrl) {
            urlFromArgs = quotedUrl;
          }
        }

        if (!source && !urlFromArgs) {
          await sendReply({
            text: [
              'Cara pakai Sticker Audio (#sa):',
              '1. Reply/kirim video bersuara dengan `#sa` -> 1 MP4 1:1 (H.264 + AAC) ber-audio.',
              '2. Kirim `#sa https://vt.tiktok.com/...` atau link publik TikTok -> MP4 1:1 + audio asli TikTok.',
              '3. Reply voice note / audio dengan `#sa [judul]` -> MP4 1:1 kartu visual + audio.',
              '4. Reply foto/stiker dengan `#sa https://domain/audio.mp3` -> MP4 1:1 dengan audio eksternal.',
              '5. Mode lain: `--webp` (Stiker WebP EXIF + Voice Note PTT terpisah) · `--audio` / `--mp3` (ekstrak audio saja).',
              'ℹ️ Catatan: Format stiker WebP WhatsApp secara spesifikasi tidak mendukung audio stream tersemat.',
            ].join('\n'),
          });
          return true;
        }

        const cleanedTitle = remainingText.replace(/^[\s|]+|[\s|]+$/g, '').trim();
        const titleLabel = cleanedTitle || 'CUYARA Sticker Audio';
        const downloadTikTok = this.callbacks.downloadTikTokFn ?? downloadPublicTikTokVideo;
        const externalAudioUrl = urlFromArgs && !isTikTokUrl(urlFromArgs) ? urlFromArgs : undefined;

        const inspectDownloadedMedia = async (
          rawBuf: Buffer,
          mimeHint?: string
        ): Promise<{
          kind: 'VIDEO' | 'AUDIO' | 'IMAGE' | 'STICKER' | 'UNKNOWN';
          hasVideo: boolean;
          hasAudio: boolean;
          probeSucceeded: boolean;
          videoCodec: string | null;
          audioCodec: string | null;
          durationSec: number;
          sigMime: string;
          sigExt: string;
        }> => {
          if (!Buffer.isBuffer(rawBuf) || rawBuf.length < 16) {
            throw new Error('File media kosong atau rusak (ukurannya terlalu kecil).');
          }
          const sig = detectFileSignatureKind(rawBuf, mimeHint || '', '');
          const probe = await withTempWorkspace(
            { feature: 'sticker-audio-inspect', prefix: 'cuyara-stk-' },
            async ({ path: probeDir }) => {
              const tempPath = path.join(probeDir, `inspect.${sig.ext}`);
              fs.writeFileSync(tempPath, rawBuf);
              return await probeMediaFile(tempPath).catch(() => null);
            }
          );

          const imageCodecs = new Set(['webp', 'png', 'mjpeg', 'bmp', 'gif', 'tiff']);
          const vCodec = probe?.videoCodec?.toLowerCase() ?? null;
          const aCodec = probe?.audioCodec?.toLowerCase() ?? null;
          const hasRealVideoStream = Boolean(probe?.hasVideo && vCodec && !imageCodecs.has(vCodec));
          const hasAudioStream = Boolean(probe?.hasAudio || aCodec);

          const extToMime: Record<string, string> = {
            '.webp': 'image/webp',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.mp4': 'video/mp4',
            '.webm': 'video/webm',
            '.m4a': 'audio/mp4',
            '.ogg': 'audio/ogg',
            '.mp3': 'audio/mpeg',
            '.aac': 'audio/aac',
            '.flac': 'audio/flac',
            '.wav': 'audio/wav',
          };
          const sigMime = extToMime[sig.ext] || mimeHint || 'application/octet-stream';

          let detectedKind: 'VIDEO' | 'AUDIO' | 'IMAGE' | 'STICKER' | 'UNKNOWN' = 'UNKNOWN';
          if (sig.kind === 'WEBP') {
            detectedKind = 'STICKER';
          } else if (hasRealVideoStream) {
            detectedKind = 'VIDEO';
          } else if (probe !== null && !hasRealVideoStream && hasAudioStream && sig.kind !== 'IMAGE') {
            detectedKind = 'AUDIO';
          } else if (sig.kind === 'AUDIO') {
            detectedKind = 'AUDIO';
          } else if (sig.kind === 'VIDEO') {
            detectedKind = 'VIDEO';
          } else if (sig.kind === 'IMAGE' || (vCodec && imageCodecs.has(vCodec))) {
            detectedKind = 'IMAGE';
          } else if (source?.kind === 'VIDEO') {
            detectedKind = 'VIDEO';
          } else if (source?.kind === 'AUDIO') {
            detectedKind = 'AUDIO';
          } else if (source?.kind === 'STICKER') {
            detectedKind = 'STICKER';
          } else if (source?.kind === 'IMAGE') {
            detectedKind = 'IMAGE';
          }

          return {
            kind: detectedKind,
            hasVideo: hasRealVideoStream || detectedKind === 'VIDEO',
            hasAudio: hasAudioStream,
            probeSucceeded: probe !== null,
            videoCodec: vCodec,
            audioCodec: aCodec,
            durationSec: probe?.durationSec ?? 0,
            sigMime,
            sigExt: sig.ext.replace(/^\./, ''),
          };
        };

        // Mode ekstrak audio saja (--audio / --ptt / --mp3)
        if (wantsAudioOnly) {
          let audioSourceBuf: Buffer;
          let originLabel = 'media';

          if (urlFromArgs && isTikTokUrl(urlFromArgs)) {
            this.logger.push('INFO', 'STICKER', `Mengunduh video publik TikTok untuk ekstraksi audio (#${commandName})...`);
            const tt = await downloadTikTok(urlFromArgs);
            if (!tt.hasAudio) {
              throw new Error('Video TikTok tersebut tidak memiliki track audio yang dapat diekstrak.');
            }
            audioSourceBuf = tt.buffer;
            originLabel = tt.title || 'TikTok Audio';
          } else if (source) {
            const rawBuf = await this.downloadMedia(sock, source.syntheticMsg);
            const inspected = await inspectDownloadedMedia(rawBuf, source.mimeType);
            if (!inspected.hasAudio && inspected.kind !== 'AUDIO') {
              throw new Error(
                inspected.kind === 'VIDEO'
                  ? 'Video yang di-reply tidak memiliki track audio (video bisu).'
                  : 'Media yang di-reply tidak memiliki track audio untuk diekstrak.'
              );
            }
            if (inspected.kind === 'AUDIO' && inspected.probeSucceeded && !inspected.hasAudio) {
              throw new Error('File audio kosong, rusak, atau tidak memiliki track audio yang valid.');
            }
            audioSourceBuf = rawBuf;
            originLabel = source.kind;
          } else if (externalAudioUrl) {
            const dl = await downloadSafeAudioFromUrl(externalAudioUrl);
            audioSourceBuf = dl.buffer;
            originLabel = 'URL Audio';
          } else {
            throw new Error('Sertakan video/audio atau link TikTok untuk mengekstrak audio.');
          }

          if (wantsMp3) {
            const mp3Buf = await audioToMp3Buffer(audioSourceBuf);
            await sendReply({
              audio: mp3Buf,
              mimetype: 'audio/mpeg',
              ptt: false,
            });
            this.logger.push('SUCCESS', 'STICKER', `Audio MP3 diekstrak dari ${originLabel} (${mp3Buf.length}B).`);
          } else {
            const pttBuf = await audioToOggOpus(audioSourceBuf);
            await sendReply({
              audio: pttBuf,
              mimetype: 'audio/ogg; codecs=opus',
              ptt: true,
            });
            this.logger.push('SUCCESS', 'STICKER', `Audio Voice Note (OGG/Opus) diekstrak dari ${originLabel} (${pttBuf.length}B).`);
          }
          return true;
        }

        // Default #sa: SATU output MP4 (H.264 + AAC) hasil komposisi FFmpeg melalui MediaEngine (tidak pernah kirim ulang video mentah).
        if (!wantsWebp) {
          let result;
          if (urlFromArgs && isTikTokUrl(urlFromArgs)) {
            this.logger.push('INFO', 'STICKER', `Mengunduh video publik TikTok untuk #${commandName}...`);
            const tt = await downloadTikTok(urlFromArgs);
            this.logger.push(
              'INFO',
              'STICKER',
              `Video TikTok terunduh (${Math.round(tt.buffer.length / 1024)} KB, audio=${String(tt.hasAudio)}). Memproses via FFmpeg...`
            );
            result = await this.mediaEngine.composeStickerAudioVideo({
              visualBuffer: tt.buffer,
              visualMimeType: 'video/mp4',
              visualFileName: 'tiktok.mp4',
              audioMode: 'KEEP',
              aspectRatio: '1:1',
              quality: 'STANDARD',
              title: tt.title || titleLabel,
            });
          } else if (urlFromArgs && !source) {
            result = await withTempWorkspace(
              { feature: 'sticker-audio-url-backdrop', prefix: 'cuyara-stk-' },
              async ({ path: workDir }) => {
                const bgPngPath = path.join(workDir, 'backdrop.png');
                await renderAudioVisualBackdropPng(bgPngPath, titleLabel);
                return await this.mediaEngine.composeStickerAudioVideo({
                  visualBuffer: fs.readFileSync(bgPngPath),
                  visualMimeType: 'image/png',
                  visualFileName: 'backdrop.png',
                  audioUrl: urlFromArgs,
                  audioMode: 'REPLACE',
                  aspectRatio: '1:1',
                  quality: 'STANDARD',
                  title: titleLabel,
                });
              }
            );
          } else if (source) {
            const rawMediaBuf = await this.downloadMedia(sock, source.syntheticMsg);
            const inspected = await inspectDownloadedMedia(rawMediaBuf, source.mimeType);

            if (inspected.kind === 'AUDIO') {
              const unwrapped = unwrapNestedMessageLayer(source.syntheticMsg.message);
              const audioMeta = unwrapped?.audioMessage as { seconds?: number; mimetype?: string } | undefined;
              result = await withTempWorkspace(
                { feature: 'sticker-audio-reply-backdrop', prefix: 'cuyara-stk-' },
                async ({ path: workDir }) => {
                  const bgPngPath = path.join(workDir, 'backdrop.png');
                  await renderAudioVisualBackdropPng(
                    bgPngPath,
                    titleLabel,
                    audioMeta?.seconds || (inspected.durationSec > 0 ? Math.round(inspected.durationSec) : undefined)
                  );
                  return await this.mediaEngine.composeStickerAudioVideo({
                    visualBuffer: fs.readFileSync(bgPngPath),
                    visualMimeType: 'image/png',
                    visualFileName: 'backdrop.png',
                    audioBuffer: rawMediaBuf,
                    audioMimeType: audioMeta?.mimetype || inspected.sigMime || source.mimeType || 'audio/ogg',
                    audioFileName: `audio.${inspected.sigExt || 'ogg'}`,
                    audioMode: 'REPLACE',
                    aspectRatio: '1:1',
                    quality: 'STANDARD',
                    title: titleLabel,
                  });
                }
              );
            } else {
              if (
                (inspected.kind === 'IMAGE' ||
                  inspected.kind === 'STICKER' ||
                  (inspected.kind === 'UNKNOWN' && !inspected.hasVideo && !inspected.hasAudio)) &&
                !externalAudioUrl
              ) {
                throw new Error(
                  'Foto atau stiker statis tidak memiliki track audio. Reply video ber-audio, voice note, atau sertakan link audio legal.'
                );
              }
              if (inspected.kind === 'VIDEO' && !inspected.hasAudio && !externalAudioUrl) {
                throw new Error(
                  inspected.probeSucceeded
                    ? 'Video yang di-reply tidak memiliki track audio (video bisu). Kirim video bersuara atau tambahkan link audio setelah #sa.'
                    : 'Stream audio pada video yang di-reply tidak dapat diverifikasi oleh ffprobe. Pastikan FFmpeg/FFprobe terpasang atau sertakan link audio setelah #sa.'
                );
              }
              const visualMime =
                inspected.sigMime ||
                source.mimeType ||
                (inspected.kind === 'VIDEO'
                  ? 'video/mp4'
                  : inspected.kind === 'STICKER'
                  ? 'image/webp'
                  : 'image/jpeg');
              const visualFileName =
                inspected.kind === 'VIDEO'
                  ? `video.${inspected.sigExt || 'mp4'}`
                  : inspected.kind === 'STICKER'
                  ? 'sticker.webp'
                  : `image.${inspected.sigExt || 'jpg'}`;

              this.logger.push(
                'INFO',
                'STICKER',
                `Memproses ${inspected.kind} (${Math.round(rawMediaBuf.length / 1024)} KB, hasAudio=${String(inspected.hasAudio)}) menjadi MP4 1:1 (H.264+AAC)...`
              );
              result = await this.mediaEngine.composeStickerAudioVideo({
                visualBuffer: rawMediaBuf,
                visualMimeType: visualMime,
                visualFileName,
                audioUrl: externalAudioUrl,
                audioMode: externalAudioUrl ? 'REPLACE' : 'KEEP',
                aspectRatio: '1:1',
                quality: 'STANDARD',
                title: titleLabel,
              });
            }
          } else {
            return true;
          }

          await sendReply({
            video: result.buffer,
            mimetype: 'video/mp4',
            caption: [
              `CUYARA Sticker Audio MP4 (1:1) · ${result.record.durationSec}s · ${result.record.sizeLabel}`,
              'ℹ️ Catatan: Format stiker WebP WhatsApp tidak membawa track audio; ketik #sa --webp untuk stiker WebP + voice note terpisah.',
            ].join('\n'),
          });
          this.callbacks.patchStats((prev) => ({
            ...prev,
            stickersCreated: (prev.stickersCreated ?? 0) + 1,
          }));
          this.logger.push(
            'SUCCESS',
            'STICKER',
            `Sticker Audio MP4 (#${commandName}) berhasil diproses FFmpeg & dikirim (${result.record.width}x${result.record.height}, ${result.record.durationSec}s, ${result.record.sizeLabel}).`
          );
          return true;
        }

        // Mode opt-in (--webp): Stiker WebP (EXIF CUYARA) + Audio PTT OGG/Opus terpisah
        const sendStickerThenPtt = async (stickerBuf: Buffer, pttBuf?: Buffer | null, emptyAudioNote?: string) => {
          const sentSticker = await withScopedBaileysTempWorkspace(
            { feature: 'sticker-webp-upload', botId: this.callbacks.botId },
            async () => await sock.sendMessage(remoteJid, { sticker: stickerBuf }, { quoted: msg })
          );
          this.callbacks.rememberSentId(sentSticker?.key?.id);
          this.callbacks.patchStats((prev) => ({
            ...prev,
            stickersCreated: (prev.stickersCreated ?? 0) + 1,
            messagesOut: (prev.messagesOut ?? 0) + 1,
          }));

          if (pttBuf && pttBuf.length > 0) {
            const sentPtt = await withScopedBaileysTempWorkspace(
              { feature: 'sticker-ptt-upload', botId: this.callbacks.botId },
              async () =>
                await sock.sendMessage(
                  remoteJid,
                  {
                    audio: pttBuf,
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true,
                  },
                  { quoted: sentSticker ?? msg }
                )
            );
            this.callbacks.rememberSentId(sentPtt?.key?.id);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          } else if (emptyAudioNote) {
            await sendReply({ text: emptyAudioNote });
          }
        };

        if (urlFromArgs && isTikTokUrl(urlFromArgs)) {
          const tt = await downloadTikTok(urlFromArgs);
          const webpSticker = await mediaToWebpSticker(tt.buffer, true);
          let pttBuf: Buffer | null = null;
          if (tt.hasAudio) {
            pttBuf = await audioToOggOpus(tt.buffer);
          }
          await sendStickerThenPtt(
            webpSticker,
            pttBuf,
            pttBuf ? undefined : 'Stiker animasi TikTok dibuat, namun video sumber tidak memiliki track audio.'
          );
          this.logger.push(
            'SUCCESS',
            'STICKER',
            `Sticker Audio TikTok (#${commandName} --webp) dikirim: stiker WebP (${webpSticker.length}B)${pttBuf ? ` + PTT (${pttBuf.length}B)` : ' tanpa audio'}.`
          );
          return true;
        }

        if (urlFromArgs && !source) {
          const downloaded = await downloadSafeAudioFromUrl(urlFromArgs);
          const pttBuf = await audioToOggOpus(downloaded.buffer);
          const cardSticker = await generateStickerAudioCard(titleLabel);
          await sendStickerThenPtt(cardSticker, pttBuf);
          this.logger.push('SUCCESS', 'STICKER', `Sticker Audio dari URL (#${commandName} --webp) dikirim.`);
          return true;
        }

        if (source) {
          const rawBuf = await this.downloadMedia(sock, source.syntheticMsg);
          const inspected = await inspectDownloadedMedia(rawBuf, source.mimeType);

          if (inspected.kind === 'AUDIO') {
            const unwrapped = unwrapNestedMessageLayer(source.syntheticMsg.message);
            const durationSec =
              (unwrapped?.audioMessage as { seconds?: number } | undefined)?.seconds ||
              (inspected.durationSec > 0 ? Math.round(inspected.durationSec) : undefined);
            const [cardSticker, pttBuf] = await Promise.all([
              generateStickerAudioCard(titleLabel, durationSec),
              audioToOggOpus(rawBuf),
            ]);
            await sendStickerThenPtt(cardSticker, pttBuf);
            this.logger.push('SUCCESS', 'STICKER', `Sticker Audio dari voice note (#${commandName} --webp) dikirim.`);
            return true;
          }

          if (inspected.kind === 'VIDEO') {
            const webpSticker = await mediaToWebpSticker(rawBuf, true);
            let pttBuf: Buffer | null = null;
            if (externalAudioUrl) {
              const dl = await downloadSafeAudioFromUrl(externalAudioUrl);
              pttBuf = await audioToOggOpus(dl.buffer);
            } else if (inspected.hasAudio) {
              pttBuf = await audioToOggOpus(rawBuf);
            }

            await sendStickerThenPtt(
              webpSticker,
              pttBuf,
              pttBuf
                ? undefined
                : 'Stiker animasi WebP dibuat (EXIF CUYARA). Video sumber tidak memiliki audio sehingga voice note tidak diekstrak.'
            );
            this.logger.push(
              'SUCCESS',
              'STICKER',
              `Sticker Audio video (#${commandName} --webp) dikirim: animated WebP (${webpSticker.length}B)${pttBuf ? ` + PTT (${pttBuf.length}B)` : ' (video bisu)'}.`
            );
            return true;
          }

          const webpSticker =
            inspected.kind === 'STICKER'
              ? injectWhatsAppStickerExif(rawBuf)
              : await mediaToWebpSticker(rawBuf, false);
          let pttBuf: Buffer | null = null;
          if (externalAudioUrl) {
            const dl = await downloadSafeAudioFromUrl(externalAudioUrl);
            pttBuf = await audioToOggOpus(dl.buffer);
          }
          await sendStickerThenPtt(
            webpSticker,
            pttBuf,
            pttBuf
              ? undefined
              : 'Stiker WebP dibuat. Untuk menambahkan suara ke foto/stiker, sertakan URL audio legal: `#sa https://domain/audio.mp3 --webp`.'
          );
          this.logger.push('SUCCESS', 'STICKER', `Sticker Audio visual (#${commandName} --webp) dikirim.`);
          return true;
        }

        return true;
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Sticker processing failed';
      this.logger.push('ERROR', 'STICKER', `Gagal memproses #${commandName}: ${reason}`);
      await sendReply({ text: `Gagal memproses stiker (${commandName}): ${reason}` }).catch(
        () => undefined
      );
      return true;
    }

    return false;
  }
}
