import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';
import { resolveSafeSubpath } from './configManager.ts';
import {
  convertImageViaHost,
  isMediaBinaryAvailable,
  renderAudioCardPngViaHost,
  runMediaCommand,
} from './nativeCommandRunner.ts';
import {
  registerTempFallbackRoot,
  withTempWorkspace,
} from './tempDirectoryManager.ts';
import type {
  StickerAudioAspectRatio,
  StickerAudioMode,
  StickerAudioQuality,
  StickerAudioRecord,
} from './types.ts';

export const MEDIA_MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB per file/download
export const MEDIA_MAX_DURATION_SECONDS = 60;
export const MEDIA_DEFAULT_DURATION_SECONDS = 30;
export const MEDIA_EXEC_TIMEOUT_MS = 45_000;
export const MEDIA_FETCH_TIMEOUT_MS = 15_000;

export interface MediaBinaryCapabilities {
  ffmpeg: boolean;
  ffprobe: boolean;
  imagemagick: boolean;
}

export interface MediaProbeStream {
  codecType: string;
  codecName: string;
  width?: number;
  height?: number;
  durationSec?: number;
  sampleRate?: number;
  channels?: number;
}

export interface MediaProbeResult {
  formatName: string;
  durationSec: number;
  sizeBytes: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number | null;
  height: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  streams: MediaProbeStream[];
}

export interface ComposeStickerAudioInput {
  storageRootDir: string;
  visualBuffer?: Buffer;
  visualMimeType?: string;
  visualFileName?: string;
  audioBuffer?: Buffer;
  audioMimeType?: string;
  audioFileName?: string;
  audioUrl?: string;
  audioMode?: StickerAudioMode;
  aspectRatio?: StickerAudioAspectRatio;
  durationSeconds?: number;
  quality?: StickerAudioQuality;
  title?: string;
  onProgress?: (stage: string, percent: number) => void;
}

export interface ComposeStickerAudioResult {
  record: StickerAudioRecord;
  buffer: Buffer;
  absPath: string;
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16.0.0/12
  if (a === 192 && b === 168) return true; // Private 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    return isPrivateOrBlockedIpv4(ip);
  }
  if (net.isIPv6(ip)) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    const v4Mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (v4Mapped) {
      return isPrivateOrBlockedIpv4(v4Mapped[1]);
    }
    return false;
  }
  return true;
}

export async function validateSafeExternalUrl(rawUrl: string, label = 'URL'): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error(`${label} tidak valid.`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${label} hanya mendukung protokol http:// atau https://.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`${label} tidak boleh menyertakan kredensial userinfo.`);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`${label} ditolak oleh proteksi SSRF (host lokal/internal tidak diizinkan).`);
  }

  if (net.isIP(host)) {
    if (isBlockedIpAddress(host)) {
      throw new Error(`${label} ditolak oleh proteksi SSRF (alamat IP private/loopback diblokir).`);
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (records.length === 0) {
      throw new Error(`DNS host ${label} tidak dapat di-resolve.`);
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new Error(`${label} ditolak oleh proteksi SSRF (DNS mengarah ke IP private/loopback).`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('SSRF')) throw err;
    throw new Error(
      `Gagal memverifikasi DNS host ${label}: ${err instanceof Error ? err.message : 'DNS error'}`
    );
  }

  return parsed;
}

export function checkBinaryAvailable(cmd: string): boolean {
  return isMediaBinaryAvailable(cmd);
}

export function detectMediaBinaries(): MediaBinaryCapabilities {
  return {
    ffmpeg: checkBinaryAvailable('ffmpeg'),
    ffprobe: checkBinaryAvailable('ffprobe'),
    imagemagick: checkBinaryAvailable('convert'),
  };
}

export type SupportedMp4VideoCodec = 'libx264' | 'libopenh264' | 'h264_mediacodec' | 'mpeg4';

let cachedMp4VideoCodec: SupportedMp4VideoCodec | null = null;

export function resetVideoEncoderCache(): void {
  cachedMp4VideoCodec = null;
}

export function parseAvailableFfmpegEncoders(rawOutput: string): Set<string> {
  const encoders = new Set<string>();
  const re = /^\s*[VAS][A-Z.]{5}\s+([a-zA-Z0-9_]+)\b/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(rawOutput)) !== null) {
    if (match[1]) encoders.add(match[1]);
  }
  return encoders;
}

export async function selectMp4VideoCodec(): Promise<SupportedMp4VideoCodec> {
  if (cachedMp4VideoCodec) return cachedMp4VideoCodec;
  try {
    const res = await runMediaCommand('ffmpeg', ['-hide_banner', '-encoders'], {
      timeoutMs: 8_000,
    });
    const combined = `${res.stdout}\n${res.stderr}`;
    const available = parseAvailableFfmpegEncoders(combined);
    if (available.has('libx264')) {
      cachedMp4VideoCodec = 'libx264';
      return 'libx264';
    }
    if (available.has('libopenh264')) {
      cachedMp4VideoCodec = 'libopenh264';
      return 'libopenh264';
    }
    if (available.has('h264_mediacodec')) {
      cachedMp4VideoCodec = 'h264_mediacodec';
      return 'h264_mediacodec';
    }
    if (available.has('mpeg4')) {
      cachedMp4VideoCodec = 'mpeg4';
      return 'mpeg4';
    }
  } catch {
    // Fallback below if -encoders probing fails
  }
  cachedMp4VideoCodec = process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1' ? 'libopenh264' : 'libx264';
  return cachedMp4VideoCodec;
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectFileSignatureKind(buf: Buffer, mimeHint = '', nameHint = ''): {
  kind: 'IMAGE' | 'WEBP' | 'VIDEO' | 'AUDIO' | 'UNKNOWN';
  ext: string;
} {
  const lowerMime = mimeHint.toLowerCase();
  const lowerName = nameHint.toLowerCase();

  // Magic headers take priority over caller hint
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { kind: 'WEBP', ext: '.webp' };
  }
  if (buf.length >= 8 && buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return { kind: 'IMAGE', ext: '.png' };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { kind: 'IMAGE', ext: '.jpg' };
  }
  if (buf.length >= 6 && buf.subarray(0, 6).toString('ascii').startsWith('GIF8')) {
    return { kind: 'VIDEO', ext: '.gif' };
  }
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toUpperCase();
    if (lowerMime.startsWith('audio/') || lowerName.endsWith('.m4a') || brand.startsWith('M4A') || brand.startsWith('M4B')) {
      return { kind: 'AUDIO', ext: '.m4a' };
    }
    return { kind: 'VIDEO', ext: '.mp4' };
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC') {
    return { kind: 'AUDIO', ext: '.flac' };
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { kind: 'AUDIO', ext: '.ogg' };
  }
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xf6) === 0xf0) {
    return { kind: 'AUDIO', ext: '.aac' };
  }
  if (
    buf.length >= 3 &&
    (buf.subarray(0, 3).toString('ascii') === 'ID3' ||
      (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))
  ) {
    return { kind: 'AUDIO', ext: '.mp3' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { kind: 'AUDIO', ext: '.wav' };
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('hex') === '1a45dfa3') {
    if (lowerMime.startsWith('audio/')) return { kind: 'AUDIO', ext: '.webm' };
    return { kind: 'VIDEO', ext: '.webm' };
  }

  if (lowerMime.includes('webp') || lowerName.endsWith('.webp')) {
    return { kind: 'WEBP', ext: '.webp' };
  }
  if (lowerMime.startsWith('image/') || /\.(png|jpe?g|bmp)$/.test(lowerName)) {
    return { kind: 'IMAGE', ext: lowerName.endsWith('.png') ? '.png' : '.jpg' };
  }
  if (lowerMime.startsWith('video/') || /\.(mp4|mov|mkv|webm|gif|avi)$/.test(lowerName)) {
    return { kind: 'VIDEO', ext: '.mp4' };
  }
  if (lowerMime.startsWith('audio/') || /\.(mp3|ogg|opus|wav|m4a|aac|flac)$/.test(lowerName)) {
    const cleanExt = /\.(mp3|ogg|opus|wav|m4a|aac|flac)$/i.exec(lowerName)?.[0]?.toLowerCase() || '.bin';
    return { kind: 'AUDIO', ext: cleanExt === '.opus' ? '.ogg' : cleanExt };
  }

  return { kind: 'UNKNOWN', ext: '.bin' };
}

