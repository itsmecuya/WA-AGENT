import fs from 'node:fs';
import path from 'node:path';
import readXlsxFile, { InvalidSpreadsheetError } from 'read-excel-file/universal-single-thread';
import QRCode from 'qrcode';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { downloadMediaMessage, extractMessageContent, getContentType, type WAMessage, type WASocket } from '@whiskeysockets/baileys';
import pino from 'pino';
import { resolveSafeSubpath } from './configManager.ts';
import { renderDocxToPdfBuffer } from './docxPdfRenderer.ts';
import {
  ImageHostingError,
  ImageHostingService,
  formatMediaBytes,
  inspectMediaBuffer,
  type ImageHostingServiceOptions,
  type MediaInspectionResult,
} from './imageHostingService.ts';
import type { StructuredBotLogger } from './logger.ts';
import { checkBinaryAvailable } from './mediaEngine.ts';
import {
  compositeQrLogoViaHost,
  convertImageViaHost,
  runMediaCommand,
} from './nativeCommandRunner.ts';
import type { SecretCrypto } from './secretCrypto.ts';
import {
  isBaileysMediaPayload,
  prepareBaileysMediaTempEnvironment,
  prepareMediaDownloadTempEnvironment,
  registerTempFallbackRoot,
  TempDirectoryError,
  withScopedBaileysTempWorkspace,
  withTempWorkspace,
} from './tempDirectoryManager.ts';
import { formatIndonesianDateTime } from './timeFormat.ts';
import type {
  BotActivityStats,
  ImageHostingProviderId,
  ImageHostingPublicSettings,
  PdfGenerationRecord,
  QrGenerationRecord,
} from './types.ts';

const MAX_PDF_IMAGES = 30;
const MAX_PDF_TOTAL_BYTES = 25 * 1024 * 1024;
const MAX_DOC_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 1000;
const MAX_ZIP_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;

function sanitizeWinAnsiText(raw: string): string {
  return String(raw ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7e\u00c0-\u00ff\n]/g, ' ');
}

export function inspectZipSafety(
  buf: Buffer,
  maxEntries = MAX_ZIP_ENTRIES,
  maxUncompressedBytes = MAX_ZIP_UNCOMPRESSED_BYTES
): { entryCount: number; totalUncompressedBytes: number } {
  if (buf.length < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error('File bukan arsip OOXML/ZIP yang valid (magic header PK tidak ditemukan).');
  }
  const minScan = Math.max(0, buf.length - 65558);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minScan; i -= 1) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Struktur arsip ZIP dokumen tidak valid (EOCD tidak ditemukan).');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (totalEntries > maxEntries) {
    throw new Error(`Dokumen ditolak: jumlah entry ZIP (${totalEntries}) melebihi batas aman ${maxEntries}.`);
  }
  if (cdOffset + cdSize > buf.length) {
    throw new Error('Struktur direktori pusat arsip ZIP dokumen rusak.');
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let count = 0;
  while (cursor + 46 <= cdOffset + cdSize && cursor + 46 <= buf.length) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) break;
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const fileNameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const nameStart = cursor + 46;
    const nameEnd = Math.min(buf.length, nameStart + fileNameLen);
    const entryName = buf.subarray(nameStart, nameEnd).toString('utf8');
    if (entryName.includes('..') || entryName.startsWith('/')) {
      throw new Error(`Dokumen ditolak: nama entry ZIP mencurigakan (${entryName}).`);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > maxUncompressedBytes) {
      throw new Error(
        `Dokumen ditolak (proteksi ZIP bomb): ukuran ekstrak melebihi ${Math.round(
          maxUncompressedBytes / (1024 * 1024)
        )} MB.`
      );
    }
    count += 1;
    if (count > maxEntries) {
      throw new Error(`Dokumen ditolak: jumlah entry ZIP melebihi batas aman ${maxEntries}.`);
    }
    cursor = nameStart + fileNameLen + extraLen + commentLen;
  }

  return { entryCount: count, totalUncompressedBytes: totalUncompressed };
}

function detectOfficeDocumentFormat(
  fileName: string,
  mimeType: string,
  buf: Buffer
): 'DOCX' | 'XLSX' | 'XLS' | 'DOC' | 'TXT' | 'CSV' | 'MD' {
  const ext = path.extname(fileName || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (
    ext === '.pdf' ||
    mime === 'application/pdf' ||
    (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-')
  ) {
    throw new Error('File tersebut sudah berformat PDF.');
  }
  if (ext === '.docx' || mime.includes('wordprocessingml')) return 'DOCX';
  if (ext === '.xlsx' || mime.includes('spreadsheetml')) return 'XLSX';
  if (ext === '.xls' || mime.includes('ms-excel')) return 'XLS';
  if (ext === '.doc' || mime.includes('msword')) return 'DOC';
  if (ext === '.csv' || mime.includes('text/csv')) return 'CSV';
  if (ext === '.md' || mime.includes('text/markdown')) return 'MD';
  if (ext === '.txt' || mime.startsWith('text/plain')) return 'TXT';
  const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b;
  if (isZip) {
    const strProbe = buf.subarray(0, Math.min(buf.length, 4096)).toString('latin1');
    if (strProbe.includes('word/')) return 'DOCX';
    if (strProbe.includes('xl/')) return 'XLSX';
  }
  throw new Error(
    'Format dokumen tidak didukung. Gunakan file .docx, .xlsx, .xls, .txt, .csv, .md, atau foto/gambar.'
  );
}

function decodeBase64Payload(raw: string): Buffer {
  const trimmed = String(raw || '').trim();
  const clean = trimmed.replace(/^data:[^;]+;base64,/i, '');
  return Buffer.from(clean, 'base64');
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  const clean = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : fallback;
}

function sanitizeFileSlug(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return cleaned.slice(0, 64) || fallback;
}

function extFromMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('ogg') || lower.includes('opus')) return 'ogg';
  if (lower.includes('mp3') || lower.includes('mpeg')) return 'mp3';
  if (lower.includes('pdf')) return 'pdf';
  return 'bin';
}

function isPngBytes(buf: Buffer): boolean {
  return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}

