import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import { validateSafeExternalUrl } from './mediaEngine.ts';
import { SecretCrypto } from './secretCrypto.ts';
import type {
  EncryptedSecretPayload,
  ImageHostingProviderId,
  ImageHostingPublicSettings,
} from './types.ts';

export const DEFAULT_ZASS_CDN_UPLOAD_URL = 'https://cdn.zass.in/upload';
export const DEFAULT_HOSTING_FIELD_NAME = 'file';
export const DEFAULT_HOSTING_TIMEOUT_MS = 15_000;
export const DEFAULT_HOSTING_MAX_RETRIES = 2;
export const DEFAULT_HOSTING_MAX_BYTES = 15 * 1024 * 1024; // 15 MB
export const DEFAULT_HOSTING_DEDUP_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_HOSTING_DEDUP_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type MediaInspectionStatus =
  | 'VALID_IMAGE'
  | 'CORRUPTED_IMAGE'
  | 'UNSUPPORTED_TYPE'
  | 'EMPTY';

export interface MediaInspectionResult {
  status: MediaInspectionStatus;
  isImage: boolean;
  detectedFormat: string;
  detectedMimeType: string;
  canonicalExt: string;
  declaredFormat: string;
  declaredMimeMismatch: boolean;
  sizeBytes: number;
  sizeLabel: string;
  width?: number;
  height?: number;
  reason?: string;
}

export type ImageHostingErrorCode =
  | 'EMPTY_MEDIA'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'CORRUPTED_IMAGE'
  | 'AUTH_FAILED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'PROVIDER_REJECTED'
  | 'INVALID_CONFIG';

export class ImageHostingError extends Error {
  readonly code: ImageHostingErrorCode;
  readonly statusCode?: number;

  constructor(code: ImageHostingErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = 'ImageHostingError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ImageUploadResult {
  hostedUrl: string;
  fileId?: string;
  remoteFileName?: string;
  provider: ImageHostingProviderId;
  providerLabel: string;
  uploadUrl: string;
  deduplicated: boolean;
  uploadStatus: 'UPLOADED' | 'DEDUPLICATED';
  sha256: string;
  attempts: number;
  inspection: MediaInspectionResult;
}

export type HostingFetchFn = (
  input: string | URL,
  init?: RequestInit
) => Promise<Response>;

interface StoredHostingSettingsFile {
  provider: ImageHostingProviderId;
  uploadUrl: string;
  fieldName: string;
  authHeaderName: string;
  encryptedApiKey: EncryptedSecretPayload | null;
  maskedApiKey: string;
  timeoutMs: number;
  maxRetries: number;
  maxFileSizeBytes: number;
  dedupTtlMs: number;
  updatedAtMs: number | null;
}

interface PersistedUploadCacheEntry {
  cacheKey: string;
  hostedUrl: string;
  fileId?: string;
  remoteFileName?: string;
  provider: ImageHostingProviderId;
  uploadUrl: string;
  uploadedAtMs: number;
}

export function formatMediaBytes(byteLength: number): string {
  if (!Number.isFinite(byteLength) || byteLength < 0) return '0 B';
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(num)));
}

function sanitizeFieldName(raw: string | undefined): string {
  const clean = String(raw ?? '').trim().replace(/[^a-zA-Z0-9_.-]/g, '');
  return clean || DEFAULT_HOSTING_FIELD_NAME;
}

function sanitizeHeaderName(raw: string | undefined): string {
  const clean = String(raw ?? '').trim().replace(/[^a-zA-Z0-9-]/g, '');
  return clean || 'Authorization';
}

function buildEncryptedRecord(cryptoInst: SecretCrypto, rawKey: string): EncryptedSecretPayload {
  return cryptoInst.encrypt(rawKey);
}

function decryptSecretRecord(
  cryptoInst: SecretCrypto,
  storageRootDir: string,
  payload: EncryptedSecretPayload | null | undefined
): string | null {
  if (typeof payload !== 'string' || !payload.trim()) return null;
  try {
    return cryptoInst.decrypt(payload);
  } catch {
    return SecretCrypto.decryptWithFallbackKeyFile(storageRootDir, payload);
  }
}

function validatePngStructure(buf: Buffer): { valid: boolean; width?: number; height?: number; reason?: string } {
  if (buf.length < 33) {
    return { valid: false, reason: 'File PNG terlalu pendek atau terpotong.' };
  }
  const ihdrLen = buf.readUInt32BE(8);
  const ihdrType = buf.subarray(12, 16).toString('ascii');
  if (ihdrType !== 'IHDR' || ihdrLen !== 13) {
    return { valid: false, reason: 'Header IHDR PNG tidak valid.' };
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width === 0 || height === 0 || width > 65535 || height > 65535) {
    return { valid: false, reason: 'Dimensi gambar PNG tidak valid.' };
  }

  let offset = 8;
  let sawIend = false;
  let sawIdat = false;
  let chunkCount = 0;

  while (offset + 12 <= buf.length && chunkCount < 4096) {
    const chunkLen = buf.readUInt32BE(offset);
    const chunkType = buf.subarray(offset + 4, offset + 8).toString('ascii');
    if (!/^[A-Za-z]{4}$/.test(chunkType)) {
      return { valid: false, reason: `Tipe chunk PNG tidak valid di offset ${offset}.` };
    }
    const nextOffset = offset + 12 + chunkLen;
    if (chunkLen > 64 * 1024 * 1024 || nextOffset > buf.length) {
      return { valid: false, reason: `Chunk PNG (${chunkType}) terpotong sebelum akhir data.` };
    }
    if (chunkType === 'IDAT') sawIdat = true;
    chunkCount += 1;
    offset = nextOffset;
    if (chunkType === 'IEND') {
      sawIend = true;
      break;
    }
  }

  if (!sawIdat || !sawIend) {
    return { valid: false, reason: 'Struktur PNG tidak lengkap (IDAT/IEND hilang atau file terpotong).' };
  }
  return { valid: true, width, height };
}