export async function probeMediaFile(filePath: string): Promise<MediaProbeResult> {
  if (!checkBinaryAvailable('ffprobe')) {
    throw new Error('Binary ffprobe tidak tersedia pada sistem host.');
  }

  const { stdout } = await runMediaCommand(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { timeoutMs: 15_000, maxBuffer: 4 * 1024 * 1024 }
  );

  const parsed = JSON.parse(stdout || '{}') as {
    format?: { format_name?: string; duration?: string; size?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
      sample_rate?: string;
      channels?: number;
    }>;
  };

  const streams: MediaProbeStream[] = (parsed.streams ?? []).map((s) => ({
    codecType: String(s.codec_type || 'unknown'),
    codecName: String(s.codec_name || 'unknown'),
    width: typeof s.width === 'number' ? s.width : undefined,
    height: typeof s.height === 'number' ? s.height : undefined,
    durationSec: s.duration ? Number(s.duration) : undefined,
    sampleRate: s.sample_rate ? Number(s.sample_rate) : undefined,
    channels: typeof s.channels === 'number' ? s.channels : undefined,
  }));

  const videoStream = streams.find((s) => s.codecType === 'video');
  const audioStream = streams.find((s) => s.codecType === 'audio');
  const fmtDur = Number(parsed.format?.duration);
  const streamDur = videoStream?.durationSec ?? audioStream?.durationSec ?? 0;
  const durationSec = Number.isFinite(fmtDur) && fmtDur > 0 ? fmtDur : Number.isFinite(streamDur) ? streamDur : 0;
  const sizeBytes = Number(parsed.format?.size) || (fs.existsSync(filePath) ? fs.statSync(filePath).size : 0);

  return {
    formatName: String(parsed.format?.format_name || 'unknown'),
    durationSec,
    sizeBytes,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
    width: videoStream?.width ?? null,
    height: videoStream?.height ?? null,
    videoCodec: videoStream?.codecName ?? null,
    audioCodec: audioStream?.codecName ?? null,
    streams,
  };
}

export async function downloadSafeAudioFromUrl(
  rawUrl: string,
  maxBytes = MEDIA_MAX_INPUT_BYTES
): Promise<{ buffer: Buffer; mimeType: string; finalUrl: string }> {
  let currentUrl = await validateSafeExternalUrl(rawUrl, 'URL Audio');

  for (let hops = 0; hops < 4; hops += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const timeoutErr = new Error(`Audio download timed out after ${MEDIA_FETCH_TIMEOUT_MS}ms`);
      timeoutErr.name = 'TimeoutError';
      controller.abort(timeoutErr);
    }, MEDIA_FETCH_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'CUYARA-MediaEngine/2.0',
          Accept: 'audio/*,video/*,application/ogg;q=0.9,*/*;q=0.5',
        },
      });
    } catch (err) {
      clearTimeout(timer);
      throw new Error(
        `Gagal mengunduh audio dari URL: ${err instanceof Error ? err.message : 'Network error'}`
      );
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const loc = response.headers.get('location');
      if (!loc) {
        throw new Error(`Redirect URL audio tanpa header location (${response.status}).`);
      }
      const nextRaw = new URL(loc, currentUrl).toString();
      currentUrl = await validateSafeExternalUrl(nextRaw, 'Redirect URL Audio');
      continue;
    }

    if (!response.ok) {
      clearTimeout(timer);
      throw new Error(`URL Audio mengembalikan status HTTP ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType.startsWith('text/html') ||
      contentType.startsWith('application/json') ||
      contentType.startsWith('text/plain')
    ) {
      clearTimeout(timer);
      throw new Error(
        `URL Audio mengembalikan tipe konten bukan media (${contentType.split(';')[0]}). Pastikan URL mengarah langsung ke file audio/video.`
      );
    }

    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      clearTimeout(timer);
      throw new Error(
        `Ukuran file dari URL Audio melebihi batas maksimal ${Math.round(maxBytes / (1024 * 1024))} MB.`
      );
    }

    try {
      const reader = response.body?.getReader();
      if (!reader) {
        const arrBuf = await response.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length > maxBytes) {
          throw new Error(`Ukuran audio URL melebihi batas ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        }
        if (buf.length === 0) throw new Error('File audio dari URL kosong.');
        return { buffer: buf, mimeType: contentType || 'audio/mpeg', finalUrl: currentUrl.toString() };
      }

      const chunks: Buffer[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel().catch(() => undefined);
            throw new Error(
              `Unduhan URL Audio dibatalkan karena melebihi batas ${Math.round(maxBytes / (1024 * 1024))} MB.`
            );
          }
          chunks.push(Buffer.from(value));
        }
      }
      const buffer = Buffer.concat(chunks);
      if (buffer.length === 0) {
        throw new Error('File audio dari URL kosong (0 byte).');
      }
      return {
        buffer,
        mimeType: contentType.split(';')[0] || 'audio/mpeg',
        finalUrl: currentUrl.toString(),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Terlalu banyak redirect saat mengunduh URL Audio.');
}

const ALLOWED_TIKTOK_PAGE_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vt.tiktok.com',
  'vm.tiktok.com',
]);

export function isTikTokUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_TIKTOK_PAGE_HOSTS.has(host) || host.endsWith('.tiktok.com');
  } catch {
    return false;
  }
}

function unescapeTikTokUrl(raw: string): string {
  return raw
    .replace(/\\u002F/gi, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003D/gi, '=')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .trim();
}

