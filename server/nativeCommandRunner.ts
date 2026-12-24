import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface AndroidHostMediaCapabilities {
  ffmpeg: boolean;
  ffprobe: boolean;
  androidBitmap: boolean;
  imagemagick?: boolean;
  libreoffice?: boolean;
  platform?: string;
  abi?: string;
  runtime?: string;
}

export interface AndroidNativeHostBridge {
  getEnvironmentInfoJson?: () => string;
  startFfmpegJob?: (argsJson: string) => string;
  startFfprobeJob?: (argsJson: string) => string;
  pollJobResult?: (jobId: string) => string;
  renderStickerTextPngJson?: (paramsJson: string) => string;
  renderAudioCardPngJson?: (paramsJson: string) => string;
  convertImageFormatJson?: (paramsJson: string) => string;
  compositeQrLogoJson?: (paramsJson: string) => string;
  getHostLocationStatusJson?: () => string;
  startOnDemandLocationJob?: (timeoutMs: number) => string;
  notifyServerListening?: (port: number) => void;
  notifyServerError?: (message: string) => void;
}

interface HostJobStatus {
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  stdout?: string;
  stderr?: string;
  error?: string;
  returnCode?: number;
}

interface HostOpResult {
  ok: boolean;
  error?: string;
  outputPath?: string;
}

let cachedCaps: AndroidHostMediaCapabilities | null = null;

export function getAndroidHostBridge(): AndroidNativeHostBridge | null {
  const g = globalThis as unknown as { __cuyaraAndroidHost?: AndroidNativeHostBridge };
  if (g && g.__cuyaraAndroidHost && typeof g.__cuyaraAndroidHost === 'object') {
    return g.__cuyaraAndroidHost;
  }
  return null;
}

export function isAndroidEmbeddedRuntime(): boolean {
  return process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1' || Boolean(getAndroidHostBridge());
}

export function resetHostCapabilitiesCache(): void {
  cachedCaps = null;
}

export function getHostCapabilities(): AndroidHostMediaCapabilities | null {
  const host = getAndroidHostBridge();
  if (!host) return null;
  if (cachedCaps) return cachedCaps;
  if (typeof host.getEnvironmentInfoJson === 'function') {
    try {
      const raw = host.getEnvironmentInfoJson();
      const parsed = JSON.parse(raw || '{}') as Partial<AndroidHostMediaCapabilities>;
      cachedCaps = {
        ffmpeg: Boolean(parsed.ffmpeg),
        ffprobe: Boolean(parsed.ffprobe),
        androidBitmap: Boolean(parsed.androidBitmap),
        imagemagick: Boolean(parsed.imagemagick),
        libreoffice: Boolean(parsed.libreoffice),
        platform: typeof parsed.platform === 'string' ? parsed.platform : 'android',
        abi: typeof parsed.abi === 'string' ? parsed.abi : undefined,
        runtime: typeof parsed.runtime === 'string' ? parsed.runtime : 'javet-node-android',
      };
      return cachedCaps;
    } catch {
      // Fallback to method presence check below
    }
  }
  cachedCaps = {
    ffmpeg: typeof host.startFfmpegJob === 'function',
    ffprobe: typeof host.startFfprobeJob === 'function',
    androidBitmap: typeof host.renderStickerTextPngJson === 'function',
    imagemagick: false,
    libreoffice: false,
    platform: 'android',
    runtime: 'javet-node-android',
  };
  return cachedCaps;
}