function isJpegBytes(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

async function normalizeImageToPngOrJpg(
  buf: Buffer,
  forcePng = false,
  botId?: string
): Promise<{ buf: Buffer; kind: 'png' | 'jpg' }> {
  if (!forcePng) {
    if (isPngBytes(buf)) return { buf, kind: 'png' };
    if (isJpegBytes(buf)) return { buf, kind: 'jpg' };
  }

  return await withTempWorkspace(
    { feature: 'pdf-image-normalize', prefix: 'cuyara-pdf-img-', botId },
    async ({ path: workDir }) => {
      const inPath = path.join(workDir, 'input.img');
      const outPath = path.join(workDir, 'converted.png');
      fs.writeFileSync(inPath, buf);
      let converted = await convertImageViaHost({
        inputPath: inPath,
        outputPath: outPath,
        format: 'png',
      }).catch(() => false);
      if (!converted && checkBinaryAvailable('convert')) {
        try {
          await runMediaCommand('convert', [`${inPath}[0]`, '-colorspace', 'sRGB', outPath], {
            timeoutMs: 15_000,
          });
          converted = fs.existsSync(outPath) && fs.statSync(outPath).size > 0;
        } catch {
          converted = false;
        }
      }
      if (!converted && checkBinaryAvailable('ffmpeg')) {
        try {
          await runMediaCommand('ffmpeg', ['-y', '-i', inPath, '-frames:v', '1', outPath], {
            timeoutMs: 15_000,
          });
          converted = fs.existsSync(outPath) && fs.statSync(outPath).size > 0;
        } catch {
          converted = false;
        }
      }
      if (!converted || !fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
        throw new Error('Gambar rusak atau format gambar tidak dapat dikonversi ke PNG.');
      }
      return { buf: fs.readFileSync(outPath), kind: 'png' };
    }
  );
}

interface QrMediaFileEntry {
  fileName: string;
  mimeType: string;
  relPath: string;
  createdAtMs?: number;
  qrRecordId?: string;
}

interface PersistedQrPdfIndex {
  qrRecords: QrGenerationRecord[];
  pdfRecords: PdfGenerationRecord[];
  qrMediaFiles: Record<string, QrMediaFileEntry>;
}

export interface QrPdfPluginCallbacks {
  botId?: string;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  secretCrypto?: SecretCrypto;
  hostingService?: ImageHostingService;
  hostingServiceOptions?: ImageHostingServiceOptions;
  maxQrRecords?: number;
  maxPdfRecords?: number;
  maxQrMediaFiles?: number;
  maxPreservedMediaFiles?: number;
}

export class QrPdfPlugin {
  private readonly rootDir: string;
  private readonly indexPath: string;
  private readonly qrOutputDir: string;
  private readonly qrMediaDir: string;
  private readonly qrPreservedDir: string;
  private readonly pdfOutputDir: string;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: QrPdfPluginCallbacks;
  private readonly hostingService: ImageHostingService;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private readonly maxQrRecords: number;
  private readonly maxPdfRecords: number;
  private readonly maxQrMediaFiles: number;
  private readonly maxPreservedMediaFiles: number;
  private fileSeq = 0;

  private qrRecords: QrGenerationRecord[] = [];
  private pdfRecords: PdfGenerationRecord[] = [];
  private qrMediaFiles: Record<string, QrMediaFileEntry> = {};

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    callbacks: QrPdfPluginCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    this.rootDir = resolvedRoot;
    fs.mkdirSync(resolvedRoot, { recursive: true });
    registerTempFallbackRoot(resolvedRoot);
    this.indexPath = resolveSafeSubpath(resolvedRoot, 'qr_pdf_index.json');
    this.qrOutputDir = resolveSafeSubpath(resolvedRoot, 'qr_output');
    this.qrMediaDir = resolveSafeSubpath(resolvedRoot, 'qr_media');
    this.qrPreservedDir = resolveSafeSubpath(resolvedRoot, 'qr_preserved_media');
    this.pdfOutputDir = resolveSafeSubpath(resolvedRoot, 'pdf_output');
    fs.mkdirSync(this.qrOutputDir, { recursive: true });
    fs.mkdirSync(this.qrMediaDir, { recursive: true });
    fs.mkdirSync(this.qrPreservedDir, { recursive: true });
    fs.mkdirSync(this.pdfOutputDir, { recursive: true });
    this.logger = logger;
    this.callbacks = callbacks;
    this.maxQrRecords = Math.max(1, Math.min(500, Math.floor(Number(callbacks.maxQrRecords ?? 100))));
    this.maxPdfRecords = Math.max(1, Math.min(500, Math.floor(Number(callbacks.maxPdfRecords ?? 100))));
    this.maxQrMediaFiles = Math.max(1, Math.min(500, Math.floor(Number(callbacks.maxQrMediaFiles ?? 100))));
    this.maxPreservedMediaFiles = Math.max(
      1,
      Math.min(500, Math.floor(Number(callbacks.maxPreservedMediaFiles ?? 100)))
    );
    this.hostingService =
      callbacks.hostingService ??
      new ImageHostingService(resolvedRoot, logger, {
        crypto: callbacks.secretCrypto,
        ...callbacks.hostingServiceOptions,
      });
    this.loadIndex();
    this.enforceDiskEviction();
  }

  getHostingService(): ImageHostingService {
    return this.hostingService;
  }

  getHostingSettings(): ImageHostingPublicSettings {
    return this.hostingService.getPublicSettings();
  }

  async updateHostingSettings(input: {
    provider?: ImageHostingProviderId;
    uploadUrl?: string;
    fieldName?: string;
    authHeaderName?: string;
    apiKey?: string;
    timeoutMs?: number;
    maxRetries?: number;
    maxFileSizeBytes?: number;
  }): Promise<ImageHostingPublicSettings> {
    return this.hostingService.updateSettings(input);
  }

  clearHostingCache(): number {
    return this.hostingService.clearUploadCache();
  }

  deleteHostingApiKey(): ImageHostingPublicSettings {
    return this.hostingService.deleteApiKey();
  }

  inspectMediaFile(
    rawBuf: Buffer,
    fileName?: string,
    mimeType?: string
  ): MediaInspectionResult {
    return inspectMediaBuffer(rawBuf, fileName, mimeType);
  }

  private loadIndex(): void {
    if (!fs.existsSync(this.indexPath)) {
      this.saveIndex();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.indexPath, 'utf8')) as Partial<PersistedQrPdfIndex>;
      this.qrRecords = Array.isArray(parsed.qrRecords) ? parsed.qrRecords.slice(0, this.maxQrRecords) : [];
      this.pdfRecords = Array.isArray(parsed.pdfRecords) ? parsed.pdfRecords.slice(0, this.maxPdfRecords) : [];
      this.qrMediaFiles =
        parsed.qrMediaFiles && typeof parsed.qrMediaFiles === 'object' ? { ...parsed.qrMediaFiles } : {};
    } catch {
      try {
        const backupName = `qr_pdf_index.corrupt.${Date.now()}.json`;
        const backupPath = resolveSafeSubpath(this.rootDir, backupName);
        fs.renameSync(this.indexPath, backupPath);
        this.logger.push('WARN', 'QR_PDF', `Indeks QR/PDF korup dipulihkan & dicadangkan ke ${backupName}.`);
      } catch {
        // Best-effort backup
      }
      this.qrRecords = [];
      this.pdfRecords = [];
      this.qrMediaFiles = {};
      this.saveIndex();
    }
  }

  private safeUnlinkInDir(baseDir: string, fileName: string): void {
    if (!fileName) return;
    try {
      const abs = resolveSafeSubpath(baseDir, path.basename(fileName));
      if (fs.existsSync(abs)) {
        fs.unlinkSync(abs);
      }
    } catch {
      // Ignore best-effort cleanup
    }
  }

  private listFilesNewestFirst(dirPath: string): string[] {
    if (!fs.existsSync(dirPath)) return [];
    try {
      return fs
        .readdirSync(dirPath, { withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => {
          const abs = path.join(dirPath, d.name);
          let mtimeMs = 0;
          try {
            mtimeMs = fs.statSync(abs).mtimeMs;
          } catch {
            mtimeMs = 0;
          }
          return { name: d.name, mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name))
        .map((entry) => entry.name);
    } catch {
      return [];
    }
  }

  private pruneDirectoryToAllowedOrCap(
    dirPath: string,
    allowedFiles: Set<string>,
    maxFiles: number
  ): void {
    const ordered = this.listFilesNewestFirst(dirPath);
    const keep = new Set<string>();
    for (const file of ordered) {
      if (allowedFiles.has(file) && keep.size < maxFiles) {
        keep.add(file);
      }
    }
    for (const file of ordered) {
      if (!keep.has(file)) {
        this.safeUnlinkInDir(dirPath, file);
      }
    }
  }

  private enforceDiskEviction(): void {
    // 1. qr_output/ bounded by maxQrRecords & referenced active records
    if (this.qrRecords.length > this.maxQrRecords) {
      const evictedQr = this.qrRecords.slice(this.maxQrRecords);
      this.qrRecords = this.qrRecords.slice(0, this.maxQrRecords);
      for (const rec of evictedQr) {
        if (rec?.fileName) this.safeUnlinkInDir(this.qrOutputDir, rec.fileName);
      }
    }
    const activeQrIds = new Set(this.qrRecords.map((r) => r.id));
    const activeQrFiles = new Set(this.qrRecords.map((r) => r.fileName).filter(Boolean));
    this.pruneDirectoryToAllowedOrCap(this.qrOutputDir, activeQrFiles, this.maxQrRecords);

    // 2. pdf_output/ bounded by maxPdfRecords & referenced active records
    if (this.pdfRecords.length > this.maxPdfRecords) {
      const evictedPdf = this.pdfRecords.slice(this.maxPdfRecords);
      this.pdfRecords = this.pdfRecords.slice(0, this.maxPdfRecords);
      for (const rec of evictedPdf) {
        if (rec?.fileName) this.safeUnlinkInDir(this.pdfOutputDir, rec.fileName);
      }
    }
    const activePdfFiles = new Set(this.pdfRecords.map((r) => r.fileName).filter(Boolean));
    this.pruneDirectoryToAllowedOrCap(this.pdfOutputDir, activePdfFiles, this.maxPdfRecords);

    // 3. qr_media/ bounded by maxQrMediaFiles while preserving entries referenced by active qrRecords
    const mediaEntries = Object.entries(this.qrMediaFiles).map(([id, meta], idx) => ({
      id,
      meta,
      referenced: Boolean(meta.qrRecordId && activeQrIds.has(meta.qrRecordId)),
      createdAtMs: Number(meta.createdAtMs ?? 0),
      order: idx,
    }));
    mediaEntries.sort((a, b) => {
      if (a.referenced !== b.referenced) return a.referenced ? -1 : 1;
      if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return b.order - a.order;
    });
    const keptMediaEntries = mediaEntries.slice(0, this.maxQrMediaFiles);
    const evictedMediaEntries = mediaEntries.slice(this.maxQrMediaFiles);
    const nextQrMediaFiles: Record<string, QrMediaFileEntry> = {};
    const activeMediaRelPaths = new Set<string>();
    for (const item of keptMediaEntries) {
      nextQrMediaFiles[item.id] = item.meta;
      if (item.meta.relPath) activeMediaRelPaths.add(path.basename(item.meta.relPath));
    }
    for (const evicted of evictedMediaEntries) {
      if (evicted.meta?.relPath && !activeMediaRelPaths.has(evicted.meta.relPath)) {
        this.safeUnlinkInDir(this.qrMediaDir, evicted.meta.relPath);
      }
    }
    this.qrMediaFiles = nextQrMediaFiles;
    this.pruneDirectoryToAllowedOrCap(this.qrMediaDir, activeMediaRelPaths, this.maxQrMediaFiles);

    // 4. qr_preserved_media/ bounded newest-first by maxPreservedMediaFiles
    const orderedPreserved = this.listFilesNewestFirst(this.qrPreservedDir);
    for (const file of orderedPreserved.slice(this.maxPreservedMediaFiles)) {
      this.safeUnlinkInDir(this.qrPreservedDir, file);
    }
  }

  private saveIndex(): void {
    this.enforceDiskEviction();
    fs.mkdirSync(path.dirname(this.indexPath), { recursive: true });
    const tmp = `${this.indexPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify(
        {
          qrRecords: this.qrRecords.slice(0, this.maxQrRecords),
          pdfRecords: this.pdfRecords.slice(0, this.maxPdfRecords),
          qrMediaFiles: this.qrMediaFiles,
        },
        null,
        2
      ),
      'utf8'
    );
    fs.renameSync(tmp, this.indexPath);
  }

  getSnapshot(): { qrRecords: QrGenerationRecord[]; pdfRecords: PdfGenerationRecord[] } {
    return {
      qrRecords: this.qrRecords.map((r) => ({ ...r })),
      pdfRecords: this.pdfRecords.map((r) => ({ ...r })),
    };
  }

  async generateQrFromText(input: {
    content: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    logoBase64?: string;
    kind?: 'TEXT' | 'MEDIA_URL';
    targetUrl?: string;
    originalFileName?: string;
    detectedFormat?: string;
    detectedMimeType?: string;
    mediaSizeBytes?: number;
    mediaSizeLabel?: string;
    hostingProvider?: string;
    hostedUrl?: string;
    hostedFileId?: string;
    deduplicated?: boolean;
    uploadStatus?: 'UPLOADED' | 'DEDUPLICATED' | 'FAILED' | 'NOT_APPLICABLE';
    qrGenerationStatus?: 'GENERATED' | 'FAILED';
  }): Promise<{ record: QrGenerationRecord; buffer: Buffer }> {
    const content = String(input.content ?? '').trim();
    if (!content) {
      throw new Error('Konten teks atau URL untuk QR Code wajib diisi.');
    }
    if (content.length > 2048) {
      throw new Error('Konten QR terlalu panjang (maks 2048 karakter).');
    }

    const widthPx = Math.min(1200, Math.max(200, Math.floor(Number(input.widthPx ?? 512))));
    const fgColor = sanitizeHexColor(input.fgColor, '#09090B');
    const bgColor = sanitizeHexColor(input.bgColor, '#FFFFFF');
    const format = input.format === 'jpeg' ? 'jpeg' : 'png';

    let buffer: Buffer = await QRCode.toBuffer(content, {
      type: 'png',
      width: widthPx,
      margin: 2,
      errorCorrectionLevel: input.logoBase64 ? 'H' : 'M',
      color: { dark: fgColor, light: bgColor },
    });

    if (input.logoBase64) {
      try {
        buffer = await withTempWorkspace(
          { feature: 'qr-logo-composite', prefix: 'cuyara-qr-logo-', botId: this.callbacks.botId },
          async ({ path: workDir }) => {
            const qrPath = path.join(workDir, 'qr.png');
            const logoPath = path.join(workDir, 'logo.png');
            const outPath = path.join(workDir, format === 'jpeg' ? 'out.jpg' : 'out.png');
            fs.writeFileSync(qrPath, buffer);
            fs.writeFileSync(logoPath, Buffer.from(input.logoBase64!, 'base64'));
            const logoSize = Math.max(48, Math.round(widthPx * 0.2));
            const compositedByHost = await compositeQrLogoViaHost({
              qrPath,
              logoPath,
              outPath,
              logoSize,
              format,
            }).catch(() => false);
            if (!compositedByHost) {
              await runMediaCommand(
                'convert',
                [
                  qrPath,
                  '(',
                  logoPath,
                  '-resize',
                  `${logoSize}x${logoSize}`,
                  ')',
                  '-gravity',
                  'center',
                  '-composite',
                  outPath,
                ],
                { timeoutMs: 15_000 }
              );
            }
            return fs.readFileSync(outPath);
          }
        );
      } catch (err) {
        if (err instanceof TempDirectoryError) {
          throw err;
        }
        // Fallback silently to clean QR without logo if composite fails
      }
    } else if (format === 'jpeg') {
      try {
        buffer = await withTempWorkspace(
          { feature: 'qr-jpeg-convert', prefix: 'cuyara-qr-jpg-', botId: this.callbacks.botId },
          async ({ path: workDir }) => {
            const pngPath = path.join(workDir, 'qr.png');
            const jpgPath = path.join(workDir, 'qr.jpg');
            fs.writeFileSync(pngPath, buffer);
            const convertedByHost = await convertImageViaHost({
              inputPath: pngPath,
              outputPath: jpgPath,
              format: 'jpeg',
              quality: 92,
            }).catch(() => false);
            if (!convertedByHost) {
              await runMediaCommand('convert', [pngPath, '-quality', '92', jpgPath], {
                timeoutMs: 10_000,
              });
            }
            return fs.readFileSync(jpgPath);
          }
        );
      } catch (err) {
        if (err instanceof TempDirectoryError) {
          throw err;
        }
        // Keep PNG if conversion unavailable
      }
    }

    const id = `qr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const fileName = `${id}.${format === 'jpeg' && isJpegBytes(buffer) ? 'jpg' : 'png'}`;
    const mimeType = fileName.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
    const absPath = resolveSafeSubpath(this.qrOutputDir, fileName);
    fs.writeFileSync(absPath, buffer);

    const record: QrGenerationRecord = {
      id,
      kind: input.kind ?? 'TEXT',
      contentPreview: content.slice(0, 120),
      targetUrl: input.targetUrl,
      fileName,
      mimeType,
      sizeLabel: formatBytes(buffer.length),
      fgColor,
      bgColor,
      widthPx,
      createdAtMs: Date.now(),
      downloadUrl: `/api/bot/qr/${encodeURIComponent(id)}/file`,
      originalFileName: input.originalFileName,
      detectedFormat: input.detectedFormat,
      detectedMimeType: input.detectedMimeType,
      mediaSizeBytes: input.mediaSizeBytes,
      mediaSizeLabel: input.mediaSizeLabel,
      hostingProvider: input.hostingProvider,
      hostedUrl: input.hostedUrl,
      hostedFileId: input.hostedFileId,
      deduplicated: input.deduplicated,
      uploadStatus: input.uploadStatus ?? 'NOT_APPLICABLE',
      qrGenerationStatus: input.qrGenerationStatus ?? 'GENERATED',
    };

    this.qrRecords = [record, ...this.qrRecords];
    this.saveIndex();
    this.callbacks.patchStats((prev) => ({
      ...prev,
      qrGenerated: (prev.qrGenerated ?? 0) + 1,
    }));
    this.logger.push('SUCCESS', 'QR_PDF', `QR Code dibuat (${record.kind}, ${record.sizeLabel}).`);
    return { record, buffer };
  }

  private preserveFailedMediaFile(
    rawBuf: Buffer,
    fileName: string,
    canonicalExt: string
  ): string | null {
    try {
      const safeExt = canonicalExt.replace(/[^a-z0-9]/gi, '').slice(0, 10) || 'bin';
      const slug = sanitizeFileSlug(path.basename(fileName || 'media').replace(/\.[^.]+$/, ''), 'media');
      this.fileSeq += 1;
      const preservedName = `preserved_${Date.now().toString(36)}_${String(this.fileSeq).padStart(4, '0')}_${slug}.${safeExt}`;
      const preservedPath = resolveSafeSubpath(this.qrPreservedDir, preservedName);
      fs.writeFileSync(preservedPath, rawBuf);
      this.enforceDiskEviction();
      return preservedPath;
    } catch {
      return null;
    }
  }

  async generateQrForMedia(input: {
    fileName: string;
    mimeType: string;
    mediaBase64?: string;
    mediaBuffer?: Buffer;
    publicBaseUrl?: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    forceReupload?: boolean;
  }): Promise<{
    record: QrGenerationRecord;
    buffer: Buffer;
    mediaUrl: string;
    inspection: MediaInspectionResult;
  }> {
    const rawBuf = input.mediaBuffer ?? decodeBase64Payload(input.mediaBase64 ?? '');
    if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
      throw new ImageHostingError('EMPTY_MEDIA', 'Data media kosong (0 bytes).');
    }

    const inspection = inspectMediaBuffer(rawBuf, input.fileName, input.mimeType);
    if (inspection.status === 'UNSUPPORTED_TYPE') {
      throw new ImageHostingError(
        'UNSUPPORTED_MEDIA_TYPE',
        inspection.reason || 'Format file bukan gambar yang didukung untuk QR Media.'
      );
    }
    if (inspection.status === 'CORRUPTED_IMAGE' || !inspection.isImage) {
      throw new ImageHostingError(
        'CORRUPTED_IMAGE',
        inspection.reason || 'File gambar rusak atau gagal validasi struktur.'
      );
    }

    const settings = this.hostingService.getPublicSettings();
    if (rawBuf.length > settings.maxFileSizeBytes) {
      throw new ImageHostingError(
        'FILE_TOO_LARGE',
        `Ukuran gambar (${inspection.sizeLabel}) melebihi batas maksimal ${formatMediaBytes(
          settings.maxFileSizeBytes
        )}.`
      );
    }

    let uploadRes;
    try {
      uploadRes = await this.hostingService.uploadImage(rawBuf, {
        fileName: input.fileName,
        mimeType: input.mimeType,
        forceReupload: input.forceReupload,
      });
    } catch (err) {
      const preservedPath = this.preserveFailedMediaFile(
        rawBuf,
        input.fileName,
        inspection.canonicalExt
      );
      const baseMsg = err instanceof Error ? err.message : 'Upload ke image hosting gagal.';
      this.logger.push(
        'ERROR',
        'QR_PDF',
        `Upload QR Media gagal (${baseMsg}).${preservedPath ? ` Media asli diamankan di ${path.basename(preservedPath)}.` : ''}`
      );
      if (err instanceof ImageHostingError) {
        throw new ImageHostingError(
          err.code,
          `${err.message}${preservedPath ? ' Media asli tetap diamankan secara lokal.' : ''}`,
          err.statusCode
        );
      }
      throw new ImageHostingError(
        'NETWORK_ERROR',
        `${baseMsg}${preservedPath ? ' Media asli tetap diamankan secara lokal.' : ''}`
      );
    }

    const verifiedUrl = uploadRes.hostedUrl;
    const originalFileName =
      sanitizeFileSlug(
        input.fileName || `image.${inspection.canonicalExt}`,
        `image.${inspection.canonicalExt}`
      );

    // Keep local archival copy indexed alongside hosted URL
    this.fileSeq += 1;
    const mediaId = `qrm_${Date.now().toString(36)}_${String(this.fileSeq).padStart(4, '0')}_${Math.random().toString(36).slice(2, 6)}`;
    const relPath = `${mediaId}.${inspection.canonicalExt}`;
    const absPath = resolveSafeSubpath(this.qrMediaDir, relPath);
    fs.writeFileSync(absPath, rawBuf);
    const createdAtMs = Date.now() * 1000 + (this.fileSeq % 1000);
    this.qrMediaFiles[mediaId] = {
      fileName: originalFileName,
      mimeType: inspection.detectedMimeType,
      relPath,
      createdAtMs,
    };

    const qrRes = await this.generateQrFromText({
      content: verifiedUrl,
      widthPx: input.widthPx,
      fgColor: input.fgColor,
      bgColor: input.bgColor,
      format: input.format,
      kind: 'MEDIA_URL',
      targetUrl: verifiedUrl,
      originalFileName,
      detectedFormat: inspection.detectedFormat,
      detectedMimeType: inspection.detectedMimeType,
      mediaSizeBytes: inspection.sizeBytes,
      mediaSizeLabel: inspection.sizeLabel,
      hostingProvider: uploadRes.providerLabel,
      hostedUrl: verifiedUrl,
      hostedFileId: uploadRes.fileId,
      deduplicated: uploadRes.deduplicated,
      uploadStatus: uploadRes.uploadStatus,
      qrGenerationStatus: 'GENERATED',
    });

    if (this.qrMediaFiles[mediaId]) {
      this.qrMediaFiles[mediaId].qrRecordId = qrRes.record.id;
      this.saveIndex();
    }

    this.logger.push(
      'SUCCESS',
      'QR_PDF',
      `QR Media berhasil (${inspection.detectedFormat}, ${inspection.sizeLabel}, status=${uploadRes.uploadStatus}) -> ${verifiedUrl}`
    );

    return {
      ...qrRes,
      mediaUrl: verifiedUrl,
      inspection,
    };
  }

  getQrFile(id: string): { absPath: string; record: QrGenerationRecord } | null {
    const record = this.qrRecords.find((r) => r.id === id);
    if (!record) return null;
    const absPath = resolveSafeSubpath(this.qrOutputDir, record.fileName);
    if (!fs.existsSync(absPath)) return null;
    return { absPath, record };
  }

  getQrMediaFile(id: string): { absPath: string; fileName: string; mimeType: string } | null {
    const meta = this.qrMediaFiles[id];
    if (!meta) return null;
    const absPath = resolveSafeSubpath(this.qrMediaDir, meta.relPath);
    if (!fs.existsSync(absPath)) return null;
    return { absPath, fileName: meta.fileName, mimeType: meta.mimeType };
  }

  async generatePdfFromImages(input: {
    title?: string;
    images: Array<{ fileName?: string; mimeType?: string; dataBase64?: string; buffer?: Buffer }>;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }): Promise<{ record: PdfGenerationRecord; buffer: Buffer }> {
    if (!Array.isArray(input.images) || input.images.length === 0) {
      throw new Error('Minimal 1 gambar wajib dipilih untuk membuat PDF.');
    }
    if (input.images.length > MAX_PDF_IMAGES) {
      throw new Error(`Maksimal ${MAX_PDF_IMAGES} gambar per PDF.`);
    }

    const pageSizeKey = input.pageSize === 'LETTER' ? 'LETTER' : 'A4';
    const orientation = input.orientation === 'LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT';
    const marginPt = Math.min(72, Math.max(0, Math.floor(Number(input.marginPt ?? 24))));
    const rawTitle = String(input.title || 'CUYARA Document').trim();
    const slug = sanitizeFileSlug(rawTitle.replace(/\.pdf$/i, ''), 'cuyara_document');

    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(rawTitle);
    pdfDoc.setProducer('WA AGENT PDF Maker');
    pdfDoc.setCreator('WA AGENT');

    const baseDims = pageSizeKey === 'LETTER' ? PageSizes.Letter : PageSizes.A4;
    const pageWidth = orientation === 'LANDSCAPE' ? baseDims[1] : baseDims[0];
    const pageHeight = orientation === 'LANDSCAPE' ? baseDims[0] : baseDims[1];

    let totalInputBytes = 0;
    for (const img of input.images) {
      const rawBuf = img.buffer ?? (img.dataBase64 ? decodeBase64Payload(img.dataBase64) : null);
      if (!rawBuf || rawBuf.length === 0) continue;
      totalInputBytes += rawBuf.length;
      if (totalInputBytes > MAX_PDF_TOTAL_BYTES) {
        throw new Error('Total ukuran gambar melebihi batas 25 MB.');
      }

      let embedded;
      try {
        const normalized = await normalizeImageToPngOrJpg(rawBuf, false, this.callbacks.botId);
        embedded =
          normalized.kind === 'jpg'
            ? await pdfDoc.embedJpg(normalized.buf)
            : await pdfDoc.embedPng(normalized.buf);
      } catch {
        try {
          const reencoded = await normalizeImageToPngOrJpg(rawBuf, true, this.callbacks.botId);
          embedded = await pdfDoc.embedPng(reencoded.buf);
        } catch {
          throw new Error(
            `Gambar "${img.fileName || 'lampiran'}" rusak atau formatnya tidak didukung untuk PDF.`
          );
        }
      }

      const page = pdfDoc.addPage([pageWidth, pageHeight]);
      const availW = Math.max(40, pageWidth - marginPt * 2);
      const availH = Math.max(40, pageHeight - marginPt * 2);
      const scale = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      const x = (pageWidth - drawW) / 2;
      const y = (pageHeight - drawH) / 2;

      page.drawImage(embedded, { x, y, width: drawW, height: drawH });
    }

    if (pdfDoc.getPageCount() === 0) {
      throw new Error('Tidak ada gambar valid yang dapat dimasukkan ke PDF.');
    }

    const pdfBytes = await pdfDoc.save();
    const outBuf = Buffer.from(pdfBytes);
    if (outBuf.length < 32 || outBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('Gagal menghasilkan file PDF yang valid.');
    }
    const id = `pdf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const fileName = `${slug}_${id}.pdf`;
    const absPath = resolveSafeSubpath(this.pdfOutputDir, fileName);
    fs.writeFileSync(absPath, outBuf);

    const record: PdfGenerationRecord = {
      id,
      title: rawTitle,
      fileName,
      pageSize: pageSizeKey,
      orientation,
      marginPt,
      pageCount: pdfDoc.getPageCount(),
      sizeLabel: formatBytes(outBuf.length),
      createdAtMs: Date.now(),
      downloadUrl: `/api/bot/pdf/${encodeURIComponent(id)}/file`,
    };

    this.pdfRecords = [record, ...this.pdfRecords];
    this.saveIndex();
    this.callbacks.patchStats((prev) => ({
      ...prev,
      pdfGenerated: (prev.pdfGenerated ?? 0) + 1,
    }));
    this.logger.push(
      'SUCCESS',
      'QR_PDF',
      `PDF dibuat: ${fileName} (${record.pageCount} halaman, ${record.sizeLabel}).`
    );
    return { record, buffer: outBuf };
  }

  async generatePdfFromDocument(input: {
    fileName: string;
    mimeType?: string;
    buffer?: Buffer;
    dataBase64?: string;
    title?: string;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }): Promise<{ record: PdfGenerationRecord; buffer: Buffer; warnings: string[] }> {
    const rawBuf =
      input.buffer ?? (input.dataBase64 ? decodeBase64Payload(input.dataBase64) : null);
    if (!rawBuf || rawBuf.length === 0) {
      throw new Error('File dokumen tidak boleh kosong.');
    }
    if (rawBuf.length > MAX_DOC_UPLOAD_BYTES) {
      throw new Error(
        `Ukuran dokumen melebihi batas maksimal ${Math.round(MAX_DOC_UPLOAD_BYTES / (1024 * 1024))} MB.`
      );
    }

    const format = detectOfficeDocumentFormat(input.fileName || '', input.mimeType || '', rawBuf);
    if (format === 'DOCX' || format === 'XLSX') {
      inspectZipSafety(rawBuf);
    }

    const pageSizeKey = input.pageSize === 'LETTER' ? 'LETTER' : 'A4';
    const marginPt = Math.min(64, Math.max(18, Math.floor(Number(input.marginPt ?? 28))));
    const baseNameTitle = path.basename(input.fileName || 'dokumen').replace(/\.[^.]+$/, '');
    const rawTitle = String(input.title || baseNameTitle || 'CUYARA Document').trim();
    const slug = sanitizeFileSlug(rawTitle.replace(/\.pdf$/i, ''), 'cuyara_doc');

    let finalPdfBuf: Buffer | null = null;
    let finalOrientation: 'PORTRAIT' | 'LANDSCAPE' =
      input.orientation === 'LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT';
    let finalPageCount = 1;
    let docxWarnings: string[] = [];

    // 1. Dynamic LibreOffice soffice check (highest visual fidelity when installed on host)
    if ((format === 'DOCX' || format === 'XLSX' || format === 'XLS' || format === 'DOC') && checkBinaryAvailable('soffice')) {
      try {
        await withTempWorkspace(
          { feature: 'office-pdf-convert', prefix: 'cuyara-office-pdf-', botId: this.callbacks.botId },
          async ({ path: workDir }) => {
            const extLower = `.${format.toLowerCase()}`;
            const inPath = path.join(workDir, `input${extLower}`);
            fs.writeFileSync(inPath, rawBuf);
            await runMediaCommand(
              'soffice',
              ['--headless', '--convert-to', 'pdf', '--outdir', workDir, inPath],
              { timeoutMs: 30_000 }
            );
            const outPdfPath = path.join(workDir, 'input.pdf');
            if (fs.existsSync(outPdfPath) && fs.statSync(outPdfPath).size > 0) {
              finalPdfBuf = fs.readFileSync(outPdfPath);
              const loaded = await PDFDocument.load(finalPdfBuf);
              finalPageCount = Math.max(1, loaded.getPageCount());
            }
          }
        );
      } catch (err) {
        if (err instanceof TempDirectoryError) {
          throw err;
        }
        this.logger.push(
          'WARN',
          'QR_PDF',
          `Konversi LibreOffice soffice gagal (${err instanceof Error ? err.message : 'error'}), menggunakan pure-Node fallback.`
        );
      }
    }

    // 2. Pure-Node conversion (.docx via OOXML layout renderer + pdf-lib, .xlsx via read-excel-file + pdf-lib, .txt/.csv/.md via pdf-lib)
    if (!finalPdfBuf) {
      if (format === 'DOC') {
        throw new Error(
          'Konversi file .doc (Word biner 97-2003) membutuhkan LibreOffice headless (soffice) yang belum terpasang pada host ini. Simpan file sebagai .docx atau pasang LibreOffice.'
        );
      }
      if (format === 'XLS') {
        const isPkZip = rawBuf.length >= 4 && rawBuf[0] === 0x50 && rawBuf[1] === 0x4b;
        if (!isPkZip) {
          throw new Error(
            'Konversi file .xls (Excel biner 97-2003) membutuhkan LibreOffice headless (soffice) yang belum terpasang pada host ini. Simpan file sebagai .xlsx atau pasang LibreOffice.'
          );
        }
        inspectZipSafety(rawBuf);
      }

      if (format === 'DOCX') {
        let docxRendered;
        try {
          docxRendered = await renderDocxToPdfBuffer(rawBuf, {
            title: rawTitle,
            pageSize: pageSizeKey,
            orientation: input.orientation,
            marginPt,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err || '');
          if (/encrypted|password|decrypt/i.test(msg)) {
            throw new Error('Dokumen Word (.docx) terenkripsi password sehingga tidak dapat dikonversi.');
          }
          throw new Error(
            msg && /word\/document\.xml|OOXML|ZIP|kosong/i.test(msg)
              ? msg
              : 'Dokumen Word (.docx) rusak atau bukan file OOXML yang valid.'
          );
        }
        docxWarnings = docxRendered.warnings;
        for (const warnMsg of docxRendered.warnings) {
          this.logger.push('WARN', 'QR_PDF', warnMsg);
        }
        const diag = docxRendered.diagnostics;
        this.logger.push(
          'INFO',
          'QR_PDF',
          `DOCX OOXML render: font=${diag.fontMode} (${diag.embeddedFonts.length}), sec=${diag.sectionCount}, tbl=${diag.tableCount}, img=${diag.imageCount} (float=${diag.floatingImageCount}, crop=${diag.croppedImageCount}), math=${diag.mathCount}, warn=${docxRendered.warnings.length}.`
        );
        finalPdfBuf = docxRendered.pdfBuffer;
        finalPageCount = Math.max(1, docxRendered.pageCount);
        finalOrientation = docxRendered.orientation;
      } else if (format === 'TXT' || format === 'CSV' || format === 'MD') {
        const textRaw = sanitizeWinAnsiText(rawBuf.toString('utf8').replace(/\r\n/g, '\n'));
        if (!textRaw.trim()) {
          throw new Error('File teks kosong (tidak ada konten untuk dijadikan PDF).');
        }
        const pdfDoc = await PDFDocument.create();
        pdfDoc.setTitle(rawTitle);
        pdfDoc.setProducer('WA AGENT Document PDF Maker');
        pdfDoc.setCreator('WA AGENT');
        const fontBody = await pdfDoc.embedFont(
          format === 'CSV' ? StandardFonts.Courier : StandardFonts.Helvetica
        );
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const baseDims = pageSizeKey === 'LETTER' ? PageSizes.Letter : PageSizes.A4;
        const pageWidth = finalOrientation === 'LANDSCAPE' ? baseDims[1] : baseDims[0];
        const pageHeight = finalOrientation === 'LANDSCAPE' ? baseDims[0] : baseDims[1];
        const availW = Math.max(200, pageWidth - marginPt * 2);
        const fontSize = format === 'CSV' ? 9 : 10.5;
        const lineHeight = fontSize * 1.45;
        const headerBand = 28;
        const footerBand = 20;
        const linesPerPage = Math.max(
          8,
          Math.floor((pageHeight - marginPt * 2 - headerBand - footerBand) / lineHeight)
        );

        const wrappedLines: string[] = [];
        for (const paragraph of textRaw.split('\n')) {
          if (!paragraph) {
            wrappedLines.push('');
            continue;
          }
          let currentLine = '';
          const words = paragraph.split(/(\s+)/);
          for (const token of words) {
            const candidate = currentLine + token;
            if (fontBody.widthOfTextAtSize(candidate, fontSize) <= availW) {
              currentLine = candidate;
            } else if (currentLine.trim()) {
              wrappedLines.push(currentLine.trimEnd());
              currentLine = token.trimStart();
            } else {
              // Single ultra-long token: hard split
              let sliceBuf = '';
              for (const ch of token) {
                if (fontBody.widthOfTextAtSize(sliceBuf + ch, fontSize) > availW && sliceBuf) {
                  wrappedLines.push(sliceBuf);
                  sliceBuf = ch;
                } else {
                  sliceBuf += ch;
                }
              }
              currentLine = sliceBuf;
            }
          }
          if (currentLine) {
            wrappedLines.push(currentLine.trimEnd());
          }
        }

        for (let start = 0; start < wrappedLines.length; start += linesPerPage) {
          const chunk = wrappedLines.slice(start, start + linesPerPage);
          const page = pdfDoc.addPage([pageWidth, pageHeight]);
          const pageNum = pdfDoc.getPageCount();
          page.drawText(sanitizeWinAnsiText(`${rawTitle} (${format})`).slice(0, 95), {
            x: marginPt,
            y: pageHeight - marginPt - 10,
            size: 10.5,
            font: fontBold,
            color: rgb(0.08, 0.08, 0.12),
          });
          page.drawLine({
            start: { x: marginPt, y: pageHeight - marginPt - 16 },
            end: { x: pageWidth - marginPt, y: pageHeight - marginPt - 16 },
            thickness: 0.6,
            color: rgb(0.75, 0.75, 0.8),
          });
          let y = pageHeight - marginPt - headerBand;
          for (const line of chunk) {
            if (line) {
              page.drawText(line, {
                x: marginPt,
                y,
                size: fontSize,
                font: fontBody,
                color: rgb(0.1, 0.1, 0.14),
              });
            }
            y -= lineHeight;
          }
          page.drawText(`WA AGENT · ${format} -> PDF · Hal. ${pageNum}`, {
            x: marginPt,
            y: marginPt * 0.55,
            size: 8.5,
            font: fontBody,
            color: rgb(0.45, 0.45, 0.5),
          });
        }

        const pdfBytes = await pdfDoc.save();
        finalPdfBuf = Buffer.from(pdfBytes);
        finalPageCount = pdfDoc.getPageCount();
      } else {
        const pdfDoc = await PDFDocument.create();
        pdfDoc.setTitle(rawTitle);
        pdfDoc.setProducer('WA AGENT Document PDF Maker');
        pdfDoc.setCreator('WA AGENT');
        const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const baseDims = pageSizeKey === 'LETTER' ? PageSizes.Letter : PageSizes.A4;

        // XLSX multi-sheet table renderer using read-excel-file (bounded & CVE-free)
        const MAX_SPREADSHEET_SHEETS = 25;
        const MAX_SPREADSHEET_ROWS_PER_SHEET = 3000;
        const MAX_SPREADSHEET_COLS = 64;

        let rawSheets;
        try {
          if (rawBuf.length >= 8 && rawBuf[0] === 0xd0 && rawBuf[1] === 0xcf && rawBuf[2] === 0x11 && rawBuf[3] === 0xe0) {
            throw new Error('Encrypted or legacy binary OLE2 container.');
          }
          rawSheets = await readXlsxFile(rawBuf);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err || '');
          if (/password|encrypted/i.test(msg)) {
            throw new Error('File spreadsheet terenkripsi password sehingga tidak dapat dikonversi.');
          }
          if (err instanceof InvalidSpreadsheetError) {
            throw new Error('File spreadsheet (.xlsx) rusak atau formatnya tidak valid.');
          }
          throw new Error('File spreadsheet (.xlsx/.xls) rusak atau formatnya tidak valid.');
        }
        if (!Array.isArray(rawSheets) || rawSheets.length === 0) {
          throw new Error('Workbook spreadsheet tidak memiliki sheet.');
        }

        let maxColsOverall = 0;
        const parsedSheets: Array<{ sheetName: string; rows: string[][] }> = [];
        for (const sheetEntry of rawSheets.slice(0, MAX_SPREADSHEET_SHEETS)) {
          const sheetName = String(sheetEntry.sheet || 'Sheet').trim() || 'Sheet';
          const matrix = Array.isArray(sheetEntry.data) ? sheetEntry.data.slice(0, MAX_SPREADSHEET_ROWS_PER_SHEET) : [];
          const cleanRows = matrix
            .map((row) =>
              (Array.isArray(row) ? row.slice(0, MAX_SPREADSHEET_COLS) : []).map((cell) =>
                sanitizeWinAnsiText(
                  cell instanceof Date ? formatIndonesianDateTime(cell) : String(cell ?? '')
                ).trim()
              )
            )
            .filter((row) => row.some((c) => c.length > 0));
          if (cleanRows.length === 0) continue;
          const colsInSheet = cleanRows.reduce((m, r) => Math.max(m, r.length), 1);
          maxColsOverall = Math.max(maxColsOverall, colsInSheet);
          parsedSheets.push({ sheetName, rows: cleanRows });
        }

        if (parsedSheets.length === 0) {
          throw new Error('File spreadsheet kosong (tidak ada baris data pada semua sheet).');
        }

        if (!input.orientation && maxColsOverall > 5) {
          finalOrientation = 'LANDSCAPE';
        }
        const pageWidth = finalOrientation === 'LANDSCAPE' ? baseDims[1] : baseDims[0];
        const pageHeight = finalOrientation === 'LANDSCAPE' ? baseDims[0] : baseDims[1];
        const availW = Math.max(200, pageWidth - marginPt * 2);

        for (const { sheetName, rows } of parsedSheets) {
          const colCount = Math.max(1, rows.reduce((m, r) => Math.max(m, r.length), 1));
          const cellFontSize = colCount > 12 ? 6 : colCount > 9 ? 7 : colCount > 6 ? 8 : 9;
          const rowHeight = colCount > 12 ? 13.5 : colCount > 9 ? 15 : 18;
          const headerBand = 32;
          const footerBand = 20;
          const rowsPerPage = Math.max(
            6,
            Math.floor((pageHeight - marginPt * 2 - headerBand - footerBand) / rowHeight)
          );

          // Proportional column widths scaled to fit page width cleanly
          const rawWeights = Array.from({ length: colCount }, (_, colIdx) => {
            const maxChars = rows.slice(0, 120).reduce((mx, r) => {
              const len = (r[colIdx] || '').length;
              return Math.max(mx, len);
            }, 6);
            return Math.min(34, Math.max(6, maxChars));
          });
          const totalWeight = rawWeights.reduce((a, b) => a + b, 0) || colCount;
          const colWidths = rawWeights.map((w) => (w / totalWeight) * availW);

          for (let startRow = 0; startRow < rows.length; startRow += rowsPerPage) {
            const pageRows = rows.slice(startRow, startRow + rowsPerPage);
            const page = pdfDoc.addPage([pageWidth, pageHeight]);
            const pageNum = pdfDoc.getPageCount();

            page.drawText(
              sanitizeWinAnsiText(`${rawTitle} — Sheet: ${sheetName}`).slice(0, 95),
              {
                x: marginPt,
                y: pageHeight - marginPt - 12,
                size: 10.5,
                font: fontBold,
                color: rgb(0.08, 0.08, 0.1),
              }
            );
            page.drawLine({
              start: { x: marginPt, y: pageHeight - marginPt - 18 },
              end: { x: pageWidth - marginPt, y: pageHeight - marginPt - 18 },
              thickness: 0.7,
              color: rgb(0.75, 0.75, 0.8),
            });

            let y = pageHeight - marginPt - headerBand;
            for (let rIdx = 0; rIdx < pageRows.length; rIdx += 1) {
              const row = pageRows[rIdx];
              const isHeaderRow = startRow === 0 && rIdx === 0;
              const yBottom = y - rowHeight;

              if (isHeaderRow) {
                page.drawRectangle({
                  x: marginPt,
                  y: yBottom,
                  width: availW,
                  height: rowHeight,
                  color: rgb(0.91, 0.92, 0.96),
                });
              } else if (rIdx % 2 === 1) {
                page.drawRectangle({
                  x: marginPt,
                  y: yBottom,
                  width: availW,
                  height: rowHeight,
                  color: rgb(0.97, 0.97, 0.99),
                });
              }

              let x = marginPt;
              for (let c = 0; c < colCount; c += 1) {
                const colW = colWidths[c];
                const rawVal = row[c] || '';
                const maxCellWidth = Math.max(8, colW - 6);
                let display = rawVal;
                const fontToUse = isHeaderRow ? fontBold : fontRegular;
                if (fontToUse.widthOfTextAtSize(display, cellFontSize) > maxCellWidth) {
                  while (
                    display.length > 0 &&
                    fontToUse.widthOfTextAtSize(`${display}...`, cellFontSize) > maxCellWidth
                  ) {
                    display = display.slice(0, -1);
                  }
                  if (display.length > 0) {
                    display = `${display}...`;
                  } else {
                    const firstChar = rawVal.slice(0, 1);
                    display =
                      firstChar && fontToUse.widthOfTextAtSize(firstChar, cellFontSize) <= maxCellWidth
                        ? firstChar
                        : '';
                  }
                }
                if (display) {
                  page.drawText(display, {
                    x: x + 3,
                    y: yBottom + 4.5,
                    size: cellFontSize,
                    font: fontToUse,
                    color: rgb(0.1, 0.1, 0.14),
                  });
                }
                x += colW;
              }

              page.drawLine({
                start: { x: marginPt, y: yBottom },
                end: { x: pageWidth - marginPt, y: yBottom },
                thickness: 0.35,
                color: rgb(0.84, 0.85, 0.88),
              });
              y = yBottom;
            }

            page.drawText(
              `WA AGENT · Sheet "${sanitizeWinAnsiText(sheetName).slice(0, 32)}" · Hal. ${pageNum}`,
              {
                x: marginPt,
                y: marginPt * 0.55,
                size: 8.5,
                font: fontRegular,
                color: rgb(0.45, 0.45, 0.5),
              }
            );
          }
        }

        const pdfBytes = await pdfDoc.save();
        finalPdfBuf = Buffer.from(pdfBytes);
        finalPageCount = pdfDoc.getPageCount();
      }
    }

    if (!finalPdfBuf || finalPdfBuf.length < 32 || finalPdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('Hasil konversi dokumen bukan file PDF yang valid.');
    }

    const id = `pdf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const fileName = `${slug}_${id}.pdf`;
    const absPath = resolveSafeSubpath(this.pdfOutputDir, fileName);
    fs.writeFileSync(absPath, finalPdfBuf);

    const record: PdfGenerationRecord = {
      id,
      title: rawTitle,
      fileName,
      sourceFormat: format,
      pageSize: pageSizeKey,
      orientation: finalOrientation,
      marginPt,
      pageCount: finalPageCount,
      sizeLabel: formatBytes(finalPdfBuf.length),
      createdAtMs: Date.now(),
      downloadUrl: `/api/bot/pdf/${encodeURIComponent(id)}/file`,
    };

    this.pdfRecords = [record, ...this.pdfRecords];
    this.saveIndex();
    this.callbacks.patchStats((prev) => ({
      ...prev,
      pdfGenerated: (prev.pdfGenerated ?? 0) + 1,
    }));
    this.logger.push(
      'SUCCESS',
      'QR_PDF',
      `Dokumen ${format} dikonversi ke PDF: ${fileName} (${record.pageCount} halaman, ${record.sizeLabel}).`
    );
    return { record, buffer: finalPdfBuf, warnings: docxWarnings };
  }

  getPdfFile(id: string): { absPath: string; record: PdfGenerationRecord } | null {
    const record = this.pdfRecords.find((r) => r.id === id);
    if (!record) return null;
    const absPath = resolveSafeSubpath(this.pdfOutputDir, record.fileName);
    if (!fs.existsSync(absPath)) return null;
    return { absPath, record };
  }

  async handleWhatsAppQrPdfCommand(
    sock: WASocket,
    msg: WAMessage,
    commandName: string,
    argsText: string,
    publicBaseUrl: string
  ): Promise<boolean> {
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid) return false;

    const sendReply = async (content: Parameters<WASocket['sendMessage']>[1]) => {
      const sent = isBaileysMediaPayload(content)
        ? await withScopedBaileysTempWorkspace(
            { feature: 'qrpdf-media-upload', botId: this.callbacks.botId },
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
      if (cmd === 'qr') {
        const text = argsText.trim();
        if (!text) {
          await sendReply({ text: 'Contoh: #qr https://github.com/itsmecuya/CUYARA-Core atau #qr 6281234567890' });
          return true;
        }
        const normalizedContent = /^\+?\d{8,15}$/.test(text)
          ? `https://wa.me/${text.replace(/\D/g, '')}`
          : text;
        const { buffer, record } = await this.generateQrFromText({ content: normalizedContent });
        await sendReply({
          image: buffer,
          mimetype: record.mimeType,
          caption: `QR Code CUYARA (${record.sizeLabel}): ${normalizedContent.slice(0, 80)}`,
        });
        this.logger.push('SUCCESS', 'QR_PDF', `Balasan #qr (${record.sizeLabel}) terkirim ke WhatsApp.`);
        return true;
      }

      if (cmd === 'qrmedia') {
        const mediaTarget = this.extractReplyOrDirectMediaMsg(msg);
        if (!mediaTarget) {
          await sendReply({
            text: 'Kirim atau reply foto/gambar (JPG, PNG, WebP, GIF, BMP, AVIF) dengan perintah #qrmedia.',
          });
          return true;
        }
        const rawBuf = await withScopedBaileysTempWorkspace(
          { feature: 'qrmedia-download', botId: this.callbacks.botId },
          async () =>
            await downloadMediaMessage(
              mediaTarget.targetMsg,
              'buffer',
              {},
              { logger: this.baileysSilentLogger, reuploadRequest: sock.updateMediaMessage }
            )
        );
        if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
          throw new Error('Gagal mengunduh media untuk QR Media.');
        }
        const { buffer, record, mediaUrl, inspection } = await this.generateQrForMedia({
          fileName: mediaTarget.fileName,
          mimeType: mediaTarget.mimeType,
          mediaBuffer: rawBuf,
          publicBaseUrl,
        });
        const captionLines = [
          '✅ *CUYARA QR IMAGE HOSTING*',
          `• File Asli: ${record.originalFileName || mediaTarget.fileName}`,
          `• Format Terdeteksi: ${inspection.detectedFormat} (${inspection.detectedMimeType})`,
          `• Ukuran: ${inspection.sizeLabel}`,
          `• Provider Hosting: ${record.hostingProvider || 'Zass CDN'}`,
          `• Status Upload: ${record.uploadStatus || 'UPLOADED'} · QR: ${record.qrGenerationStatus || 'GENERATED'}`,
          `• URL Gambar: ${mediaUrl}`,
        ];
        await sendReply({
          image: buffer,
          mimetype: record.mimeType || 'image/png',
          caption: captionLines.join('\n'),
        });
        this.logger.push('SUCCESS', 'QR_PDF', `Balasan #qrmedia terkirim ke WhatsApp (${mediaUrl}).`);
        return true;
      }

      if (cmd === 'pdf' || cmd === 'topdf') {
        const mediaTarget = this.extractReplyOrDirectMediaMsg(msg);
        if (mediaTarget?.kind === 'PDF') {
          await sendReply({
            text: 'File tersebut sudah berformat PDF. Kirim atau reply foto, dokumen (.docx/.xlsx/.xls), atau file teks (.txt/.csv/.md) untuk dikonversi ke PDF.',
          });
          return true;
        }
        if (!mediaTarget || (mediaTarget.kind !== 'IMAGE' && mediaTarget.kind !== 'DOCUMENT')) {
          await sendReply({
            text: 'Kirim atau reply foto (termasuk foto sebagai dokumen) atau file (.docx / .xlsx / .xls / .txt / .csv / .md) dengan `#pdf nama_file` untuk mengonversinya menjadi PDF.',
          });
          return true;
        }
        const rawBuf = await withScopedBaileysTempWorkspace(
          { feature: 'pdf-media-download', botId: this.callbacks.botId },
          async () =>
            await downloadMediaMessage(
              mediaTarget.targetMsg,
              'buffer',
              {},
              { logger: this.baileysSilentLogger, reuploadRequest: sock.updateMediaMessage }
            )
        );
        if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
          throw new Error('Gagal mengunduh media/dokumen untuk konversi PDF.');
        }
        const title = argsText.trim() || (mediaTarget.kind === 'DOCUMENT' ? mediaTarget.fileName : 'CUYARA_Scan');
        const generated =
          mediaTarget.kind === 'DOCUMENT'
            ? await this.generatePdfFromDocument({
                fileName: mediaTarget.fileName,
                mimeType: mediaTarget.mimeType,
                buffer: rawBuf,
                title,
              })
            : {
                ...(await this.generatePdfFromImages({
                  title,
                  images: [{ fileName: mediaTarget.fileName, mimeType: mediaTarget.mimeType, buffer: rawBuf }],
                })),
                warnings: [] as string[],
              };
        const { buffer, record } = generated;
        const warnNote =
          generated.warnings && generated.warnings.length > 0
            ? `\nCatatan konversi: ${generated.warnings.slice(0, 2).join('; ')}`
            : '';
        await sendReply({
          document: buffer,
          fileName: record.fileName,
          mimetype: 'application/pdf',
          caption: `PDF siap (${record.pageCount} halaman · ${record.sizeLabel}).${warnNote}`,
        });
        this.logger.push('SUCCESS', 'QR_PDF', `Dokumen #pdf (${record.fileName}) terkirim ke WhatsApp.`);
        return true;
      }
    } catch (err) {
      const msgText = err instanceof Error ? err.message : 'Gagal memproses QR/PDF';
      this.logger.push('ERROR', 'QR_PDF', `Error #${cmd}: ${msgText}`);
      await sendReply({ text: `Gagal memproses #${cmd}: ${msgText}` }).catch(() => undefined);
      return true;
    }

    return false;
  }

  private extractReplyOrDirectMediaMsg(msg: WAMessage): {
    targetMsg: WAMessage;
    kind: 'IMAGE' | 'DOCUMENT' | 'PDF' | 'OTHER';
    fileName: string;
    mimeType: string;
  } | null {
    const NESTED_CONTAINER_KEYS = [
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

    const unwrapLayer = (rawMessage: WAMessage['message'] | null | undefined): Record<string, unknown> | null => {
      if (!rawMessage || typeof rawMessage !== 'object') return null;
      let current: unknown = extractMessageContent(rawMessage) ?? rawMessage;
      for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth += 1) {
        const obj = current as Record<string, unknown>;
        let nextLayer: WAMessage['message'] | null | undefined;
        for (const key of NESTED_CONTAINER_KEYS) {
          const candidate = obj[key];
          if (candidate && typeof candidate === 'object') {
            const inner = (candidate as { message?: WAMessage['message'] }).message;
            if (inner && typeof inner === 'object') {
              nextLayer = inner;
              break;
            }
          }
        }
        if (nextLayer) {
          current = extractMessageContent(nextLayer) ?? nextLayer;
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
    };

    const findQuotedCtx = (
      node: unknown,
      depth = 0
    ): { quotedMessage?: WAMessage['message']; stanzaId?: string; participant?: string } | null => {
      if (!node || typeof node !== 'object' || depth > 8) return null;
      const record = node as Record<string, unknown>;
      if (record.contextInfo && typeof record.contextInfo === 'object') {
        const ctx = record.contextInfo as {
          quotedMessage?: WAMessage['message'];
          stanzaId?: string;
          participant?: string;
        };
        if (ctx.quotedMessage && typeof ctx.quotedMessage === 'object') {
          return ctx;
        }
      }
      for (const [key, val] of Object.entries(record)) {
        if (key === 'quotedMessage' || key === 'contextInfo') continue;
        if (val && typeof val === 'object') {
          const found = findQuotedCtx(val, depth + 1);
          if (found) return found;
        }
      }
      return null;
    };

    const inspect = (unwrapped: Record<string, unknown>, targetMsg: WAMessage) => {
      const t = getContentType(unwrapped as Parameters<typeof getContentType>[0]);
      if ((t === 'imageMessage' && unwrapped.imageMessage) || unwrapped.imageMessage) {
        const img = unwrapped.imageMessage as { mimetype?: string };
        return {
          targetMsg,
          kind: 'IMAGE' as const,
          fileName: 'image.jpg',
          mimeType: img.mimetype || 'image/jpeg',
        };
      }
      if ((t === 'stickerMessage' && unwrapped.stickerMessage) || unwrapped.stickerMessage) {
        const stk = unwrapped.stickerMessage as { mimetype?: string };
        return {
          targetMsg,
          kind: 'IMAGE' as const,
          fileName: 'sticker.webp',
          mimeType: stk.mimetype || 'image/webp',
        };
      }
      if ((t === 'videoMessage' && unwrapped.videoMessage) || unwrapped.videoMessage) {
        const vid = unwrapped.videoMessage as { mimetype?: string };
        return {
          targetMsg,
          kind: 'OTHER' as const,
          fileName: 'video.mp4',
          mimeType: vid.mimetype || 'video/mp4',
        };
      }
      if ((t === 'audioMessage' && unwrapped.audioMessage) || unwrapped.audioMessage) {
        const aud = unwrapped.audioMessage as { mimetype?: string };
        return {
          targetMsg,
          kind: 'OTHER' as const,
          fileName: 'audio.ogg',
          mimeType: aud.mimetype || 'audio/ogg',
        };
      }
      if ((t === 'documentMessage' && unwrapped.documentMessage) || unwrapped.documentMessage) {
        const doc = unwrapped.documentMessage as { fileName?: string; mimetype?: string };
        const docName = doc.fileName || 'dokumen.bin';
        const docMime = doc.mimetype || 'application/octet-stream';
        const isImageDoc =
          /^image\//i.test(docMime) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(docName);
        if (isImageDoc) {
          return {
            targetMsg,
            kind: 'IMAGE' as const,
            fileName: docName,
            mimeType: /^image\//i.test(docMime) ? docMime : 'image/jpeg',
          };
        }
        const isAlreadyPdf = /\.pdf$/i.test(docName) || /application\/pdf/i.test(docMime);
        if (isAlreadyPdf) {
          return {
            targetMsg,
            kind: 'PDF' as const,
            fileName: docName,
            mimeType: 'application/pdf',
          };
        }
        const isConvertibleDoc =
          /\.(docx?|xlsx?|txt|csv|md)$/i.test(docName) ||
          /wordprocessingml|spreadsheetml|ms-excel|msword|text\/plain|text\/csv|text\/markdown/i.test(docMime);
        return {
          targetMsg,
          kind: isConvertibleDoc ? ('DOCUMENT' as const) : ('OTHER' as const),
          fileName: docName,
          mimeType: docMime,
        };
      }
      return null;
    };

    const direct = unwrapLayer(msg.message);
    if (!direct) return null;
    const normalizedDirectMsg: WAMessage = {
      ...msg,
      message: direct as WAMessage['message'],
    };
    const directRes = inspect(direct, normalizedDirectMsg);
    if (directRes) return directRes;

    const ctxInfo = findQuotedCtx(direct) ?? findQuotedCtx(msg.message);
    if (ctxInfo?.quotedMessage) {
      const qUnwrapped = unwrapLayer(ctxInfo.quotedMessage);
      if (!qUnwrapped) return null;
      const quotedMsg: WAMessage = {
        key: {
          remoteJid: msg.key.remoteJid,
          id: ctxInfo.stanzaId || `q_${Date.now()}`,
          participant: ctxInfo.participant || undefined,
          fromMe: false,
        },
        message: qUnwrapped as WAMessage['message'],
      };
      return inspect(qUnwrapped, quotedMsg);
    }

    return null;
  }
}