function mergeSetCookies(existingCookieHeader: string, setCookieRaw: string | null): string {
  if (!setCookieRaw) return existingCookieHeader;
  const cookieMap = new Map<string, string>();
  for (const part of existingCookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      cookieMap.set(trimmed.slice(0, eqIdx).trim(), trimmed.slice(eqIdx + 1).trim());
    }
  }
  const cookieItems = setCookieRaw.split(/,(?=\s*[^;=,\s]+=[^;]+)/);
  for (const item of cookieItems) {
    const pair = item.split(';')[0]?.trim();
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    if (eqIdx > 0) {
      cookieMap.set(pair.slice(0, eqIdx).trim(), pair.slice(eqIdx + 1).trim());
    }
  }
  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function collectTikTokUrlsFromVideoObject(
  videoObj: Record<string, unknown>,
  pushCandidate: (url: string | undefined | null) => void
): void {
  const pushField = (val: unknown) => {
    if (typeof val === 'string') {
      pushCandidate(val);
    } else if (val && typeof val === 'object') {
      const rec = val as Record<string, unknown>;
      if (typeof rec.url === 'string') pushCandidate(rec.url);
      const list = rec.urlList ?? rec.UrlList ?? rec.url_list;
      if (Array.isArray(list)) {
        for (const entry of list) {
          if (typeof entry === 'string') pushCandidate(entry);
        }
      }
    }
  };

  pushField(videoObj.playAddr);
  pushField(videoObj.downloadAddr);
  pushField(videoObj.PlayAddrStruct);
  if (Array.isArray(videoObj.bitrateInfo)) {
    for (const br of videoObj.bitrateInfo) {
      if (br && typeof br === 'object') {
        const brRec = br as Record<string, unknown>;
        pushField(brRec.PlayAddr);
        pushField(brRec.playAddr);
      }
    }
  }
}

function inspectScopedTikTokJson(
  root: unknown,
  pushCandidate: (url: string | undefined | null) => void
): {
  title?: string;
  scopedPrivate: boolean;
  scopedStatusCode: number | null;
  isPhotoSlideshow: boolean;
} {
  let title: string | undefined;
  let scopedPrivate = false;
  let scopedStatusCode: number | null = null;
  let isPhotoSlideshow = false;

  if (!root || typeof root !== 'object') {
    return { title, scopedPrivate, scopedStatusCode, isPhotoSlideshow };
  }

  const rootRec = root as Record<string, unknown>;
  const inspectedItems: Array<Record<string, unknown>> = [];

  // 1. __UNIVERSAL_DATA_FOR_REHYDRATION__ format
  const defaultScope = rootRec.__DEFAULT_SCOPE__;
  if (defaultScope && typeof defaultScope === 'object') {
    const scopeRec = defaultScope as Record<string, unknown>;
    const videoDetail = scopeRec['webapp.video-detail'];
    if (videoDetail && typeof videoDetail === 'object') {
      const vd = videoDetail as Record<string, unknown>;
      if (typeof vd.statusCode === 'number') {
        scopedStatusCode = vd.statusCode;
      }
      const itemInfo = vd.itemInfo as { itemStruct?: unknown } | undefined;
      if (itemInfo?.itemStruct && typeof itemInfo.itemStruct === 'object') {
        inspectedItems.push(itemInfo.itemStruct as Record<string, unknown>);
      }
    }
  }

  // 2. SIGI_STATE ItemModule format
  if (rootRec.ItemModule && typeof rootRec.ItemModule === 'object') {
    for (const item of Object.values(rootRec.ItemModule as Record<string, unknown>)) {
      if (item && typeof item === 'object') {
        inspectedItems.push(item as Record<string, unknown>);
      }
    }
  }

  // 3. __NEXT_DATA__ format
  const props = rootRec.props as { pageProps?: { itemInfo?: { itemStruct?: unknown } } } | undefined;
  if (props?.pageProps?.itemInfo?.itemStruct && typeof props.pageProps.itemInfo.itemStruct === 'object') {
    inspectedItems.push(props.pageProps.itemInfo.itemStruct as Record<string, unknown>);
  }

  // 4. Generic fallback traversal for itemStruct / video object
  if (inspectedItems.length === 0) {
    const queue: unknown[] = [rootRec];
    const visited = new Set<unknown>();
    while (queue.length > 0 && inspectedItems.length < 4) {
      const node = queue.shift();
      if (!node || typeof node !== 'object' || visited.has(node)) continue;
      visited.add(node);
      const rec = node as Record<string, unknown>;
      if (rec.itemStruct && typeof rec.itemStruct === 'object') {
        inspectedItems.push(rec.itemStruct as Record<string, unknown>);
        continue;
      }
      if (rec.video && typeof rec.video === 'object') {
        inspectedItems.push(rec);
        continue;
      }
      for (const child of Object.values(rec)) {
        if (child && typeof child === 'object') queue.push(child);
      }
    }
  }

  for (const item of inspectedItems) {
    if (typeof item.desc === 'string' && item.desc.trim() && !title) {
      title = item.desc.trim().slice(0, 80);
    }
    if (item.imagePost && typeof item.imagePost === 'object') {
      isPhotoSlideshow = true;
    }
    if (item.privateItem === true) {
      scopedPrivate = true;
    }
    const author = item.author as { privateAccount?: boolean; secret?: number | boolean } | undefined;
    if (author && (author.privateAccount === true || author.secret === true || Number(author.secret) === 1)) {
      scopedPrivate = true;
    }
    if (item.video && typeof item.video === 'object') {
      collectTikTokUrlsFromVideoObject(item.video as Record<string, unknown>, pushCandidate);
    }
  }

  return { title, scopedPrivate, scopedStatusCode, isPhotoSlideshow };
}