export function isMediaBinaryAvailable(cmd: string): boolean {
  if (isAndroidEmbeddedRuntime()) {
    const caps = getHostCapabilities();
    if (!caps) return false;
    if (cmd === 'ffmpeg') return caps.ffmpeg;
    if (cmd === 'ffprobe') return caps.ffprobe;
    if (cmd === 'convert') return Boolean(caps.imagemagick);
    if (cmd === 'soffice') return Boolean(caps.libreoffice);
    return false;
  }
  try {
    execFileSync(cmd, ['-version'], { stdio: 'ignore', timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

export function hasAndroidBitmapBridge(): boolean {
  const host = getAndroidHostBridge();
  if (!host) return false;
  const caps = getHostCapabilities();
  return Boolean(caps?.androidBitmap && typeof host.renderStickerTextPngJson === 'function');
}

function parseHostOpResult(raw: string, actionLabel: string): HostOpResult {
  try {
    const parsed = JSON.parse(raw || '{}') as HostOpResult;
    if (!parsed.ok) {
      throw new Error(parsed.error || `${actionLabel} gagal di native Android Bitmap bridge.`);
    }
    return parsed;
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error(`${actionLabel} menghasilkan respons native tidak valid.`);
  }
}

export async function renderBratPngViaHost(
  text: string,
  outPngPath: string,
  variant: 'white' | 'green' = 'white'
): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.renderStickerTextPngJson !== 'function') {
    return false;
  }
  const raw = host.renderStickerTextPngJson(
    JSON.stringify({
      text,
      outPath: outPngPath,
      variant,
      size: 512,
    })
  );
  parseHostOpResult(raw, 'Render stiker Brat');
  return true;
}

export async function renderAudioCardPngViaHost(params: {
  title: string;
  badgeLabel: string;
  outPngPath: string;
  canvasSize?: number;
  transparent?: boolean;
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.renderAudioCardPngJson !== 'function') {
    return false;
  }
  const raw = host.renderAudioCardPngJson(
    JSON.stringify({
      title: params.title,
      badgeLabel: params.badgeLabel,
      outPath: params.outPngPath,
      size: params.canvasSize ?? 512,
      transparent: Boolean(params.transparent),
    })
  );
  parseHostOpResult(raw, 'Render audio card');
  return true;
}

export async function convertImageViaHost(params: {
  inputPath: string;
  outputPath: string;
  format?: 'png' | 'jpeg' | 'webp';
  quality?: number;
  squareSize?: number;
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.convertImageFormatJson !== 'function') {
    return false;
  }
  const raw = host.convertImageFormatJson(
    JSON.stringify({
      inputPath: params.inputPath,
      outputPath: params.outputPath,
      format: params.format ?? 'png',
      quality: params.quality ?? 92,
      ...(typeof params.squareSize === 'number' && params.squareSize > 0
        ? { squareSize: params.squareSize }
        : {}),
    })
  );
  parseHostOpResult(raw, 'Konversi gambar Android Bitmap');
  return true;
}

export async function compositeQrLogoViaHost(params: {
  qrPath: string;
  logoPath: string;
  outPath: string;
  logoSize: number;
  format?: 'png' | 'jpeg';
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.compositeQrLogoJson !== 'function') {
    return false;
  }
  const raw = host.compositeQrLogoJson(
    JSON.stringify({
      qrPath: params.qrPath,
      logoPath: params.logoPath,
      outPath: params.outPath,
      logoSize: params.logoSize,
      format: params.format ?? 'png',
    })
  );
  parseHostOpResult(raw, 'Komposit logo QR Android Bitmap');
  return true;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runMediaCommand(
  cmd: 'ffmpeg' | 'ffprobe' | 'convert' | 'soffice',
  args: string[],
  options?: { timeoutMs?: number; maxBuffer?: number }
): Promise<{ stdout: string; stderr: string }> {
  const timeoutMs = options?.timeoutMs ?? 45_000;
  const maxBuffer = options?.maxBuffer ?? 8 * 1024 * 1024;
  const host = getAndroidHostBridge();

  if (host && (cmd === 'ffmpeg' || cmd === 'ffprobe')) {
    const startFn = cmd === 'ffmpeg' ? host.startFfmpegJob : host.startFfprobeJob;
    if (typeof startFn !== 'function' || typeof host.pollJobResult !== 'function') {
      throw new Error(`Native Android ${cmd} bridge belum tersedia pada runtime ini.`);
    }
    const startRespRaw = startFn(JSON.stringify(args));
    let jobId = '';
    try {
      const parsedStart = JSON.parse(startRespRaw || '{}') as { jobId?: string; error?: string };
      if (parsedStart.error) {
        throw new Error(parsedStart.error);
      }
      jobId = String(parsedStart.jobId || '').trim();
    } catch (err) {
      if (err instanceof Error) throw err;
      throw new Error(`Gagal memulai job native ${cmd}.`);
    }
    if (!jobId) {
      throw new Error(`Native host tidak mengembalikan jobId untuk ${cmd}.`);
    }

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const pollRaw = host.pollJobResult(jobId);
      const status = JSON.parse(pollRaw || '{}') as HostJobStatus;
      if (status.status === 'COMPLETED') {
        return {
          stdout: String(status.stdout ?? ''),
          stderr: String(status.stderr ?? ''),
        };
      }
      if (status.status === 'FAILED') {
        throw new Error(status.error || status.stderr || `${cmd} gagal dieksekusi oleh FFmpegKit.`);
      }
      await delayMs(35);
    }
    throw new Error(`Eksekusi native ${cmd} timeout setelah ${Math.round(timeoutMs / 1000)} detik.`);
  }

  if (isAndroidEmbeddedRuntime()) {
    throw new Error(`Command eksternal "${cmd}" tidak tersedia di lingkungan Android terisolasi.`);
  }

  const res = await execFileAsync(cmd, args, {
    timeout: timeoutMs,
    maxBuffer,
  });
  return {
    stdout: String(res.stdout ?? ''),
    stderr: String(res.stderr ?? ''),
  };
}

export interface AndroidHostLocationCaptureOutcome {
  availableOnHost: boolean;
  permissionGranted: boolean;
  ok: boolean;
  cityRegionLabel: string | null;
  coordinatesLabel: string | null;
  errorCode:
    | 'PERMISSION_DENIED'
    | 'PERMANENTLY_DENIED'
    | 'GPS_DISABLED'
    | 'TIMEOUT'
    | 'UNAVAILABLE'
    | 'GEOCODING_FAILED'
    | 'NONE';
  errorMessage: string | null;
}

export function getAndroidHostLocationStatus(): {
  availableOnHost: boolean;
  permissionGranted: boolean;
  optInEnabled: boolean;
} {
  const host = getAndroidHostBridge();
  if (!host || typeof host.getHostLocationStatusJson !== 'function') {
    return { availableOnHost: false, permissionGranted: false, optInEnabled: false };
  }
  try {
    const parsed = JSON.parse(host.getHostLocationStatusJson() || '{}') as {
      permissionGranted?: boolean;
      optInEnabled?: boolean;
    };
    return {
      availableOnHost: true,
      permissionGranted: Boolean(parsed.permissionGranted),
      optInEnabled: Boolean(parsed.optInEnabled),
    };
  } catch {
    return { availableOnHost: false, permissionGranted: false, optInEnabled: false };
  }
}

export async function captureAndroidHostLocationOnDemand(
  timeoutMs = 7000
): Promise<AndroidHostLocationCaptureOutcome> {
  const host = getAndroidHostBridge();
  if (
    !host ||
    typeof host.startOnDemandLocationJob !== 'function' ||
    typeof host.pollJobResult !== 'function'
  ) {
    return {
      availableOnHost: false,
      permissionGranted: false,
      ok: false,
      cityRegionLabel: null,
      coordinatesLabel: null,
      errorCode: 'NONE',
      errorMessage: null,
    };
  }

  const boundedTimeoutMs = Math.max(5_000, Math.min(20_000, Math.round(timeoutMs)));
  let jobId = '';
  try {
    const startRaw = host.startOnDemandLocationJob(boundedTimeoutMs);
    const parsed = JSON.parse(startRaw || '{}') as { jobId?: string; error?: string };
    if (parsed.error || !parsed.jobId) {
      return {
        availableOnHost: true,
        permissionGranted: false,
        ok: false,
        cityRegionLabel: null,
        coordinatesLabel: null,
        errorCode: 'UNAVAILABLE',
        errorMessage: parsed.error || 'Gagal memulai pengambilan lokasi on-demand.',
      };
    }
    jobId = String(parsed.jobId).trim();
  } catch (err) {
    return {
      availableOnHost: true,
      permissionGranted: false,
      ok: false,
      cityRegionLabel: null,
      coordinatesLabel: null,
      errorCode: 'UNAVAILABLE',
      errorMessage: err instanceof Error ? err.message : 'Gagal memulai job lokasi Android.',
    };
  }

  const deadline = Date.now() + boundedTimeoutMs + 2500;
  while (Date.now() < deadline) {
    try {
      const pollRaw = host.pollJobResult(jobId);
      const status = JSON.parse(pollRaw || '{}') as HostJobStatus;
      if (status.status === 'COMPLETED' || status.status === 'FAILED') {
        const locJson = JSON.parse(status.stdout || '{}') as {
          ok?: boolean;
          cityRegionLabel?: unknown;
          coordinatesLabel?: unknown;
          errorCode?: unknown;
          errorMessage?: unknown;
        };
        if (locJson.ok === true) {
          const city =
            typeof locJson.cityRegionLabel === 'string' && locJson.cityRegionLabel.trim()
              ? locJson.cityRegionLabel.trim()
              : null;
          const coords =
            typeof locJson.coordinatesLabel === 'string' && locJson.coordinatesLabel.trim()
              ? locJson.coordinatesLabel.trim()
              : null;
          return {
            availableOnHost: true,
            permissionGranted: true,
            ok: Boolean(coords),
            cityRegionLabel: city,
            coordinatesLabel: coords,
            errorCode: city ? 'NONE' : 'GEOCODING_FAILED',
            errorMessage: city
              ? null
              : 'Geocoding gagal atau perangkat offline saat menerjemahkan nama wilayah/alamat',
          };
        }
        const rawCode = String(locJson.errorCode ?? 'UNAVAILABLE').toUpperCase();
        const errCode: AndroidHostLocationCaptureOutcome['errorCode'] =
          rawCode === 'PERMISSION_DENIED' ||
          rawCode === 'PERMANENTLY_DENIED' ||
          rawCode === 'GPS_DISABLED' ||
          rawCode === 'TIMEOUT'
            ? (rawCode as AndroidHostLocationCaptureOutcome['errorCode'])
            : 'UNAVAILABLE';
        const permGranted =
          errCode !== 'PERMISSION_DENIED' && errCode !== 'PERMANENTLY_DENIED';
        return {
          availableOnHost: true,
          permissionGranted: permGranted,
          ok: false,
          cityRegionLabel: null,
          coordinatesLabel: null,
          errorCode: errCode,
          errorMessage:
            typeof locJson.errorMessage === 'string' && locJson.errorMessage.trim()
              ? locJson.errorMessage.trim()
              : 'Gagal mengambil lokasi perangkat.',
        };
      }
    } catch {
      return {
        availableOnHost: true,
        permissionGranted: false,
        ok: false,
        cityRegionLabel: null,
        coordinatesLabel: null,
        errorCode: 'UNAVAILABLE',
        errorMessage: 'Respons lokasi Android tidak valid.',
      };
    }
    await delayMs(60);
  }

  return {
    availableOnHost: true,
    permissionGranted: true,
    ok: false,
    cityRegionLabel: null,
    coordinatesLabel: null,
    errorCode: 'TIMEOUT',
    errorMessage: 'Waktu pengambilan lokasi perangkat habis (timeout).',
  };
}