function validateJpegStructure(buf: Buffer): { valid: boolean; width?: number; height?: number; reason?: string } {
  if (buf.length < 16) {
    return { valid: false, reason: 'File JPEG terlalu pendek atau terpotong.' };
  }
  if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    return { valid: false, reason: 'Header JPEG SOI tidak valid.' };
  }

  let offset = 2;
  let sawFrame = false;
  let sawSos = false;
  let sawEoi = false;
  let width: number | undefined;
  let height: number | undefined;

  while (offset + 1 < buf.length) {
    while (offset < buf.length && buf[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buf.length) break;
    const marker = buf[offset];
    offset += 1;

    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      continue;
    }
    if (marker === 0xd9) {
      sawEoi = true;
      break;
    }
    if (offset + 2 > buf.length) {
      return { valid: false, reason: 'Segmen marker JPEG terpotong.' };
    }
    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) {
      return { valid: false, reason: 'Panjang segmen JPEG tidak valid atau file terpotong.' };
    }

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && segLen >= 7 && offset + 7 <= buf.length) {
      height = buf.readUInt16BE(offset + 3);
      width = buf.readUInt16BE(offset + 5);
      if (width === 0 || height === 0) {
        return { valid: false, reason: 'Dimensi frame JPEG bernilai 0.' };
      }
      sawFrame = true;
    }

    offset += segLen;

    if (marker === 0xda) {
      sawSos = true;
      // Scan entropy-coded payload for EOI (FF D9) while skipping stuffed 0xFF00 and restart markers RST0..RST7
      while (offset + 1 < buf.length) {
        if (buf[offset] === 0xff) {
          const next = buf[offset + 1];
          if (next === 0xd9) {
            sawEoi = true;
            offset += 2;
            break;
          }
          if (next === 0x00 || (next >= 0xd0 && next <= 0xd7) || next === 0xff) {
            offset += next === 0xff ? 1 : 2;
            continue;
          }
        }
        offset += 1;
      }
      break;
    }
  }

  if (!sawEoi || (!sawFrame && !sawSos)) {
    return { valid: false, reason: 'Struktur JPEG rusak atau terpotong (SOF/SOS/EOI tidak lengkap).' };
  }
  return { valid: true, width, height };
}

function validateWebpStructure(buf: Buffer): { valid: boolean; width?: number; height?: number; reason?: string } {
  if (buf.length < 21) {
    return { valid: false, reason: 'File WebP terlalu pendek atau terpotong.' };
  }
  const riffSize = buf.readUInt32LE(4);
  if (riffSize < 12 || riffSize + 8 > buf.length) {
    return { valid: false, reason: 'Ukuran header RIFF WebP tidak sesuai panjang file (file terpotong).' };
  }
  const chunkId = buf.subarray(12, 16).toString('ascii');
  if (chunkId !== 'VP8 ' && chunkId !== 'VP8L' && chunkId !== 'VP8X') {
    return { valid: false, reason: `Subchunk WebP tidak dikenali (${sanitizeLogText(chunkId)}).` };
  }
  const chunkSize = buf.readUInt32LE(16);
  if (chunkSize === 0 || 20 + chunkSize > buf.length + 1) {
    return { valid: false, reason: 'Payload VP8/VP8L/VP8X WebP terpotong atau tidak valid.' };
  }

  let width: number | undefined;
  let height: number | undefined;
  if (chunkId === 'VP8X' && buf.length >= 30) {
    width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
  } else if (chunkId === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
    const bits = buf.readUInt32LE(21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunkId === 'VP8 ' && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
    width = buf.readUInt16LE(26) & 0x3fff;
    height = buf.readUInt16LE(28) & 0x3fff;
  }

  if (width !== undefined && height !== undefined && (width === 0 || height === 0)) {
    return { valid: false, reason: 'Dimensi WebP tidak valid.' };
  }
  return { valid: true, width, height };
}

function validateGifStructure(buf: Buffer): { valid: boolean; width?: number; height?: number; reason?: string } {
  if (buf.length < 14) {
    return { valid: false, reason: 'File GIF terlalu pendek atau terpotong.' };
  }
  const width = buf.readUInt16LE(6);
  const height = buf.readUInt16LE(8);
  if (width === 0 || height === 0) {
    return { valid: false, reason: 'Dimensi Logical Screen GIF tidak valid.' };
  }
  // Trailer ';' (0x3B) must appear near end of valid GIF
  const tailSlice = buf.subarray(Math.max(13, buf.length - 8));
  if (!tailSlice.includes(0x3b)) {
    return { valid: false, reason: 'Trailer GIF (0x3B) tidak ditemukan — file GIF terpotong/rusak.' };
  }
  return { valid: true, width, height };
}

function validateBmpStructure(buf: Buffer): { valid: boolean; width?: number; height?: number; reason?: string } {
  if (buf.length < 26) {
    return { valid: false, reason: 'File BMP terlalu pendek atau terpotong.' };
  }
  const fileSize = buf.readUInt32LE(2);
  const pixelOffset = buf.readUInt32LE(10);
  const dibSize = buf.readUInt32LE(14);
  if (![12, 40, 52, 56, 108, 124].includes(dibSize) || pixelOffset >= buf.length || fileSize > buf.length + 64) {
    return { valid: false, reason: 'Header BMP tidak konsisten atau data piksel terpotong.' };
  }
  const width = dibSize === 12 ? buf.readUInt16LE(18) : buf.readInt32LE(18);
  const height = dibSize === 12 ? buf.readUInt16LE(20) : Math.abs(buf.readInt32LE(22));
  if (width <= 0 || height <= 0) {
    return { valid: false, reason: 'Dimensi gambar BMP tidak valid.' };
  }
  return { valid: true, width, height };
}

function detectNonImageSignature(buf: Buffer): { format: string; mimeType: string } | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { format: 'PDF', mimeType: 'application/pdf' };
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06))
  ) {
    const probe = buf.subarray(0, Math.min(buf.length, 4096)).toString('latin1');
    if (probe.includes('word/')) {
      return {
        format: 'DOCX',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
    }
    if (probe.includes('xl/')) {
      return {
        format: 'XLSX',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      };
    }
    return { format: 'ZIP', mimeType: 'application/zip' };
  }
  if (buf.length >= 7 && buf.subarray(0, 4).toString('ascii') === 'Rar!') {
    return { format: 'RAR', mimeType: 'application/vnd.rar' };
  }
  if (
    buf.length >= 6 &&
    buf[0] === 0x37 &&
    buf[1] === 0x7a &&
    buf[2] === 0xbc &&
    buf[3] === 0xaf &&
    buf[4] === 0x27 &&
    buf[5] === 0x1c
  ) {
    return { format: '7Z', mimeType: 'application/x-7z-compressed' };
  }
  if (buf.length >= 3 && buf[0] === 0x1f && buf[1] === 0x8b && buf[2] === 0x08) {
    return { format: 'GZIP', mimeType: 'application/gzip' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    const riffKind = buf.subarray(8, 12).toString('ascii');
    if (riffKind === 'AVI ') return { format: 'AVI', mimeType: 'video/x-msvideo' };
    if (riffKind === 'WAVE') return { format: 'WAV', mimeType: 'audio/wav' };
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    const probe = buf.subarray(0, Math.min(buf.length, 256)).toString('latin1').toLowerCase();
    return probe.includes('webm')
      ? { format: 'WEBM', mimeType: 'video/webm' }
      : { format: 'MKV', mimeType: 'video/x-matroska' };
  }
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand !== 'avif' && brand !== 'avis') {
      if (brand === 'm4a ') return { format: 'M4A', mimeType: 'audio/mp4' };
      if (brand === 'qt  ') return { format: 'MOV', mimeType: 'video/quicktime' };
      return { format: 'MP4', mimeType: 'video/mp4' };
    }
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { format: 'OGG', mimeType: 'audio/ogg' };
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC') {
    return { format: 'FLAC', mimeType: 'audio/flac' };
  }
  if (
    (buf.length >= 3 && buf.subarray(0, 3).toString('ascii') === 'ID3') ||
    (buf.length >= 2 && buf[0] === 0xff && (buf[1] === 0xfb || buf[1] === 0xf3 || buf[1] === 0xf2))
  ) {
    return { format: 'MP3', mimeType: 'audio/mpeg' };
  }
  if (buf.length >= 4 && buf[0] === 0x7f && buf.subarray(1, 4).toString('ascii') === 'ELF') {
    return { format: 'ELF', mimeType: 'application/x-elf' };
  }
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    return { format: 'EXE', mimeType: 'application/vnd.microsoft.portable-executable' };
  }

  // Detect text / XML / HTML / SVG payloads so they are never classified as raster images
  const headText = buf.subarray(0, Math.min(buf.length, 512)).toString('utf8').trimStart().toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return { format: 'SVG', mimeType: 'image/svg+xml' };
  }
  if (headText.startsWith('<!doctype html') || headText.startsWith('<html')) {
    return { format: 'HTML', mimeType: 'text/html' };
  }
  if (headText.startsWith('{') || headText.startsWith('[')) {
    const sample = buf.subarray(0, Math.min(buf.length, 256));
    if (!sample.includes(0)) {
      return { format: 'JSON', mimeType: 'application/json' };
    }
  }

  const probeLen = Math.min(buf.length, 256);
  let printableCount = 0;
  let hasNullByte = false;
  for (let i = 0; i < probeLen; i += 1) {
    const b = buf[i];
    if (b === 0) {
      hasNullByte = true;
      break;
    }
    if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) {
      printableCount += 1;
    }
  }
  if (!hasNullByte && probeLen >= 4 && printableCount / probeLen > 0.92) {
    return { format: 'TEXT', mimeType: 'text/plain' };
  }
  return null;
}