export function extractTikTokVideoCandidatesFromHtml(html: string): {
  videoUrls: string[];
  title?: string;
  unavailableReason?: string;
  isPrivate: boolean;
  isCaptchaBlocked: boolean;
  isPhotoSlideshow: boolean;
} {
  const urls: string[] = [];
  const pushCandidate = (candidate: string | undefined | null) => {
    if (!candidate) return;
    const cleaned = unescapeTikTokUrl(candidate);
    if (/^https?:\/\//i.test(cleaned) && !urls.includes(cleaned)) {
      urls.push(cleaned);
    }
  };

  let scopedTitle: string | undefined;
  let scopedPrivate = false;
  let scopedStatusCode: number | null = null;
  let isPhotoSlideshow = false;

  // Step 1: Parse TikTok SSR hydration JSON scripts in scoped manner so i18n/unrelated flags never trigger false positives.
  const scriptJsonRegex =
    /<script[^>]+id=["'](?:__UNIVERSAL_DATA_FOR_REHYDRATION__|SIGI_STATE|__NEXT_DATA__)["'][^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptJsonRegex.exec(html)) !== null) {
    const rawJson = (scriptMatch[1] || '').trim();
    if (!rawJson) continue;
    try {
      const parsedJson = JSON.parse(rawJson);
      const inspected = inspectScopedTikTokJson(parsedJson, pushCandidate);
      if (inspected.title && !scopedTitle) scopedTitle = inspected.title;
      if (inspected.scopedPrivate) scopedPrivate = true;
      if (inspected.scopedStatusCode !== null && scopedStatusCode === null) {
        scopedStatusCode = inspected.scopedStatusCode;
      }
      if (inspected.isPhotoSlideshow) isPhotoSlideshow = true;
    } catch {
      // Ignore malformed JSON script tags and continue to regex fallback.
    }
  }

  // If scoped hydration JSON clearly identifies a photo/slideshow post with no video stream, stop before regex fallback
  if (isPhotoSlideshow && urls.length === 0) {
    return {
      videoUrls: [],
      title: scopedTitle,
      isPrivate: false,
      isCaptchaBlocked: false,
      isPhotoSlideshow: true,
      unavailableReason:
        'Link TikTok ini berupa postingan foto/slideshow, bukan video. Unduh videonya atau kirim file video langsung dengan #sa.',
    };
  }

  // Step 2: Regex / OpenGraph fallback on HTML for direct video stream fields (never match generic image urlList).
  const isObviousImageUrl = (u: string): boolean =>
    /\.(?:jpe?g|png|webp|avif|bmp|svg)(?:$|[?#])/i.test(u);

  const jsonFieldPatterns = [
    /"playAddr"\s*:\s*"((?:https?:|https?:\\u002F\\u002F)[^"]+)"/gi,
    /"downloadAddr"\s*:\s*"((?:https?:|https?:\\u002F\\u002F)[^"]+)"/gi,
    /<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["'](https?:\/\/[^"']+)["']/gi,
  ];

  for (const rx of jsonFieldPatterns) {
    let m: RegExpExecArray | null;
    while ((m = rx.exec(html)) !== null) {
      const candidate = unescapeTikTokUrl(m[1] || '');
      if (candidate && !isObviousImageUrl(candidate)) {
        pushCandidate(candidate);
      }
    }
  }

  let title = scopedTitle;
  if (!title) {
    const titleMatch =
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
      /<title>([^<]+)<\/title>/i.exec(html);
    if (titleMatch?.[1]) {
      title = titleMatch[1].replace(/\s*\|\s*TikTok$/i, '').trim().slice(0, 80);
    }
  }

  // If valid stream URLs exist on the page, DO NOT misclassify as private!
  if (urls.length > 0) {
    return {
      videoUrls: urls,
      title,
      isPrivate: false,
      isCaptchaBlocked: false,
      isPhotoSlideshow: false,
    };
  }

  if (isPhotoSlideshow) {
    return {
      videoUrls: [],
      title,
      isPrivate: false,
      isCaptchaBlocked: false,
      isPhotoSlideshow: true,
      unavailableReason:
        'Link TikTok ini berupa postingan foto/slideshow, bukan video. Unduh videonya atau kirim file video langsung dengan #sa.',
    };
  }

  const visibleLower = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .toLowerCase();
  const fullLower = html.toLowerCase();

  if (
    fullLower.includes('captcha_verify') ||
    fullLower.includes('verify to continue') ||
    fullLower.includes('secsdk-captcha') ||
    visibleLower.includes('verify to continue')
  ) {
    return {
      videoUrls: [],
      title,
      isPrivate: false,
      isCaptchaBlocked: true,
      isPhotoSlideshow: false,
      unavailableReason:
        'TikTok menampilkan verifikasi anti-bot/CAPTCHA untuk server ini. Unduh video secara manual lalu reply videonya dengan #sa.',
    };
  }

  if (
    scopedStatusCode === 10204 ||
    scopedStatusCode === 10216 ||
    visibleLower.includes('not available in your country') ||
    visibleLower.includes('not available in your region') ||
    visibleLower.includes('blocked in your region') ||
    visibleLower.includes('video currently unavailable') ||
    visibleLower.includes("couldn't find this video") ||
    visibleLower.includes('page not available') ||
    fullLower.includes('"statuscode":10204') ||
    fullLower.includes('"statuscode":10216')
  ) {
    return {
      videoUrls: [],
      title,
      isPrivate: false,
      isCaptchaBlocked: false,
      isPhotoSlideshow: false,
      unavailableReason: 'Video TikTok tidak ditemukan, dihapus, atau dibatasi wilayah.',
    };
  }

  if (
    scopedPrivate ||
    scopedStatusCode === 10222 ||
    visibleLower.includes('this account is private') ||
    visibleLower.includes('video is private') ||
    visibleLower.includes('akun ini privat')
  ) {
    return {
      videoUrls: [],
      title,
      isPrivate: true,
      isCaptchaBlocked: false,
      isPhotoSlideshow: false,
      unavailableReason: 'Video TikTok bersifat privat dan tidak dapat diakses publik.',
    };
  }

  if (
    fullLower.includes('"needlogin":true') ||
    fullLower.includes('"requires_login":true') ||
    visibleLower.includes('login to see this post')
  ) {
    return {
      videoUrls: [],
      title,
      isPrivate: false,
      isCaptchaBlocked: false,
      isPhotoSlideshow: false,
      unavailableReason:
        'Video TikTok membutuhkan login untuk diakses. Unduh videonya lalu reply dengan #sa.',
    };
  }

  return {
    videoUrls: urls,
    title,
    isPrivate: false,
    isCaptchaBlocked: false,
    isPhotoSlideshow: false,
  };
}

export interface TikTokDownloadResult {
  buffer: Buffer;
  finalUrl: string;
  title?: string;
  hasAudio: boolean;
  durationSec: number;
}