export function inspectMediaBuffer(
  buf: Buffer,
  declaredFileName = '',
  declaredMimeType = ''
): MediaInspectionResult {
  const sizeBytes = buf?.length ?? 0;
  const sizeLabel = formatMediaBytes(sizeBytes);
  const declaredExt = path.extname(declaredFileName || '').toLowerCase().replace(/^\./, '');
  const cleanDeclaredMime = String(declaredMimeType || '').split(';')[0].trim().toLowerCase();
  const declaredFormat = (declaredExt || cleanDeclaredMime || 'unknown').toUpperCase();

  if (!Buffer.isBuffer(buf) || sizeBytes === 0) {
    return {
      status: 'EMPTY',
      isImage: false,
      detectedFormat: 'EMPTY',
      detectedMimeType: 'application/octet-stream',
      canonicalExt: 'bin',
      declaredFormat,
      declaredMimeMismatch: false,
      sizeBytes: 0,
      sizeLabel: '0 B',
      reason: 'Data media kosong (0 bytes).',
    };
  }

  // 1. Check real image magic headers + structural integrity
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    const check = validatePngStructure(buf);
    const mismatch = Boolean(cleanDeclaredMime && cleanDeclaredMime !== 'image/png' && cleanDeclaredMime !== 'application/octet-stream');
    return {
      status: check.valid ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
      isImage: check.valid,
      detectedFormat: 'PNG',
      detectedMimeType: 'image/png',
      canonicalExt: 'png',
      declaredFormat,
      declaredMimeMismatch: mismatch,
      sizeBytes,
      sizeLabel,
      width: check.width,
      height: check.height,
      reason: check.reason,
    };
  }

  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    const check = validateJpegStructure(buf);
    const mismatch = Boolean(
      cleanDeclaredMime &&
        cleanDeclaredMime !== 'image/jpeg' &&
        cleanDeclaredMime !== 'image/jpg' &&
        cleanDeclaredMime !== 'application/octet-stream'
    );
    return {
      status: check.valid ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
      isImage: check.valid,
      detectedFormat: 'JPEG',
      detectedMimeType: 'image/jpeg',
      canonicalExt: 'jpg',
      declaredFormat,
      declaredMimeMismatch: mismatch,
      sizeBytes,
      sizeLabel,
      width: check.width,
      height: check.height,
      reason: check.reason,
    };
  }

  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    const check = validateWebpStructure(buf);
    const mismatch = Boolean(
      cleanDeclaredMime && cleanDeclaredMime !== 'image/webp' && cleanDeclaredMime !== 'application/octet-stream'
    );
    return {
      status: check.valid ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
      isImage: check.valid,
      detectedFormat: 'WEBP',
      detectedMimeType: 'image/webp',
      canonicalExt: 'webp',
      declaredFormat,
      declaredMimeMismatch: mismatch,
      sizeBytes,
      sizeLabel,
      width: check.width,
      height: check.height,
      reason: check.reason,
    };
  }

  if (
    buf.length >= 6 &&
    (buf.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      buf.subarray(0, 6).toString('ascii') === 'GIF89a')
  ) {
    const check = validateGifStructure(buf);
    const mismatch = Boolean(
      cleanDeclaredMime && cleanDeclaredMime !== 'image/gif' && cleanDeclaredMime !== 'application/octet-stream'
    );
    return {
      status: check.valid ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
      isImage: check.valid,
      detectedFormat: 'GIF',
      detectedMimeType: 'image/gif',
      canonicalExt: 'gif',
      declaredFormat,
      declaredMimeMismatch: mismatch,
      sizeBytes,
      sizeLabel,
      width: check.width,
      height: check.height,
      reason: check.reason,
    };
  }

  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    const check = validateBmpStructure(buf);
    const mismatch = Boolean(
      cleanDeclaredMime &&
        cleanDeclaredMime !== 'image/bmp' &&
        cleanDeclaredMime !== 'image/x-ms-bmp' &&
        cleanDeclaredMime !== 'application/octet-stream'
    );
    return {
      status: check.valid ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
      isImage: check.valid,
      detectedFormat: 'BMP',
      detectedMimeType: 'image/bmp',
      canonicalExt: 'bmp',
      declaredFormat,
      declaredMimeMismatch: mismatch,
      sizeBytes,
      sizeLabel,
      width: check.width,
      height: check.height,
      reason: check.reason,
    };
  }

  if (buf.length >= 16 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand === 'avif' || brand === 'avis') {
      const boxSize = buf.readUInt32BE(0);
      const validAvif = boxSize >= 16 && boxSize <= buf.length && buf.length >= 32;
      const mismatch = Boolean(
        cleanDeclaredMime && cleanDeclaredMime !== 'image/avif' && cleanDeclaredMime !== 'application/octet-stream'
      );
      return {
        status: validAvif ? 'VALID_IMAGE' : 'CORRUPTED_IMAGE',
        isImage: validAvif,
        detectedFormat: 'AVIF',
        detectedMimeType: 'image/avif',
        canonicalExt: 'avif',
        declaredFormat,
        declaredMimeMismatch: mismatch,
        sizeBytes,
        sizeLabel,
        reason: validAvif ? undefined : 'Struktur container AVIF tidak lengkap.',
      };
    }
  }

  // 2. Identify non-image files explicitly (video, audio, documents, archives, scripts)
  const nonImage = detectNonImageSignature(buf);
  if (nonImage) {
    return {
      status: 'UNSUPPORTED_TYPE',
      isImage: false,
      detectedFormat: nonImage.format,
      detectedMimeType: nonImage.mimeType,
      canonicalExt: nonImage.format.toLowerCase(),
      declaredFormat,
      declaredMimeMismatch: cleanDeclaredMime.startsWith('image/'),
      sizeBytes,
      sizeLabel,
      reason: `File terdeteksi sebagai ${nonImage.format} (${nonImage.mimeType}), bukan gambar yang didukung untuk QR image hosting.`,
    };
  }

  // Truncated/garbled bytes that claimed to be an image
  if (cleanDeclaredMime.startsWith('image/') || /^(png|jpe?g|webp|gif|bmp|avif)$/i.test(declaredExt)) {
    return {
      status: 'CORRUPTED_IMAGE',
      isImage: false,
      detectedFormat: 'CORRUPTED',
      detectedMimeType: 'application/octet-stream',
      canonicalExt: 'bin',
      declaredFormat,
      declaredMimeMismatch: true,
      sizeBytes,
      sizeLabel,
      reason: 'Signature file gambar tidak valid atau file gambar rusak.',
    };
  }

  return {
    status: 'UNSUPPORTED_TYPE',
    isImage: false,
    detectedFormat: 'UNKNOWN',
    detectedMimeType: 'application/octet-stream',
    canonicalExt: 'bin',
    declaredFormat,
    declaredMimeMismatch: false,
    sizeBytes,
    sizeLabel,
    reason: 'Tipe file tidak dikenali atau bukan format gambar yang didukung (PNG, JPEG, WebP, GIF, BMP, AVIF).',
  };
}