export async function downloadPublicTikTokVideo(
  rawUrl: string,
  options?: {
    maxBytes?: number;
    validateUrlFn?: (url: string, label?: string) => Promise<URL>;
    fetchImpl?: typeof fetch;
  }
): Promise<TikTokDownloadResult> {
  const cleanRaw = String(rawUrl || '').trim();
  if (!isTikTokUrl(cleanRaw)) {
    throw new Error('Link harus berasal dari domain publik TikTok (tiktok.com / vt.tiktok.com / vm.tiktok.com).');
  }

  const maxBytes = options?.maxBytes ?? MEDIA_MAX_INPUT_BYTES;
  const validateFn = options?.validateUrlFn ?? validateSafeExternalUrl;
  const fetchFn = options?.fetchImpl ?? fetch;

  let currentUrl = await validateFn(cleanRaw, 'URL TikTok');
  let html = '';
  let cookieHeader = '';

  for (let hops = 0; hops < 7; hops += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const timeoutErr = new Error(`TikTok page fetch timed out after ${MEDIA_FETCH_TIMEOUT_MS}ms`);
      timeoutErr.name = 'TimeoutError';
      controller.abort(timeoutErr);
    }, MEDIA_FETCH_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetchFn(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,video/mp4,*/*;q=0.8',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
          'Cache-Control': 'no-cache',
          Referer: 'https://www.tiktok.com/',
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      });
    } catch (err) {
      clearTimeout(timer);
      throw new Error(
        `Gagal mengakses link TikTok: ${err instanceof Error ? err.message : 'Network error'}`
      );
    }

    cookieHeader = mergeSetCookies(cookieHeader, response.headers.get('set-cookie'));

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const loc = response.headers.get('location');
      if (!loc) {
        throw new Error(`Redirect link TikTok tanpa header location (${response.status}).`);
      }
      const nextRaw = new URL(loc, currentUrl).toString();
      currentUrl = await validateFn(nextRaw, 'Redirect URL TikTok');
      continue;
    }

    if (response.status === 404) {
      clearTimeout(timer);
      throw new Error('Link TikTok mengembalikan HTTP 404 (video dihapus atau link tidak valid).');
    }
    if (response.status === 403 || response.status === 429) {
      clearTimeout(timer);
      throw new Error(
        `TikTok menolak akses otomatis (HTTP ${response.status} / rate-limit). Kirim/reply file video langsung dengan #sa.`
      );
    }
    if (!response.ok) {
      clearTimeout(timer);
      throw new Error(`Link TikTok mengembalikan status HTTP ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    // If direct video stream returned
    if (contentType.startsWith('video/') || contentType === 'application/octet-stream') {
      try {
        const arrBuf = await response.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length === 0) throw new Error('Stream video TikTok kosong.');
        if (buf.length > maxBytes) {
          throw new Error(`Video TikTok melebihi batas maksimal ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        }
        return await withTempWorkspace(
          { feature: 'tiktok-stream-probe', prefix: 'cuyara-tt-' },
          async (ws) => {
            const probePath = path.join(ws.path, 'tt.mp4');
            fs.writeFileSync(probePath, buf);
            const probe = await probeMediaFile(probePath);
            if (!probe.hasVideo) {
              throw new Error('Stream TikTok tidak mengandung video yang valid.');
            }
            return {
              buffer: buf,
              finalUrl: currentUrl.toString(),
              hasAudio: probe.hasAudio,
              durationSec: probe.durationSec,
            };
          }
        );
      } finally {
        clearTimeout(timer);
      }
    }

    try {
      html = await response.text();
    } finally {
      clearTimeout(timer);
    }
    break;
  }

  if (!html) {
    throw new Error('Tidak menerima konten halaman publik TikTok.');
  }

  if (currentUrl.pathname.toLowerCase().includes('/photo/')) {
    throw new Error(
      'Link TikTok ini berupa postingan foto/slideshow, bukan video. Unduh videonya lalu reply dengan #sa.'
    );
  }

  const parsed = extractTikTokVideoCandidatesFromHtml(html);

  // Non-blocking oEmbed fallback for public metadata title
  let resolvedTitle = parsed.title;
  if (!resolvedTitle) {
    try {
      const oembedEndpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(currentUrl.toString())}`;
      await validateFn(oembedEndpoint, 'TikTok oEmbed');
      const ctrl = new AbortController();
      const t = setTimeout(() => {
        const timeoutErr = new Error('TikTok oEmbed lookup timed out after 5000ms');
        timeoutErr.name = 'TimeoutError';
        ctrl.abort(timeoutErr);
      }, 5000);
      try {
        const oeRes = await fetchFn(oembedEndpoint, {
          method: 'GET',
          signal: ctrl.signal,
          headers: { Accept: 'application/json' },
        });
        if (oeRes.ok) {
          const oeJson = (await oeRes.json()) as { title?: string };
          if (typeof oeJson?.title === 'string' && oeJson.title.trim()) {
            resolvedTitle = oeJson.title.trim().slice(0, 80);
          }
        }
      } finally {
        clearTimeout(t);
      }
    } catch {
      // Optional metadata enhancement only.
    }
  }

  if (parsed.unavailableReason && parsed.videoUrls.length === 0) {
    throw new Error(parsed.unavailableReason);
  }
  if (parsed.videoUrls.length === 0) {
    throw new Error(
      'Link TikTok tidak menyertakan stream video publik yang dapat diekstrak otomatis (mungkin dibatasi login/anti-bot). Unduh videonya lalu reply dengan #sa.'
    );
  }

  let lastErr = 'Gagal mengunduh stream video TikTok.';
  for (const mediaCandidate of parsed.videoUrls.slice(0, 4)) {
    try {
      let mediaUrl = await validateFn(mediaCandidate, 'Stream URL TikTok');
      const controller = new AbortController();
      const timer = setTimeout(() => {
        const timeoutErr = new Error(`TikTok media stream download timed out after ${MEDIA_FETCH_TIMEOUT_MS}ms`);
        timeoutErr.name = 'TimeoutError';
        controller.abort(timeoutErr);
      }, MEDIA_FETCH_TIMEOUT_MS);
      try {
        let resp: Response | null = null;
        for (let rHop = 0; rHop < 4; rHop += 1) {
          resp = await fetchFn(mediaUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://www.tiktok.com/',
              ...(cookieHeader ? { Cookie: cookieHeader } : {}),
            },
          });
          cookieHeader = mergeSetCookies(cookieHeader, resp.headers.get('set-cookie'));
          if (resp.status >= 300 && resp.status < 400 && resp.headers.get('location')) {
            const redir = new URL(resp.headers.get('location')!, mediaUrl).toString();
            mediaUrl = await validateFn(redir, 'Redirect Stream URL TikTok');
            continue;
          }
          break;
        }
        if (!resp || !resp.ok) {
          throw new Error(`HTTP ${resp ? resp.status : 'unknown'}`);
        }
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (ct.startsWith('text/html') || ct.startsWith('application/json')) {
          throw new Error(`Tipe respons bukan video (${ct.split(';')[0]})`);
        }
        const lenHeader = Number(resp.headers.get('content-length') || 0);
        if (Number.isFinite(lenHeader) && lenHeader > maxBytes) {
          throw new Error(`Ukuran video melebihi batas ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        }
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length === 0) throw new Error('Stream video kosong');
        if (buf.length > maxBytes) {
          throw new Error(`Ukuran video melebihi batas ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        }

        return await withTempWorkspace(
          { feature: 'tiktok-candidate-probe', prefix: 'cuyara-tt-' },
          async (ws) => {
            const probePath = path.join(ws.path, 'tt_candidate.mp4');
            fs.writeFileSync(probePath, buf);
            const probe = await probeMediaFile(probePath);
            if (!probe.hasVideo) {
              throw new Error('File yang diunduh bukan video valid.');
            }
            if (probe.durationSec > MEDIA_MAX_DURATION_SECONDS * 3) {
              throw new Error(
                `Durasi video (${Math.round(probe.durationSec)}s) terlalu panjang untuk diproses.`
              );
            }
            return {
              buffer: buf,
              finalUrl: mediaUrl.toString(),
              title: resolvedTitle,
              hasAudio: probe.hasAudio,
              durationSec: probe.durationSec,
            };
          }
        );
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Download stream failed';
    }
  }

  throw new Error(`Gagal memproses stream video TikTok: ${lastErr}`);
}

function resolveTargetBox(
  aspectRatio: StickerAudioAspectRatio,
  quality: StickerAudioQuality
): {
  maxSide: number;
  width?: number;
  height?: number;
  crf: string;
  videoBitrate: string;
  audioBitrate: string;
} {
  const maxSide = quality === 'HIGH' ? 1080 : quality === 'COMPACT' ? 512 : 720;
  const crf = quality === 'HIGH' ? '19' : quality === 'COMPACT' ? '28' : '23';
  const videoBitrate = quality === 'HIGH' ? '2200k' : quality === 'COMPACT' ? '700k' : '1200k';
  const audioBitrate = quality === 'HIGH' ? '192k' : quality === 'COMPACT' ? '96k' : '128k';

  if (aspectRatio === '1:1') {
    const side = quality === 'HIGH' ? 1080 : quality === 'COMPACT' ? 512 : 720;
    return { maxSide, width: side, height: side, crf, videoBitrate, audioBitrate };
  }
  if (aspectRatio === '9:16') {
    if (quality === 'HIGH') return { maxSide, width: 720, height: 1280, crf, videoBitrate, audioBitrate };
    if (quality === 'COMPACT') return { maxSide, width: 432, height: 768, crf, videoBitrate, audioBitrate };
    return { maxSide, width: 576, height: 1024, crf, videoBitrate, audioBitrate };
  }
  if (aspectRatio === '16:9') {
    if (quality === 'HIGH') return { maxSide, width: 1280, height: 720, crf, videoBitrate, audioBitrate };
    if (quality === 'COMPACT') return { maxSide, width: 640, height: 360, crf, videoBitrate, audioBitrate };
    return { maxSide, width: 960, height: 540, crf, videoBitrate, audioBitrate };
  }
  return { maxSide, crf, videoBitrate, audioBitrate };
}

function buildVideoFilter(aspectRatio: StickerAudioAspectRatio, quality: StickerAudioQuality): string {
  const box = resolveTargetBox(aspectRatio, quality);
  if (box.width && box.height) {
    return `scale=${box.width}:${box.height}:force_original_aspect_ratio=decrease,pad=${box.width}:${box.height}:(ow-iw)/2:(oh-ih)/2:color=#09090B,setsar=1,format=yuv420p`;
  }
  return `scale='min(${box.maxSide},iw)':'min(${box.maxSide},ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,format=yuv420p`;
}

function escapeImageMagickLiteral(raw: string): string {
  return raw.replace(/%/g, '%%').replace(/^@/, '\\@');
}

function pngCrc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(pngCrc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function createAudioCardFallbackPngBuffer(size = 512, transparent = false): Buffer {
  const width = Math.max(64, Math.min(1024, Math.floor(size)));
  const height = width;
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  const pad = Math.round(width * 0.08);
  const border = Math.max(3, Math.round(width * 0.015));
  const barHeights = [0.16, 0.28, 0.22, 0.38, 0.25, 0.34, 0.18, 0.26, 0.14];
  const barWidth = Math.max(6, Math.round(width * 0.032));
  const barGap = Math.max(4, Math.round(width * 0.018));
  const barsStartX = Math.round(width * 0.38);
  const centerY = Math.round(height * 0.5);
  const playCenterX = Math.round(width * 0.24);
  const playRadius = Math.round(width * 0.09);

  for (let y = 0; y < height; y += 1) {
    const rowOff = y * stride;
    raw[rowOff] = 0;
    for (let x = 0; x < width; x += 1) {
      let r = 9;
      let g = 9;
      let b = 11;
      let a = transparent ? 0 : 255;

      const inOuter = x >= pad && x < width - pad && y >= pad + Math.round(height * 0.08) && y < height - pad - Math.round(height * 0.08);
      const inInner =
        x >= pad + border &&
        x < width - pad - border &&
        y >= pad + Math.round(height * 0.08) + border &&
        y < height - pad - Math.round(height * 0.08) - border;

      if (inOuter) {
        r = 233;
        g = 46;
        b = 154;
        a = 255;
      }
      if (inInner) {
        r = 20;
        g = 18;
        b = 23;
        a = 255;

        const dx = x - playCenterX;
        const dy = y - centerY;
        if (dx * dx + dy * dy <= playRadius * playRadius) {
          r = 233;
          g = 46;
          b = 154;
        }

        for (let bi = 0; bi < barHeights.length; bi += 1) {
          const bx0 = barsStartX + bi * (barWidth + barGap);
          const halfH = Math.round((height * barHeights[bi]) / 2);
          if (x >= bx0 && x < bx0 + barWidth && y >= centerY - halfH && y <= centerY + halfH) {
            r = 53;
            g = 201;
            b = 138;
            break;
          }
        }
      }

      const px = rowOff + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function renderAudioVisualBackdropPng(
  outPngPath: string,
  rawTitle = 'CUYARA STICKER AUDIO',
  durationSec?: number
): Promise<void> {
  const title =
    rawTitle
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48) || 'CUYARA STICKER AUDIO';
  const durLabel =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? `${Math.floor(durationSec / 60)}:${String(Math.round(durationSec % 60)).padStart(2, '0')}`
      : 'MP4 AUDIO';

  const renderedByHost = await renderAudioCardPngViaHost({
    title,
    badgeLabel: `CUYARA VIDEO AUDIO · ${durLabel}`,
    outPngPath,
    canvasSize: 720,
    transparent: false,
  }).catch(() => false);
  if (renderedByHost) {
    return;
  }

  if (checkBinaryAvailable('convert')) {
    const safeTitle = escapeImageMagickLiteral(title);
    await runMediaCommand(
      'convert',
      [
        '-size',
        '720x720',
        'xc:#09090B',
        '-fill',
        '#141217',
        '-stroke',
        '#E92E9A',
        '-strokewidth',
        '6',
        '-draw',
        'roundrectangle 48,144 672,576 42,42',
        '-stroke',
        'none',
        '-fill',
        '#E92E9A',
        '-draw',
        'circle 160,360 160,296',
        '-fill',
        '#F6F2F6',
        '-draw',
        'polygon 144,328 144,392 196,360',
        '-fill',
        '#E92E9A',
        '-draw',
        'roundrectangle 256,330 276,390 8,8',
        '-draw',
        'roundrectangle 296,294 316,426 8,8',
        '-draw',
        'roundrectangle 336,314 356,406 8,8',
        '-draw',
        'roundrectangle 376,274 396,446 8,8',
        '-draw',
        'roundrectangle 416,308 436,412 8,8',
        '-draw',
        'roundrectangle 456,288 476,432 8,8',
        '-draw',
        'roundrectangle 496,326 516,394 8,8',
        '-draw',
        'roundrectangle 536,304 556,416 8,8',
        '-draw',
        'roundrectangle 576,338 596,382 8,8',
        '-fill',
        '#F6F2F6',
        '-font',
        'DejaVu-Sans-Bold',
        '-pointsize',
        '28',
        '-gravity',
        'north',
        '-annotate',
        '+0+188',
        safeTitle,
        '-fill',
        '#35C98A',
        '-font',
        'DejaVu-Sans-Mono-Bold',
        '-pointsize',
        '24',
        '-gravity',
        'south',
        '-annotate',
        '+0+184',
        `CUYARA VIDEO AUDIO · ${durLabel}`,
        outPngPath,
      ],
      { timeoutMs: 15_000 }
    );
    return;
  }

  try {
    await runMediaCommand(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=#141217:s=720x720:d=1', '-frames:v', '1', outPngPath],
      { timeoutMs: 10_000 }
    );
    if (fs.existsSync(outPngPath) && fs.statSync(outPngPath).size > 0) {
      return;
    }
  } catch {
    // Pure-Node PNG card fallback when FFmpeg lavfi and ImageMagick are unavailable
  }

  fs.writeFileSync(outPngPath, createAudioCardFallbackPngBuffer(720, false));
}

export class MediaEngine {
  private readonly outputDir: string;
  private readonly indexPath: string;
  private readonly botId?: string;
  private records: StickerAudioRecord[] = [];

  constructor(storageRootDir: string, options?: { botId?: string }) {
    const root = path.resolve(storageRootDir);
    fs.mkdirSync(root, { recursive: true });
    registerTempFallbackRoot(root);
    this.botId = options?.botId;
    this.outputDir = resolveSafeSubpath(root, 'sticker_audio');
    this.indexPath = resolveSafeSubpath(root, 'sticker_audio_index.json');
    fs.mkdirSync(this.outputDir, { recursive: true });
    this.loadIndex();
  }

  private loadIndex(): void {
    if (!fs.existsSync(this.indexPath)) {
      this.saveIndex();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.indexPath, 'utf8')) as StickerAudioRecord[];
      if (Array.isArray(parsed)) {
        this.records = parsed.slice(0, 60);
      }
    } catch {
      this.records = [];
    }
  }

  private saveIndex(): void {
    fs.mkdirSync(path.dirname(this.indexPath), { recursive: true });
    const tmp = `${this.indexPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.records.slice(0, 60), null, 2), 'utf8');
    fs.renameSync(tmp, this.indexPath);
  }

  listStickerAudioRecords(): StickerAudioRecord[] {
    return this.records.map((r) => ({ ...r }));
  }

  getStickerAudioFile(id: string): { absPath: string; record: StickerAudioRecord } | null {
    const cleanId = String(id || '').trim();
    const record = this.records.find((r) => r.id === cleanId);
    if (!record) return null;
    try {
      const absPath = resolveSafeSubpath(this.outputDir, record.fileName);
      if (!fs.existsSync(absPath)) return null;
      return { absPath, record };
    } catch {
      return null;
    }
  }

  async composeStickerAudioVideo(
    input: Omit<ComposeStickerAudioInput, 'storageRootDir'>
  ): Promise<ComposeStickerAudioResult> {
    const notify = input.onProgress ?? (() => undefined);
    notify('VALIDATING', 10);

    const bins = detectMediaBinaries();
    if (!bins.ffmpeg || !bins.ffprobe) {
      throw new Error(
        `Dependensi media tidak lengkap (ffmpeg=${bins.ffmpeg}, ffprobe=${bins.ffprobe}).`
      );
    }

    if (!input.visualBuffer || input.visualBuffer.length === 0) {
      throw new Error('File visual (gambar, WebP, atau video) wajib dipilih.');
    }
    if (input.visualBuffer.length > MEDIA_MAX_INPUT_BYTES) {
      throw new Error(
        `Ukuran file visual melebihi batas maksimal ${Math.round(MEDIA_MAX_INPUT_BYTES / (1024 * 1024))} MB.`
      );
    }
    if (input.audioBuffer && input.audioBuffer.length > MEDIA_MAX_INPUT_BYTES) {
      throw new Error(
        `Ukuran file audio melebihi batas maksimal ${Math.round(MEDIA_MAX_INPUT_BYTES / (1024 * 1024))} MB.`
      );
    }

    const aspectRatio: StickerAudioAspectRatio =
      input.aspectRatio === '1:1' ||
      input.aspectRatio === '9:16' ||
      input.aspectRatio === '16:9' ||
      input.aspectRatio === 'ORIGINAL'
        ? input.aspectRatio
        : '1:1';
    const quality: StickerAudioQuality =
      input.quality === 'COMPACT' || input.quality === 'HIGH' || input.quality === 'STANDARD'
        ? input.quality
        : 'STANDARD';

    const requestedMaxDuration =
      typeof input.durationSeconds === 'number' && Number.isFinite(input.durationSeconds)
        ? Math.min(MEDIA_MAX_DURATION_SECONDS, Math.max(1, Math.round(input.durationSeconds)))
        : MEDIA_MAX_DURATION_SECONDS;

    const visualDetected = detectFileSignatureKind(
      input.visualBuffer,
      input.visualMimeType,
      input.visualFileName
    );
    if (visualDetected.kind === 'AUDIO' || visualDetected.kind === 'UNKNOWN') {
      throw new Error(
        'Format file visual tidak didukung. Gunakan JPG, PNG, GIF, WebP, MP4, WebM, atau MOV.'
      );
    }

    let resolvedAudioBuffer = input.audioBuffer && input.audioBuffer.length > 0 ? input.audioBuffer : undefined;
    let resolvedAudioMime = input.audioMimeType || '';
    let resolvedAudioName = input.audioFileName || 'audio.bin';

    if (!resolvedAudioBuffer && input.audioUrl && input.audioUrl.trim()) {
      notify('DOWNLOADING_AUDIO', 25);
      const downloaded = await downloadSafeAudioFromUrl(input.audioUrl.trim(), MEDIA_MAX_INPUT_BYTES);
      resolvedAudioBuffer = downloaded.buffer;
      resolvedAudioMime = downloaded.mimeType;
      resolvedAudioName = path.basename(new URL(downloaded.finalUrl).pathname) || 'remote_audio';
    }

    const audioMode: StickerAudioMode =
      input.audioMode === 'KEEP' || input.audioMode === 'REPLACE'
        ? input.audioMode
        : resolvedAudioBuffer
        ? 'REPLACE'
        : visualDetected.kind === 'VIDEO'
        ? 'KEEP'
        : 'REPLACE';

    if (audioMode === 'REPLACE' && !resolvedAudioBuffer) {
      throw new Error(
        'Mode Ganti/Pasang Audio membutuhkan file audio (MP3/OGG/OPUS/WAV/M4A) atau URL audio legal.'
      );
    }
    if (audioMode === 'KEEP' && (visualDetected.kind === 'IMAGE' || visualDetected.kind === 'WEBP')) {
      throw new Error(
        'Input gambar/WebP tidak memiliki audio asli. Unggah file audio atau masukkan URL audio.'
      );
    }

    const visualBuf = input.visualBuffer;
    if (!visualBuf || visualBuf.length === 0) {
      throw new Error('Buffer media visual kosong.');
    }

    return await withTempWorkspace(
      { feature: 'sticker-audio-compose', prefix: 'cuyara-sa-', botId: this.botId },
      async ({ path: workDir }) => {
      notify('PROBING', 40);
      const visualRawPath = path.join(workDir, `visual_in${visualDetected.ext}`);
      fs.writeFileSync(visualRawPath, visualBuf);

      let isStillVisual = visualDetected.kind === 'IMAGE';
      let visualInputArg = visualRawPath;
      let animatedFramesPattern = false;
      let visualDurationSec = 0;
      let visualHasAudio = false;

      if (visualDetected.kind === 'WEBP') {
        if (!bins.imagemagick) {
          const decodedPng = path.join(workDir, 'webp_decoded.png');
          const convertedByHost = await convertImageViaHost({
            inputPath: visualRawPath,
            outputPath: decodedPng,
            format: 'png',
          }).catch(() => false);
          if (convertedByHost && fs.existsSync(decodedPng) && fs.statSync(decodedPng).size > 0) {
            isStillVisual = true;
            visualInputArg = decodedPng;
            visualDurationSec = 0;
          } else {
            // Decode first frame to PNG via FFmpeg so -loop 1 works reliably even on animated WebP
            let ffmpegDecoded = false;
            try {
              await runMediaCommand(
                'ffmpeg',
                ['-y', '-i', visualRawPath, '-frames:v', '1', decodedPng],
                { timeoutMs: 15_000 }
              );
              ffmpegDecoded = fs.existsSync(decodedPng) && fs.statSync(decodedPng).size > 0;
            } catch {
              ffmpegDecoded = false;
            }
            if (ffmpegDecoded) {
              isStillVisual = true;
              visualInputArg = decodedPng;
              visualDurationSec = 0;
            } else {
              const probe = await probeMediaFile(visualRawPath);
              if (!probe.hasVideo) {
                throw new Error('File WebP tidak dapat didekode oleh ffmpeg dan ImageMagick tidak tersedia.');
              }
              isStillVisual = true;
              visualDurationSec = probe.durationSec;
            }
          }
        } else {
          // Extract coalesced PNG frame(s) so static & animated WebP both decode reliably on FFmpeg 4.x
          const framePattern = path.join(workDir, 'webp_frame_%04d.png');
          await runMediaCommand('convert', ['-coalesce', visualRawPath, framePattern], {
            timeoutMs: 20_000,
          });
          const extracted = fs
            .readdirSync(workDir)
            .filter((f) => /^webp_frame_\d{4}\.png$/.test(f))
            .sort();
          if (extracted.length === 0) {
            throw new Error('Gagal mengekstrak frame dari file WebP.');
          }
          if (extracted.length === 1) {
            isStillVisual = true;
            visualInputArg = path.join(workDir, extracted[0]);
          } else {
            isStillVisual = false;
            animatedFramesPattern = true;
            visualInputArg = path.join(workDir, 'webp_frame_%04d.png');
            visualDurationSec = extracted.length / 12;
          }
        }
      } else {
        const visualProbe = await probeMediaFile(visualRawPath);
        if (!visualProbe.hasVideo) {
          throw new Error('File visual tidak memiliki stream gambar/video yang valid.');
        }
        visualDurationSec = visualProbe.durationSec;
        visualHasAudio = visualProbe.hasAudio;
        isStillVisual = visualDetected.kind === 'IMAGE';
      }

      if (audioMode === 'KEEP' && !visualHasAudio) {
        throw new Error(
          'Video visual yang dipilih tidak memiliki track audio asli. Pilih file/URL audio untuk digabungkan.'
        );
      }

      let audioPath: string | null = null;
      let audioDurationSec = 0;
      if (audioMode === 'REPLACE' && resolvedAudioBuffer) {
        const audioDetected = detectFileSignatureKind(
          resolvedAudioBuffer,
          resolvedAudioMime,
          resolvedAudioName
        );
        audioPath = path.join(workDir, `audio_in${audioDetected.ext === '.bin' ? '.media' : audioDetected.ext}`);
        fs.writeFileSync(audioPath, resolvedAudioBuffer);
        let audioProbe: MediaProbeResult;
        try {
          audioProbe = await probeMediaFile(audioPath);
        } catch {
          throw new Error('File atau URL audio gagal dibaca oleh ffprobe (format rusak/tidak valid).');
        }
        if (!audioProbe.hasAudio) {
          throw new Error('File atau URL sumber audio tidak mengandung stream audio yang dapat diputar.');
        }
        audioDurationSec = audioProbe.durationSec;
      }

      const rawTargetDuration =
        audioMode === 'REPLACE'
          ? audioDurationSec > 0
            ? audioDurationSec
            : visualDurationSec > 0
            ? visualDurationSec
            : 10
          : visualDurationSec > 0
          ? visualDurationSec
          : 10;
      const effectiveDuration = Math.min(
        requestedMaxDuration,
        Math.max(1, Number(rawTargetDuration.toFixed(2)))
      );

      const box = resolveTargetBox(aspectRatio, quality);
      const vf = buildVideoFilter(aspectRatio, quality);
      const outPath = path.join(workDir, 'sticker_audio_out.mp4');

      notify('ENCODING', 65);
      const buildFfmpegArgsForCodec = (videoCodec: SupportedMp4VideoCodec): string[] => {
        const args: string[] = ['-y'];
        if (isStillVisual) {
          args.push('-loop', '1', '-framerate', '24', '-i', visualInputArg);
        } else if (animatedFramesPattern) {
          args.push('-stream_loop', '-1', '-framerate', '12', '-i', visualInputArg);
        } else if (audioMode === 'REPLACE') {
          args.push('-stream_loop', '-1', '-i', visualInputArg);
        } else {
          args.push('-i', visualInputArg);
        }

        if (audioMode === 'REPLACE' && audioPath) {
          args.push('-i', audioPath);
          args.push('-map', '0:v:0', '-map', '1:a:0');
        } else {
          args.push('-map', '0:v:0', '-map', '0:a:0');
        }

        args.push('-t', String(effectiveDuration), '-vf', vf);

        if (videoCodec === 'libx264') {
          args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', box.crf);
        } else {
          // LGPL/Android FFmpegKit encoders (libopenh264, h264_mediacodec, mpeg4) do NOT accept -preset/-crf
          args.push('-c:v', videoCodec, '-b:v', box.videoBitrate);
        }

        args.push(
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          box.audioBitrate,
          '-ar',
          '44100',
          '-ac',
          '2',
          '-movflags',
          '+faststart',
          '-shortest',
          outPath
        );
        return args;
      };

      const selectedCodec = await selectMp4VideoCodec();
      try {
        await runMediaCommand('ffmpeg', buildFfmpegArgsForCodec(selectedCodec), {
          timeoutMs: MEDIA_EXEC_TIMEOUT_MS,
          maxBuffer: 8 * 1024 * 1024,
        });
      } catch (firstErr) {
        if (selectedCodec !== 'mpeg4') {
          try {
            await runMediaCommand('ffmpeg', buildFfmpegArgsForCodec('mpeg4'), {
              timeoutMs: MEDIA_EXEC_TIMEOUT_MS,
              maxBuffer: 8 * 1024 * 1024,
            });
          } catch (fallbackErr) {
            const msg =
              fallbackErr instanceof Error
                ? fallbackErr.message
                : firstErr instanceof Error
                ? firstErr.message
                : 'FFmpeg encoding failed';
            throw new Error(`Proses encoding MP4 gagal: ${msg}`);
          }
        } else {
          const msg = firstErr instanceof Error ? firstErr.message : 'FFmpeg encoding failed';
          throw new Error(`Proses encoding MP4 gagal: ${msg}`);
        }
      }

      if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
        throw new Error('Encoding MP4 menghasilkan file kosong.');
      }

      notify('VERIFYING', 90);
      const outProbe = await probeMediaFile(outPath);
      if (!outProbe.hasVideo || !outProbe.hasAudio) {
        throw new Error(
          `Output MP4 tidak memenuhi syarat video+audio (hasVideo=${outProbe.hasVideo}, hasAudio=${outProbe.hasAudio}).`
        );
      }

      const finalBuffer = fs.readFileSync(outPath);
      const id = `sa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const fileName = `${id}.mp4`;
      const finalAbsPath = resolveSafeSubpath(this.outputDir, fileName);
      fs.writeFileSync(finalAbsPath, finalBuffer);

      const record: StickerAudioRecord = {
        id,
        title: (input.title || 'CUYARA Sticker Audio').trim().slice(0, 80) || 'CUYARA Sticker Audio',
        fileName,
        mimeType: 'video/mp4',
        sizeBytes: finalBuffer.length,
        sizeLabel: formatBytes(finalBuffer.length),
        durationSec: Number(outProbe.durationSec.toFixed(2)),
        width: outProbe.width ?? box.width ?? 720,
        height: outProbe.height ?? box.height ?? 720,
        videoCodec: outProbe.videoCodec || 'h264',
        audioCodec: outProbe.audioCodec || 'aac',
        audioMode,
        aspectRatio,
        quality,
        createdAtMs: Date.now(),
        downloadUrl: `/api/bot/media/sticker-audio/${id}/file`,
      };

      this.records = [record, ...this.records].slice(0, 60);
      this.saveIndex();
      notify('COMPLETED', 100);

      return {
        record,
        buffer: finalBuffer,
        absPath: finalAbsPath,
      };
    }
    );
  }
}