function normalizeHostedFilename(originalName: string | undefined, canonicalExt: string): string {
  const baseRaw = path.basename(String(originalName || '').trim() || `image.${canonicalExt}`);
  const withoutExt = baseRaw.replace(/\.[^.]+$/, '');
  const slug = withoutExt.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 64) || 'cuyara_image';
  return `${slug}.${canonicalExt}`;
}

function extractUploadedUrlFromPayload(rawText: string, uploadUrl: string): {
  url: string;
  fileId?: string;
  fileName?: string;
  errorMessage?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'Respons server image hosting bukan JSON yang valid.'
    );
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'Skema respons image hosting tidak valid.'
    );
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.success === false || obj.ok === false) {
    const errText =
      typeof obj.error === 'string'
        ? obj.error
        : typeof obj.message === 'string'
          ? obj.message
          : 'Provider image hosting menolak unggahan file.';
    return { url: '', errorMessage: errText };
  }

  const dataObj =
    obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : null;

  const rawUrlCandidate =
    (typeof obj.url === 'string' && obj.url) ||
    (typeof obj.direct_url === 'string' && obj.direct_url) ||
    (typeof obj.directUrl === 'string' && obj.directUrl) ||
    (dataObj && typeof dataObj.url === 'string' && dataObj.url) ||
    (dataObj && typeof dataObj.link === 'string' && dataObj.link) ||
    '';

  const trimmedUrl = rawUrlCandidate.trim();
  if (!trimmedUrl) {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'Server image hosting tidak mengembalikan URL gambar yang valid.'
    );
  }

  let resolvedUrl: URL;
  try {
    resolvedUrl = trimmedUrl.startsWith('/')
      ? new URL(trimmedUrl, new URL(uploadUrl).origin)
      : new URL(trimmedUrl);
  } catch {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'URL yang dikembalikan server image hosting tidak valid.'
    );
  }

  if (resolvedUrl.protocol !== 'http:' && resolvedUrl.protocol !== 'https:') {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'URL hasil upload harus menggunakan protokol HTTP/HTTPS.'
    );
  }
  if (!resolvedUrl.hostname) {
    throw new ImageHostingError(
      'INVALID_RESPONSE',
      'Hostname URL hasil upload tidak valid.'
    );
  }

  return {
    url: resolvedUrl.toString(),
    fileId:
      typeof obj.fileId === 'string'
        ? obj.fileId
        : typeof obj.id === 'string'
          ? obj.id
          : dataObj && typeof dataObj.id === 'string'
            ? dataObj.id
            : undefined,
    fileName:
      typeof obj.fileName === 'string'
        ? obj.fileName
        : typeof obj.filename === 'string'
          ? obj.filename
          : undefined,
  };
}

function formatProviderDisplayLabel(provider: ImageHostingProviderId, uploadUrl: string): string {
  try {
    const host = new URL(uploadUrl).hostname;
    return provider === 'zass-cdn' ? `Zass CDN (${host})` : `Custom Hosting (${host})`;
  } catch {
    return provider === 'zass-cdn' ? 'Zass CDN (cdn.zass.in)' : 'Custom Image Hosting';
  }
}

function isUnsafePrivateLiteralHostname(rawHostname: string): boolean {
  const host = String(rawHostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1'
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  if (/^192\.168\./.test(host)) {
    return true;
  }
  const match172 = /^172\.(\d{1,3})\./.exec(host);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const match100 = /^100\.(\d{1,3})\./.exec(host);
  if (match100) {
    const second = Number(match100[1]);
    if (second >= 64 && second <= 127) return true;
  }
  if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(host)) {
    return true;
  }
  return false;
}

export interface ImageHostingServiceOptions {
  crypto?: SecretCrypto;
  fetchImpl?: HostingFetchFn;
  allowLoopbackForTests?: boolean;
  retryBackoffMs?: number;
  dedupTtlMs?: number;
}

export class ImageHostingService {
  private readonly storageRootDir: string;
  private readonly settingsPath: string;
  private readonly cachePath: string;
  private readonly crypto: SecretCrypto;
  private readonly logger: StructuredBotLogger;
  private readonly fetchImpl: HostingFetchFn;
  private readonly allowLoopbackForTests: boolean;
  private readonly retryBackoffMs: number;
  private state: StoredHostingSettingsFile;
  private readonly uploadCache = new Map<string, PersistedUploadCacheEntry>();
  private readonly inFlightUploads = new Map<string, Promise<ImageUploadResult>>();

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    options?: ImageHostingServiceOptions
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.storageRootDir = resolvedRoot;
    this.settingsPath = resolveSafeSubpath(resolvedRoot, 'image-hosting-settings.json');
    this.cachePath = resolveSafeSubpath(resolvedRoot, 'image-hosting-cache.json');
    this.crypto = options?.crypto ?? new SecretCrypto(resolvedRoot);
    this.logger = logger;
    this.fetchImpl = options?.fetchImpl ?? ((input, init) => fetch(input, init));
    this.allowLoopbackForTests = Boolean(options?.allowLoopbackForTests);
    this.retryBackoffMs = clampInt(options?.retryBackoffMs, 0, 5000, 350);
    this.state = this.buildDefaultState(options?.dedupTtlMs);
    this.loadSettings();
    this.loadUploadCache();
  }

  private buildDefaultState(explicitDedupTtlMs?: number): StoredHostingSettingsFile {
    const envProvider =
      String(process.env.CUYARA_IMAGE_HOST_PROVIDER || '').trim().toLowerCase() === 'custom'
        ? 'custom'
        : 'zass-cdn';
    const envUrl = String(process.env.CUYARA_IMAGE_HOST_UPLOAD_URL || '').trim();
    const envTtl = clampInt(
      process.env.CUYARA_IMAGE_HOST_DEDUP_TTL_MS,
      0,
      MAX_HOSTING_DEDUP_TTL_MS,
      DEFAULT_HOSTING_DEDUP_TTL_MS
    );
    const dedupTtlMs =
      explicitDedupTtlMs !== undefined
        ? clampInt(explicitDedupTtlMs, 0, MAX_HOSTING_DEDUP_TTL_MS, envTtl)
        : envTtl;
    return {
      provider: envProvider,
      uploadUrl: envUrl || DEFAULT_ZASS_CDN_UPLOAD_URL,
      fieldName: sanitizeFieldName(process.env.CUYARA_IMAGE_HOST_FIELD_NAME),
      authHeaderName: sanitizeHeaderName(process.env.CUYARA_IMAGE_HOST_AUTH_HEADER),
      encryptedApiKey: null,
      maskedApiKey: '',
      timeoutMs: clampInt(process.env.CUYARA_IMAGE_HOST_TIMEOUT_MS, 2000, 60_000, DEFAULT_HOSTING_TIMEOUT_MS),
      maxRetries: clampInt(process.env.CUYARA_IMAGE_HOST_MAX_RETRIES, 0, 5, DEFAULT_HOSTING_MAX_RETRIES),
      maxFileSizeBytes: clampInt(
        process.env.CUYARA_IMAGE_HOST_MAX_BYTES,
        64 * 1024,
        25 * 1024 * 1024,
        DEFAULT_HOSTING_MAX_BYTES
      ),
      dedupTtlMs,
      updatedAtMs: null,
    };
  }

  private loadSettings(): void {
    if (!fs.existsSync(this.settingsPath)) {
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.settingsPath, 'utf8')) as Partial<StoredHostingSettingsFile>;
      const defaults = this.buildDefaultState(this.state?.dedupTtlMs);
      this.state = {
        provider: parsed.provider === 'custom' ? 'custom' : 'zass-cdn',
        uploadUrl:
          typeof parsed.uploadUrl === 'string' && parsed.uploadUrl.trim()
            ? parsed.uploadUrl.trim()
            : defaults.uploadUrl,
        fieldName: sanitizeFieldName(parsed.fieldName || defaults.fieldName),
        authHeaderName: sanitizeHeaderName(parsed.authHeaderName || defaults.authHeaderName),
        encryptedApiKey: parsed.encryptedApiKey ?? null,
        maskedApiKey: typeof parsed.maskedApiKey === 'string' ? parsed.maskedApiKey : '',
        timeoutMs: clampInt(parsed.timeoutMs, 2000, 60_000, defaults.timeoutMs),
        maxRetries: clampInt(parsed.maxRetries, 0, 5, defaults.maxRetries),
        maxFileSizeBytes: clampInt(parsed.maxFileSizeBytes, 64 * 1024, 25 * 1024 * 1024, defaults.maxFileSizeBytes),
        dedupTtlMs:
          parsed.dedupTtlMs !== undefined
            ? clampInt(parsed.dedupTtlMs, 0, MAX_HOSTING_DEDUP_TTL_MS, defaults.dedupTtlMs)
            : defaults.dedupTtlMs,
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : null,
      };
    } catch {
      this.state = this.buildDefaultState(this.state?.dedupTtlMs);
    }
  }

  private saveSettings(): void {
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    const tmp = `${this.settingsPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.settingsPath);
  }

  private isCacheEntryFresh(entry: PersistedUploadCacheEntry, nowMs = Date.now()): boolean {
    if (this.state.dedupTtlMs <= 0) return false;
    if (!entry || typeof entry.hostedUrl !== 'string' || !entry.hostedUrl.trim()) return false;
    if (!Number.isFinite(entry.uploadedAtMs)) return false;
    const ageMs = nowMs - entry.uploadedAtMs;
    if (ageMs < 0 || ageMs > this.state.dedupTtlMs) return false;
    try {
      const parsed = new URL(entry.hostedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      if (!this.allowLoopbackForTests && isUnsafePrivateLiteralHostname(parsed.hostname)) return false;
    } catch {
      return false;
    }
    return true;
  }

  private loadUploadCache(): void {
    if (!fs.existsSync(this.cachePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.cachePath, 'utf8')) as PersistedUploadCacheEntry[];
      const nowMs = Date.now();
      let pruned = 0;
      if (Array.isArray(parsed)) {
        for (const item of parsed.slice(-200)) {
          if (item?.cacheKey && this.isCacheEntryFresh(item, nowMs)) {
            this.uploadCache.set(item.cacheKey, item);
          } else {
            pruned += 1;
          }
        }
      }
      if (pruned > 0) {
        this.saveUploadCache();
      }
    } catch {
      // Recover cleanly from corrupt cache JSON without blocking QR generation
      this.uploadCache.clear();
    }
  }

  private saveUploadCache(): void {
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    const entries = Array.from(this.uploadCache.values()).slice(-200);
    const tmp = `${this.cachePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(entries, null, 2), 'utf8');
    fs.renameSync(tmp, this.cachePath);
  }

  clearUploadCache(): number {
    const count = this.uploadCache.size;
    this.uploadCache.clear();
    this.saveUploadCache();
    this.logger.push('INFO', 'QR_PDF', `Cache dedup image hosting dibersihkan (${count} entri).`);
    return count;
  }

  private resolveActiveApiKey(): { key: string | null; source: 'ENCRYPTED_FILE' | 'ENV' | 'NONE' } {
    const decrypted = decryptSecretRecord(this.crypto, this.storageRootDir, this.state.encryptedApiKey);
    if (decrypted && decrypted.trim()) {
      return { key: decrypted.trim(), source: 'ENCRYPTED_FILE' };
    }
    const envKey = (process.env.CUYARA_IMAGE_HOST_API_KEY || '').trim();
    if (envKey) {
      return { key: envKey, source: 'ENV' };
    }
    return { key: null, source: 'NONE' };
  }

  private async assertSafeUploadUrl(rawUrl: string): Promise<string> {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      throw new ImageHostingError('INVALID_CONFIG', 'URL endpoint image hosting wajib diisi.');
    }
    if (this.allowLoopbackForTests) {
      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        throw new ImageHostingError('INVALID_CONFIG', 'URL image hosting tidak valid.');
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new ImageHostingError('INVALID_CONFIG', 'URL image hosting harus menggunakan HTTP/HTTPS.');
      }
      return parsed.toString();
    }
    try {
      const safe = await validateSafeExternalUrl(trimmed, 'URL image hosting');
      return safe.toString();
    } catch (err) {
      throw new ImageHostingError(
        'INVALID_CONFIG',
        err instanceof Error ? err.message : 'URL image hosting tidak aman atau tidak valid.'
      );
    }
  }

  getPublicSettings(): ImageHostingPublicSettings {
    const keyInfo = this.resolveActiveApiKey();
    const masked =
      keyInfo.source === 'ENCRYPTED_FILE'
        ? this.state.maskedApiKey || SecretCrypto.maskSecret(keyInfo.key || '')
        : keyInfo.source === 'ENV'
          ? SecretCrypto.maskSecret(keyInfo.key || '')
          : '';
    return {
      providerId: this.state.provider,
      providerName: formatProviderDisplayLabel(this.state.provider, this.state.uploadUrl),
      uploadUrl: this.state.uploadUrl,
      fieldName: this.state.fieldName,
      authHeaderName: this.state.authHeaderName,
      authScheme: this.state.authHeaderName.toLowerCase() === 'authorization' ? 'Bearer' : 'Raw',
      hasApiKey: Boolean(keyInfo.key),
      keySource: keyInfo.source,
      maskedApiKey: masked,
      timeoutMs: this.state.timeoutMs,
      maxRetries: this.state.maxRetries,
      maxFileSizeBytes: this.state.maxFileSizeBytes,
      dedupTtlMs: this.state.dedupTtlMs,
      cacheEntriesCount: this.uploadCache.size,
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  async updateSettings(input: {
    provider?: ImageHostingProviderId;
    uploadUrl?: string;
    fieldName?: string;
    authHeaderName?: string;
    apiKey?: string;
    timeoutMs?: number;
    maxRetries?: number;
    maxFileSizeBytes?: number;
    dedupTtlMs?: number;
  }): Promise<ImageHostingPublicSettings> {
    const nextProvider: ImageHostingProviderId =
      input.provider === 'custom'
        ? 'custom'
        : input.provider === 'zass-cdn'
          ? 'zass-cdn'
          : this.state.provider;

    let nextUploadUrl =
      typeof input.uploadUrl === 'string' && input.uploadUrl.trim()
        ? input.uploadUrl.trim()
        : nextProvider === 'zass-cdn' && this.state.provider !== 'zass-cdn'
          ? DEFAULT_ZASS_CDN_UPLOAD_URL
          : this.state.uploadUrl;

    if (nextProvider === 'zass-cdn' && (!input.uploadUrl || !input.uploadUrl.trim()) && this.state.provider === 'custom') {
      nextUploadUrl = DEFAULT_ZASS_CDN_UPLOAD_URL;
    }

    nextUploadUrl = await this.assertSafeUploadUrl(nextUploadUrl);

    let encryptedApiKey = this.state.encryptedApiKey;
    let maskedApiKey = this.state.maskedApiKey;
    if (typeof input.apiKey === 'string' && input.apiKey.trim().length > 0) {
      const cleanKey = input.apiKey.trim();
      encryptedApiKey = buildEncryptedRecord(this.crypto, cleanKey);
      maskedApiKey = SecretCrypto.maskSecret(cleanKey);
    }

    const nextDedupTtlMs =
      input.dedupTtlMs !== undefined
        ? clampInt(input.dedupTtlMs, 0, MAX_HOSTING_DEDUP_TTL_MS, this.state.dedupTtlMs)
        : this.state.dedupTtlMs;

    this.state = {
      provider: nextProvider,
      uploadUrl: nextUploadUrl,
      fieldName: sanitizeFieldName(input.fieldName ?? this.state.fieldName),
      authHeaderName: sanitizeHeaderName(input.authHeaderName ?? this.state.authHeaderName),
      encryptedApiKey,
      maskedApiKey,
      timeoutMs: clampInt(input.timeoutMs, 2000, 60_000, this.state.timeoutMs),
      maxRetries: clampInt(input.maxRetries, 0, 5, this.state.maxRetries),
      maxFileSizeBytes: clampInt(input.maxFileSizeBytes, 64 * 1024, 25 * 1024 * 1024, this.state.maxFileSizeBytes),
      dedupTtlMs: nextDedupTtlMs,
      updatedAtMs: Date.now(),
    };
    this.saveSettings();
    const nowMs = Date.now();
    let pruned = false;
    for (const [k, entry] of this.uploadCache.entries()) {
      if (!this.isCacheEntryFresh(entry, nowMs)) {
        this.uploadCache.delete(k);
        pruned = true;
      }
    }
    if (pruned) {
      this.saveUploadCache();
    }
    this.logger.push(
      'INFO',
      'QR_PDF',
      `Konfigurasi image hosting diperbarui (provider=${this.state.provider}, maxRetries=${this.state.maxRetries}, timeout=${this.state.timeoutMs}ms, dedupTtlMs=${this.state.dedupTtlMs}).`
    );
    return this.getPublicSettings();
  }

  deleteApiKey(): ImageHostingPublicSettings {
    this.state = {
      ...this.state,
      encryptedApiKey: null,
      maskedApiKey: '',
      updatedAtMs: Date.now(),
    };
    this.saveSettings();
    this.logger.push('INFO', 'QR_PDF', 'API key image hosting dihapus dari penyimpanan lokal.');
    return this.getPublicSettings();
  }

  private redactSecret(text: string, secretKey: string | null): string {
    const clean = sanitizeLogText(text);
    if (!secretKey) return clean;
    return clean.split(secretKey).join('[redacted-key]');
  }

  async uploadImage(
    rawBuf: Buffer,
    options?: {
      fileName?: string;
      mimeType?: string;
      forceReupload?: boolean;
    }
  ): Promise<ImageUploadResult> {
    if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
      throw new ImageHostingError('EMPTY_MEDIA', 'Data media kosong (0 bytes).');
    }

    const inspection = inspectMediaBuffer(rawBuf, options?.fileName, options?.mimeType);
    if (inspection.status === 'EMPTY') {
      throw new ImageHostingError('EMPTY_MEDIA', inspection.reason || 'Data media kosong.');
    }
    if (inspection.status === 'UNSUPPORTED_TYPE') {
      throw new ImageHostingError(
        'UNSUPPORTED_MEDIA_TYPE',
        inspection.reason || 'Format file bukan gambar yang didukung untuk upload QR hosting.'
      );
    }
    if (inspection.status === 'CORRUPTED_IMAGE' || !inspection.isImage) {
      throw new ImageHostingError(
        'CORRUPTED_IMAGE',
        inspection.reason || 'File gambar rusak atau tidak dapat diverifikasi.'
      );
    }

    if (rawBuf.length > this.state.maxFileSizeBytes) {
      throw new ImageHostingError(
        'FILE_TOO_LARGE',
        `Ukuran gambar (${inspection.sizeLabel}) melebihi batas maksimal hosting (${formatMediaBytes(
          this.state.maxFileSizeBytes
        )}).`
      );
    }

    const targetUrl = await this.assertSafeUploadUrl(this.state.uploadUrl);
    const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
    const dedupKey = `${this.state.provider}::${targetUrl}::${sha256}`;

    if (!options?.forceReupload) {
      const cached = this.uploadCache.get(dedupKey);
      if (cached) {
        if (this.isCacheEntryFresh(cached)) {
          this.logger.push(
            'INFO',
            'QR_PDF',
            `Duplicate upload dicegah (SHA-256=${sha256.slice(0, 10)}...), menggunakan URL terverifikasi sebelumnya.`
          );
          return {
            hostedUrl: cached.hostedUrl,
            fileId: cached.fileId,
            remoteFileName: cached.remoteFileName,
            provider: this.state.provider,
            providerLabel: formatProviderDisplayLabel(this.state.provider, targetUrl),
            uploadUrl: targetUrl,
            deduplicated: true,
            uploadStatus: 'DEDUPLICATED',
            sha256,
            attempts: 0,
            inspection,
          };
        }
        this.uploadCache.delete(dedupKey);
        this.saveUploadCache();
        this.logger.push(
          'INFO',
          'QR_PDF',
          `Cache dedup kadaluarsa untuk SHA-256=${sha256.slice(0, 10)}..., mengunggah ulang media.`
        );
      }

      const existingFlight = this.inFlightUploads.get(dedupKey);
      if (existingFlight) {
        const res = await existingFlight;
        return {
          ...res,
          deduplicated: true,
          uploadStatus: 'DEDUPLICATED',
        };
      }
    }

    const normalizedName = normalizeHostedFilename(options?.fileName, inspection.canonicalExt);
    const keyInfo = this.resolveActiveApiKey();

    const uploadTask = (async (): Promise<ImageUploadResult> => {
      const maxAttempts = 1 + this.state.maxRetries;
      let lastError: ImageHostingError | null = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.state.timeoutMs);

        try {
          const form = new FormData();
          const blob = new Blob([new Uint8Array(rawBuf)], { type: inspection.detectedMimeType });
          form.append(this.state.fieldName, blob, normalizedName);

          const headers: Record<string, string> = {
            Accept: 'application/json',
          };
          if (keyInfo.key) {
            headers[this.state.authHeaderName] =
              this.state.authHeaderName.toLowerCase() === 'authorization' &&
              !/^(bearer|token|basic)\s+/i.test(keyInfo.key)
                ? `Bearer ${keyInfo.key}`
                : keyInfo.key;
          }

          const resp = await this.fetchImpl(targetUrl, {
            method: 'POST',
            redirect: 'manual',
            body: form,
            headers,
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (resp.status >= 300 && resp.status < 400) {
            throw new ImageHostingError(
              'PROVIDER_REJECTED',
              `Redirect HTTP (${resp.status}) dari provider image hosting ditolak demi keamanan.`,
              resp.status
            );
          }

          const rawBody = await resp.text().catch(() => '');

          if (resp.status === 401 || resp.status === 403) {
            throw new ImageHostingError(
              'AUTH_FAILED',
              `Autentikasi provider image hosting ditolak (HTTP ${resp.status}). Periksa API key / izin hosting.`,
              resp.status
            );
          }

          const isTransientHttp = resp.status === 408 || resp.status === 429 || resp.status >= 500;
          if (!resp.ok) {
            let detail = '';
            try {
              const parsedErr = JSON.parse(rawBody) as { error?: string; message?: string };
              detail = parsedErr?.error || parsedErr?.message || '';
            } catch {
              detail = '';
            }
            const cleanDetail = this.redactSecret(detail || `HTTP ${resp.status}`, keyInfo.key);
            const err = new ImageHostingError(
              'PROVIDER_REJECTED',
              `Server image hosting menolak unggahan (${cleanDetail}).`,
              resp.status
            );
            if (isTransientHttp && attempt < maxAttempts) {
              lastError = err;
              await new Promise((r) => setTimeout(r, this.retryBackoffMs * attempt));
              continue;
            }
            throw err;
          }

          const extracted = extractUploadedUrlFromPayload(rawBody, targetUrl);
          if (extracted.errorMessage) {
            throw new ImageHostingError(
              'PROVIDER_REJECTED',
              `Provider image hosting mengembalikan error: ${this.redactSecret(extracted.errorMessage, keyInfo.key)}`
            );
          }

          if (!this.allowLoopbackForTests) {
            const parsedHosted = new URL(extracted.url);
            if (isUnsafePrivateLiteralHostname(parsedHosted.hostname)) {
              throw new ImageHostingError(
                'INVALID_RESPONSE',
                'URL gambar yang dikembalikan provider mengarah ke host internal/privat yang tidak diizinkan.'
              );
            }
          }

          if (this.state.dedupTtlMs > 0) {
            const entry: PersistedUploadCacheEntry = {
              cacheKey: dedupKey,
              hostedUrl: extracted.url,
              fileId: extracted.fileId,
              remoteFileName: extracted.fileName,
              provider: this.state.provider,
              uploadUrl: targetUrl,
              uploadedAtMs: Date.now(),
            };
            this.uploadCache.set(dedupKey, entry);
            while (this.uploadCache.size > 200) {
              const oldest = this.uploadCache.keys().next().value;
              if (!oldest) break;
              this.uploadCache.delete(oldest);
            }
            this.saveUploadCache();
          } else if (this.uploadCache.size > 0) {
            this.uploadCache.clear();
            this.saveUploadCache();
          }

          return {
            hostedUrl: extracted.url,
            fileId: extracted.fileId,
            remoteFileName: extracted.fileName,
            provider: this.state.provider,
            providerLabel: formatProviderDisplayLabel(this.state.provider, targetUrl),
            uploadUrl: targetUrl,
            deduplicated: false,
            uploadStatus: 'UPLOADED',
            sha256,
            attempts: attempt,
            inspection,
          };
        } catch (err) {
          clearTimeout(timer);

          if (err instanceof ImageHostingError) {
            if (
              err.code === 'AUTH_FAILED' ||
              err.code === 'INVALID_CONFIG' ||
              err.code === 'INVALID_RESPONSE' ||
              (err.code === 'PROVIDER_REJECTED' && (!err.statusCode || (err.statusCode < 500 && err.statusCode !== 408 && err.statusCode !== 429)))
            ) {
              throw err;
            }
            lastError = err;
          } else if (err instanceof Error && (err.name === 'AbortError' || /abort|timed out|timeout/i.test(err.message))) {
            lastError = new ImageHostingError(
              'TIMEOUT',
              `Upload gambar ke image hosting melewati batas waktu (${this.state.timeoutMs} ms).`
            );
          } else {
            const msg = err instanceof Error ? err.message : 'Koneksi jaringan terputus';
            lastError = new ImageHostingError(
              'NETWORK_ERROR',
              `Gagal menghubungi server image hosting: ${this.redactSecret(msg, keyInfo.key)}`
            );
          }

          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, this.retryBackoffMs * attempt));
            continue;
          }
          throw lastError;
        }
      }

      throw lastError ?? new ImageHostingError('NETWORK_ERROR', 'Upload gambar ke image hosting gagal.');
    })();

    if (!options?.forceReupload) {
      this.inFlightUploads.set(dedupKey, uploadTask);
    }
    try {
      return await uploadTask;
    } finally {
      this.inFlightUploads.delete(dedupKey);
    }
  }

  async verifyHostedUrlAccessible(
    rawUrl: string,
    timeoutMs = 8_000
  ): Promise<{
    accessible: boolean;
    httpStatus: number | null;
    contentType: string | null;
    error: string | null;
  }> {
    let parsed: URL;
    try {
      const normalized = this.allowLoopbackForTests
        ? String(rawUrl ?? '').trim()
        : await validateSafeExternalUrl(rawUrl);
      parsed = new URL(normalized);
      if (!this.allowLoopbackForTests && isUnsafePrivateLiteralHostname(parsed.hostname)) {
        return {
          accessible: false,
          httpStatus: null,
          contentType: null,
          error: 'Hostname target tidak diizinkan (SSRF guard).',
        };
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return {
          accessible: false,
          httpStatus: null,
          contentType: null,
          error: 'Protokol URL harus http atau https.',
        };
      }
    } catch (err) {
      return {
        accessible: false,
        httpStatus: null,
        contentType: null,
        error: err instanceof Error ? err.message : 'URL tidak valid.',
      };
    }

    const runProbe = async (method: 'HEAD' | 'GET') => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.max(1500, Math.min(15_000, timeoutMs)));
      try {
        const resp = await this.fetchImpl(parsed.toString(), {
          method,
          signal: controller.signal,
          headers:
            method === 'GET'
              ? { Range: 'bytes=0-1024', Accept: 'image/*,*/*;q=0.8' }
              : { Accept: 'image/*,*/*;q=0.8' },
        });
        const ct = resp.headers.get('content-type');
        return {
          ok: resp.ok || resp.status === 206,
          status: resp.status,
          contentType: ct ? ct.split(';')[0].trim() : null,
          error: resp.ok || resp.status === 206 ? null : `HTTP ${resp.status}`,
        };
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      const head = await runProbe('HEAD');
      if (head.ok) {
        return {
          accessible: true,
          httpStatus: head.status,
          contentType: head.contentType,
          error: null,
        };
      }
      if (head.status === 405 || head.status === 403 || head.status === 501) {
        const get = await runProbe('GET');
        return {
          accessible: get.ok,
          httpStatus: get.status,
          contentType: get.contentType,
          error: get.error,
        };
      }
      return {
        accessible: false,
        httpStatus: head.status,
        contentType: head.contentType,
        error: head.error,
      };
    } catch (err) {
      return {
        accessible: false,
        httpStatus: null,
        contentType: null,
        error: err instanceof Error ? err.message : 'Gagal menghubungi URL gambar.',
      };
    }
  }
}
