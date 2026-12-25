import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { StructuredBotLogger } from './logger.ts';
import { isAndroidEmbeddedRuntime } from './nativeCommandRunner.ts';
import { isOfficialStoreCatalogDigest } from './pluginStore.ts';
import {
  buildExternalPluginManifest,
  computeCanonicalPluginDigest,
  computePluginPackageDigest,
  CUYARA_CORE_VERSION,
  listPluginHelperCodeFiles,
  parseStaticManifestObjectLiteral,
  PluginTrustStore,
} from './pluginTrust.ts';
import { getActiveJobTraceContext } from './incidentDiagnostics.ts';
import { validatePluginManifestV1 } from './pluginManifest.ts';
import { withTempWorkspace } from './tempDirectoryManager.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  AutoReadStoryConfig,
  PluginCategory,
  PluginConfigBackupSnapshot,
  PluginHistoryEntry,
  PluginRegistrySnapshot,
  PluginRuntimeRecord,
} from './types.ts';

const execFileAsync = promisify(execFile);

export { CUYARA_CORE_VERSION };

const PROTECTED_CORE_COMMANDS = new Set([
  'menu',
  'fitur',
  'help',
  'status',
  'set',
  'lang',
  'ping',
  'prioritas',
  'tujuan',
  'forward',
  'teruskan',
  'fwd',
  'whitelist',
  'blacklist',
  'listkontak',
  'poststory',
  'kirimchat',
  'jadwal',
  'responder',
  'alert',
  'monitor',
  'antispam',
  'antilink',
  'welcome',
  'goodbye',
  'backup',
  'qr',
  'qrmedia',
  'pdf',
  's',
  'sticker',
  'stiker',
  'toimg',
  'brat',
  'bratgreen',
  'bratvideo',
  'bratvid',
  'stickeraudio',
  'stikeraudio',
  'sa',
  'qris',
  'produk',
  'katalog',
  'kategori',
  'harga',
  'stok',
  'keranjang',
  'cart',
  'checkout',
  'pesanan',
  'bantuanstore',
  'stoppromo',
  'mulaipromo',
  'bisnis',
  'omzet',
  'laporanstok',
  'orderstatus',
  'ai',
  'self',
  'public',
]);

const DISALLOWED_PLUGIN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /auth_info_baileys|creds\.json|app_state_sync|app-state-sync/i,
    reason: 'Akses langsung ke folder/file kredensial auth WhatsApp dilarang demi keamanan sesi.',
  },
  {
    pattern: /\.cuyara_master\.key|\.cuyara_plugin_trust\.key|plugins-trust\.json|ai-settings\.json|payments\.json|bots\.json|business-store\.json|business-center\.json/i,
    reason: 'Akses langsung ke file kunci enkripsi, trust store, AI API key, pembayaran, atau registry internal dilarang.',
  },
  {
    pattern: /child_process|worker_threads|process\.env\b|process\.mainModule\b|process\.binding\b|process\.dlopen\b/i,
    reason: 'Eksekusi child_process, worker_threads, atau pembacaan process.env / process native binding tidak diizinkan dari kode plugin.',
  },
  {
    pattern: /(?:from\s+['"]|require\s*\(\s*['"]|import\s*\(\s*['"])(?:node:)?(?:fs(?:\/promises)?|os|net|http|https|http2|dgram|tls|dns|module|vm|inspector|v8|cluster|perf_hooks|async_hooks|diagnostics_channel|readline|tty|repl|wasi)['"]/i,
    reason: 'Impor modul inti Node.js istimewa (fs, os, net, http, https, module, vm, dsb.) dilarang pada kode plugin.',
  },
  {
    pattern: /\bimport\s*\(/,
    reason: 'Dynamic import() dilarang di dalam kode plugin.',
  },
  {
    pattern: /\bglobalThis\b|\bconstructor\s*\.\s*constructor\b|\bReflect\s*\.\s*get\b/,
    reason: 'Pola akses globalThis / prototype constructor escape dilarang di dalam kode plugin.',
  },
  {
    pattern: /secretCrypto|multiBotManager|aiSettingsManager|paymentManager|storeManager|authManager|whatsappRuntime|pluginTrust/i,
    reason: 'Impor atau akses langsung modul internal sensitif CUYARA dilarang di sandbox plugin.',
  },
  {
    pattern: /(?:import\s+[^'"]*['"]\.\.\/|require\s*\(\s*['"]\.\.\/)/i,
    reason: 'Path traversal keluar dari folder plugin (../) dilarang. Gunakan sub-modul lokal ./lib/ di dalam folder plugin.',
  },
  {
    pattern: /\beval\s*\(|\bnew\s+Function\b|\bFunction\s*\(/,
    reason: 'Penggunaan eval() atau Function() dilarang di dalam kode plugin.',
  },
];

interface BuiltInDescriptor {
  id: string;
  name: string;
  version: string;
  description: string;
  developer: string;
  category: PluginCategory;
  icon: string;
  minCuyaraVersion: string;
  dependencies: string[];
  commands: string[];
  permissions: string[];
  defaultEnabled: boolean;
  requiresRestart?: boolean;
  configFlagKey?: keyof AutoReadStoryConfig;
  defaultConfig: Record<string, unknown>;
}

const BUILTIN_PLUGIN_DESCRIPTORS: BuiltInDescriptor[] = [
  {
    id: 'auto-read-status',
    name: 'Auto Read Status',
    version: '7.0.2',
    description: 'Membaca/melihat WhatsApp Story kontak secara otomatis segera setelah terdeteksi.',
    developer: 'CUYARA Core',
    category: 'STORY',
    icon: 'Eye',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['set autoread on', 'set autoread off'],
    permissions: ['status:read'],
    defaultEnabled: true,
    configFlagKey: 'autoReadStatus',
    defaultConfig: { delayMs: 250 },
  },
  {
    id: 'auto-like-status',
    name: 'Auto Like Status',
    version: '7.0.2',
    description: 'Mengirim reaksi emoji otomatis ke status WhatsApp yang dibaca.',
    developer: 'CUYARA Core',
    category: 'STORY',
    icon: 'Heart',
    minCuyaraVersion: '1.0.0',
    dependencies: ['auto-read-status'],
    commands: ['set autolike on', 'set autolike off'],
    permissions: ['status:react'],
    defaultEnabled: true,
    configFlagKey: 'autoLikeStatus',
    defaultConfig: { mode: 'random' },
  },
  {
    id: 'story-downloader',
    name: 'Auto Downloader Story',
    version: '1.2.0',
    description: 'Mengunduh media foto, video, dan audio status WhatsApp lalu meneruskannya ke tujuan aktif.',
    developer: 'CUYARA Core',
    category: 'MEDIA',
    icon: 'Download',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['set downloadstory on', 'set downloadstory off'],
    permissions: ['status:download', 'messages:forward', 'storage:media'],
    defaultEnabled: true,
    configFlagKey: 'downloadMediaStatus',
    defaultConfig: { deduplicate: true, includeCaption: true },
  },
  {
    id: 'view-once',
    name: 'View Once Extractor',
    version: '1.2.0',
    description: 'Mengekstrak media pesan sekali lihat (foto/video/audio) dan meneruskannya ke tujuan.',
    developer: 'CUYARA Core',
    category: 'MEDIA',
    icon: 'ScanEye',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['set viewonce on', 'set viewonce off'],
    permissions: ['messages:read', 'messages:forward', 'storage:media'],
    defaultEnabled: true,
    configFlagKey: 'viewOnce',
    defaultConfig: { forwardAudioPtt: true },
  },
  {
    id: 'anti-delete',
    name: 'Anti-Delete Pesan',
    version: '1.2.0',
    description: 'Menangkap pesan teks dan media yang ditarik/dihapus pengirim lalu memulihkannya.',
    developer: 'CUYARA Security',
    category: 'SECURITY',
    icon: 'MessageSquareOff',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['set antidelete on', 'set antidelete off'],
    permissions: ['messages:cache', 'messages:forward'],
    defaultEnabled: true,
    configFlagKey: 'antiDeleteMessage',
    defaultConfig: { cacheSize: 600 },
  },
  {
    id: 'anti-edit',
    name: 'Anti-Edit Pesan',
    version: '1.2.0',
    description: 'Mendeteksi perubahan pesan yang diedit dan melaporkan perbandingan sebelum/sesudah.',
    developer: 'CUYARA Security',
    category: 'SECURITY',
    icon: 'FilePenLine',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['set antiedit on', 'set antiedit off'],
    permissions: ['messages:cache', 'messages:forward'],
    defaultEnabled: true,
    configFlagKey: 'antiEditMessage',
    defaultConfig: { showTimestamp: true },
  },
  {
    id: 'priority-monitor',
    name: 'Priority Contact Monitor',
    version: '1.2.0',
    description: 'Meneruskan otomatis chat personal, story, anti-delete & anti-edit dari nomor prioritas.',
    developer: 'CUYARA Core',
    category: 'SECURITY',
    icon: 'Star',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['prioritas add', 'prioritas del', 'prioritas list'],
    permissions: ['messages:read', 'messages:forward', 'status:read'],
    defaultEnabled: true,
    defaultConfig: { includeMetadata: true },
  },
  {
    id: 'sticker-suite',
    name: 'Sticker & Brat Maker',
    version: '1.2.0',
    description: 'Stiker WebP (#s), Sticker->PNG (#toimg), Brat (#brat), BratVideo (#bratvideo), dan Sticker Audio (#sa).',
    developer: 'CUYARA Media',
    category: 'MEDIA',
    icon: 'Sticker',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['s', 'toimg', 'brat', 'bratvideo', 'sa'],
    permissions: ['commands:register', 'media:ffmpeg', 'messages:send'],
    defaultEnabled: true,
    defaultConfig: { defaultPackName: 'CUYARA Core' },
  },
  {
    id: 'qr-maker',
    name: 'QR Maker & Media URL',
    version: '1.0.0',
    description: 'Pembuat QR Code teks/URL/wa.me dan QR Media URL otomatis dengan kustomisasi warna & ukuran.',
    developer: 'CUYARA Media',
    category: 'MEDIA',
    icon: 'QrCode',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['qr', 'qrmedia'],
    permissions: ['commands:register', 'storage:media', 'messages:send'],
    defaultEnabled: true,
    defaultConfig: { defaultSizePx: 512, fgColor: '#09090B', bgColor: '#FFFFFF' },
  },
  {
    id: 'pdf-maker',
    name: 'PDF Document Maker',
    version: '1.0.0',
    description: 'Konversi satu/banyak foto menjadi dokumen PDF (A4/Letter, Portrait/Landscape) via #pdf.',
    developer: 'CUYARA Media',
    category: 'MEDIA',
    icon: 'FileText',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['pdf'],
    permissions: ['commands:register', 'storage:media', 'messages:send'],
    defaultEnabled: true,
    defaultConfig: { defaultPageSize: 'A4', defaultOrientation: 'PORTRAIT', marginPt: 24 },
  },
  {
    id: 'auto-responder',
    name: 'Smart Auto-Responder',
    version: '1.2.0',
    description: 'Balas otomatis berbasis keyword/regex, cooldown per pengirim, & variabel dinamis.',
    developer: 'CUYARA Automation',
    category: 'AUTOMATION',
    icon: 'Bot',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['responder add', 'responder list', 'responder del'],
    permissions: ['commands:register', 'messages:send'],
    defaultEnabled: true,
    defaultConfig: { defaultCooldownSec: 15 },
  },
  {
    id: 'scheduled-sender',
    name: 'Scheduled Messaging & #kirimchat',
    version: '1.2.0',
    description: 'Penjadwalan pesan/media/story sekali jalan atau berulang dengan timezone & jam tenang.',
    developer: 'CUYARA Automation',
    category: 'AUTOMATION',
    icon: 'Clock',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['kirimchat', 'jadwal list', 'jadwal status', 'jadwal cancel', 'jadwal pause', 'jadwal resume'],
    permissions: ['commands:register', 'messages:send', 'storage:media'],
    defaultEnabled: true,
    defaultConfig: { timezone: 'Asia/Jakarta', maxRetries: 2 },
  },
  {
    id: 'automation-studio',
    name: 'Automation Studio Engine',
    version: '1.0.0',
    description: 'Mesin workflow visual Trigger → Condition → Action dengan proteksi anti-loop.',
    developer: 'CUYARA Automation',
    category: 'AUTOMATION',
    icon: 'Workflow',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: [],
    permissions: ['messages:read', 'messages:send', 'webhooks:call'],
    defaultEnabled: true,
    defaultConfig: { maxLoopDepth: 3 },
  },
  {
    id: 'keyword-alert',
    name: 'Keyword Alert Monitor',
    version: '1.0.0',
    description: 'Memantau kata kunci sensitif pada chat masuk lalu mengirim notifikasi ke tujuan aktif.',
    developer: 'CUYARA Security',
    category: 'SECURITY',
    icon: 'BellRing',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['alert add', 'alert del', 'alert list'],
    permissions: ['messages:read', 'messages:forward'],
    defaultEnabled: true,
    defaultConfig: { includeSnippet: true },
  },
  {
    id: 'contact-monitor',
    name: 'Contact Monitor',
    version: '1.0.0',
    description: 'Memantau aktivitas presence dan perubahan status kontak terpilih secara legal.',
    developer: 'CUYARA Core',
    category: 'CORE',
    icon: 'Users',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['monitor add', 'monitor del', 'monitor list'],
    permissions: ['contacts:read'],
    defaultEnabled: true,
    defaultConfig: { logChanges: true },
  },
  {
    id: 'group-manager',
    name: 'Group Manager & Protection',
    version: '1.0.0',
    description: 'Anti-spam, anti-flood, anti-link, serta pesan Welcome & Goodbye yang dapat dikustomisasi.',
    developer: 'CUYARA Group',
    category: 'GROUP',
    icon: 'Shield',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['antispam', 'antilink', 'welcome', 'goodbye'],
    permissions: ['group:read', 'group:moderate', 'messages:send'],
    defaultEnabled: true,
    defaultConfig: { allowAdmins: true },
  },
  {
    id: 'webhook-bridge',
    name: 'Webhook & External API',
    version: '1.0.0',
    description: 'Kirim event WhatsApp keluar ke endpoint HTTPS eksternal dengan validasi SSRF.',
    developer: 'CUYARA Integration',
    category: 'INTEGRATION',
    icon: 'Webhook',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: [],
    permissions: ['webhooks:call'],
    defaultEnabled: true,
    defaultConfig: { timeoutMs: 6000 },
  },
  {
    id: 'auto-backup',
    name: 'Auto Backup & Restore',
    version: '1.0.0',
    description: 'Cadangkan konfigurasi, workflow, plugin & jadwal ke arsip JSON tanpa membocorkan token.',
    developer: 'CUYARA Core',
    category: 'CORE',
    icon: 'Archive',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: ['backup', 'backup status'],
    permissions: ['storage:backup'],
    defaultEnabled: true,
    defaultConfig: { keepMaxBackups: 15 },
  },
  {
    id: 'ai-assistant',
    name: 'AI Assistant (Opsional)',
    version: '1.0.0',
    description: 'Asisten AI opsional server-side untuk draf balasan, ringkasan teks & ide workflow.',
    developer: 'CUYARA Intelligence',
    category: 'AI',
    icon: 'Sparkles',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    commands: [],
    permissions: ['ai:generate'],
    defaultEnabled: false,
    defaultConfig: { model: 'gemini-4-hydrogen' },
  },
];

let globalEsmImportSequence = 0;

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function normalizeEventAliases(eventName: string): string[] {
  const clean = String(eventName || '').trim().toLowerCase();
  if (!clean) return [];
  if (clean === 'incoming_message' || clean === 'message:incoming') {
    return ['message:incoming', 'incoming_message'];
  }
  return [clean];
}

export interface PluginCodeValidationResult {
  valid: boolean;
  format: 'ESM' | 'CJS_LEGACY' | 'UNKNOWN';
  errors: string[];
  warnings: string[];
}

export function detectPluginSourceFormat(code: string): 'ESM' | 'CJS_LEGACY' | 'UNKNOWN' {
  const src = String(code || '');
  const hasEsmDefault = /\bexport\s+default\b/.test(src);
  if (hasEsmDefault) return 'ESM';
  const hasCjsExports =
    /\bmodule\.exports\b/.test(src) || /\bexports\s*\.\s*[a-zA-Z_$]/.test(src);
  if (hasCjsExports) return 'CJS_LEGACY';
  if (/\bexport\s+(?:async\s+)?function\b|\bimport\s+/.test(src)) return 'ESM';
  return 'UNKNOWN';
}

export async function validatePluginSourceCode(
  rawCode: string,
  options?: { allowLegacyCjs?: boolean }
): Promise<PluginCodeValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const code = String(rawCode || '');

  if (!code.trim()) {
    return {
      valid: false,
      format: 'UNKNOWN',
      errors: ['Kode plugin index.js tidak boleh kosong.'],
      warnings,
    };
  }
  if (Buffer.byteLength(code, 'utf8') > 512 * 1024) {
    return {
      valid: false,
      format: 'UNKNOWN',
      errors: ['Ukuran kode plugin melebihi batas maksimal 512 KB.'],
      warnings,
    };
  }

  for (const rule of DISALLOWED_PLUGIN_PATTERNS) {
    if (rule.pattern.test(code)) {
      errors.push(rule.reason);
    }
  }

  const format = detectPluginSourceFormat(code);
  const allowLegacyCjs = options?.allowLegacyCjs !== false;

  if (format === 'CJS_LEGACY') {
    if (!allowLegacyCjs) {
      errors.push(
        'Format CommonJS (module.exports) tidak dipilih. Gunakan format standar ES Module: export default function initPlugin(api) { ... }'
      );
    } else {
      warnings.push(
        'Terdeteksi format legacy CommonJS (module.exports). Plugin tetap dijalankan melalui Compatibility Adapter, disarankan migrasi ke ES Module export default function initPlugin(api).'
      );
    }
    try {
      // Syntax-only parse without execution
      new vm.Script(code, { filename: 'plugin-validate.cjs' });
    } catch (err) {
      errors.push(
        `Syntax error CommonJS: ${err instanceof Error ? err.message : 'Syntax error'}`
      );
    }
  } else {
    if (!/\bexport\s+default\b/.test(code)) {
      errors.push(
        'Entrypoint plugin wajib menggunakan standar ES Module dengan "export default function initPlugin(api) { ... }".'
      );
    }
    const validateEsmInProcess = (source: string): void => {
      const normalized = source
        .replace(/^\s*import\s+(?:type\s+)?[\s\S]*?from\s+['"][^'"]+['"];?/gm, '')
        .replace(/^\s*import\s+['"][^'"]+['"];?/gm, '')
        .replace(/^\s*export\s+default\s+(?=(?:async\s+)?function\b|class\b|\()/gm, 'const __cuyaraDefaultExport = ')
        .replace(/^\s*export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '');
      new vm.Script(normalized, { filename: 'plugin-validate.mjs' });
    };

    if (isAndroidEmbeddedRuntime()) {
      try {
        validateEsmInProcess(code);
      } catch (err) {
        errors.push(`Syntax error ESM: ${err instanceof Error ? err.message : 'ESM syntax error'}`);
      }
    } else {
      await withTempWorkspace(
        { feature: 'plugin-esm-validate', prefix: 'cuyara-plgchk-' },
        async ({ path: checkDir }) => {
          try {
            const tmpMjs = path.join(checkDir, 'validate.mjs');
            fs.writeFileSync(tmpMjs, code, 'utf8');
            await execFileAsync(process.execPath, ['--check', tmpMjs], { timeout: 5000 });
          } catch (err) {
            const errCode =
              err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
            if (errCode === 'ENOENT' || errCode === 'EACCES') {
              try {
                validateEsmInProcess(code);
              } catch (vmErr) {
                errors.push(`Syntax error ESM: ${vmErr instanceof Error ? vmErr.message : 'ESM syntax error'}`);
              }
            } else {
              const msg =
                err && typeof err === 'object' && 'stderr' in err && String(err.stderr).trim()
                  ? String(err.stderr).trim().split('\n').slice(0, 4).join(' | ')
                  : err instanceof Error
                  ? err.message
                  : 'ESM syntax error';
              errors.push(`Syntax error ESM: ${msg}`);
            }
          }
        }
      );
    }
  }

  return {
    valid: errors.length === 0,
    format,
    errors,
    warnings,
  };
}

interface PersistedRegistryState {
  overrides: Record<
    string,
    {
      enabled?: boolean;
      config?: Record<string, unknown>;
      errorCount?: number;
      lastError?: string | null;
    }
  >;
  history: PluginHistoryEntry[];
}

export interface ExternalCommandContext {
  argsText: string;
  senderName: string;
  remoteJid: string;
  source: 'DASHBOARD' | 'WHATSAPP';
  isOwner: boolean;
}

export interface PluginHostRuntimeCallbacks {
  getBotStatus?: () => {
    connectionState: string;
    connectedName: string | null;
    coreVersion: string;
  };
  sendMessage?: (targetJid: string, text: string) => Promise<void>;
  telemetryBus?: CoreTelemetryBus;
  botId?: string;
}

type ExternalCommandHandler = (ctx: ExternalCommandContext) => Promise<string | void> | string | void;
type ExternalEventHandler = (ctx: Record<string, unknown>) => Promise<void> | void;
type PluginDisposer = () => Promise<void> | void;

function parseSingleFilePluginHeader(filePath: string, sourceCode: string): Record<string, unknown> {
  const baseName = path.basename(filePath, path.extname(filePath));
  const slug = baseName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'plugin';

  const meta: Record<string, unknown> = {
    id: slug,
    name: baseName,
    displayName: baseName,
    version: '1.0.0',
    description: `Single-file plugin (${path.basename(filePath)})`,
    developer: 'Custom Developer',
    author: 'Custom Developer',
    category: 'CUSTOM',
    icon: 'Puzzle',
    minCuyaraVersion: '1.0.0',
    compatibility: `>= 1.0.0`,
    dependencies: [],
    commands: [],
    permissions: ['commands:register', 'logs:write', 'storage:plugin'],
    access: 'PUBLIC',
  };

  // Optional JSDoc metadata (@name, @displayName, @version, @author, @description, @commands, @access, @minCuyaraVersion)
  const tagRx = /^\s*\*\s*@(id|name|displayName|version|author|developer|description|category|commands|permissions|access|minCuyaraVersion|compatibility)\s+(.+)$/gim;
  let match: RegExpExecArray | null;
  while ((match = tagRx.exec(sourceCode)) !== null) {
    const key = match[1].trim();
    const val = match[2].trim();
    if (!val) continue;
    if (key === 'commands' || key === 'permissions') {
      meta[key] = val.split(',').map((s) => s.trim().replace(/^[.#!/]+/, '')).filter(Boolean);
    } else if (key === 'access') {
      meta.access = val.toUpperCase() === 'OWNER' ? 'OWNER' : 'PUBLIC';
    } else {
      meta[key] = val;
    }
  }

  // Optional static manifest block `export const manifest = { ... }` parsed purely as data (no code execution)
  const manifestBlock = /export\s+const\s+manifest\s*=\s*(\{[\s\S]*?\})\s*;?/m.exec(sourceCode);
  if (manifestBlock?.[1]) {
    const parsed = parseStaticManifestObjectLiteral(manifestBlock[1]);
    if (parsed && typeof parsed === 'object') {
      Object.assign(meta, parsed);
    }
  }

  if (!meta.displayName) meta.displayName = meta.name;
  if (!meta.author) meta.author = meta.developer;
  if (!meta.developer) meta.developer = meta.author;
  return meta;
}

interface DiscoveredExternalManifest {
  pluginDir: string;
  entryFileName?: string;
  sourceType: 'DIRECTORY' | 'SINGLE_FILE';
  id: string;
  manifest: Record<string, unknown>;
  fileConfig: Record<string, unknown>;
  readme?: string;
  minVer: string;
  compatible: boolean;
  dependencies: string[];
  enabled: boolean;
  manifestValidationError?: string;
  rec: PluginRuntimeRecord;
}

export class OpenPluginHost {
  private readonly storageRootDir: string;
  private readonly pluginDataRootDir: string;
  private readonly registryPath: string;
  private readonly backupsPath: string;
  private readonly pluginsDir: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private readonly trustStore: PluginTrustStore;
  private runtimeCallbacks: PluginHostRuntimeCallbacks = {};

  private overrides: PersistedRegistryState['overrides'] = {};
  private history: PluginHistoryEntry[] = [];
  private configBackups: PluginConfigBackupSnapshot[] = [];
  private records = new Map<string, PluginRuntimeRecord>();
  private pluginMetrics = new Map<
    string,
    {
      execCount: number;
      timeoutCount: number;
      totalDurationMs: number;
      maxDurationMs: number;
      lastExecutedAtMs: number | null;
    }
  >();
  private externalCommands = new Map<string, { pluginId: string; handler: ExternalCommandHandler }>();
  private externalHooks = new Map<string, Array<{ pluginId: string; handler: ExternalEventHandler }>>();
  private pluginDisposers = new Map<string, PluginDisposer[]>();
  private pluginLogs = new Map<string, string[]>();
  private lifecycleQueue: Promise<unknown> = Promise.resolve();
  private disposed = false;
  private initializationStatus: 'IDLE' | 'INITIALIZING' | 'READY' | 'DEGRADED' = 'IDLE';
  private lastInitializedAtMs: number | null = null;
  private initDurationMs: number | null = null;
  private lastInitError: string | null = null;

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger,
    pluginsDir = path.resolve(process.cwd(), 'plugins'),
    runtimeCallbacks: PluginHostRuntimeCallbacks = {}
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.storageRootDir = resolvedRoot;
    this.pluginDataRootDir = resolveSafeSubpath(resolvedRoot, 'plugin-storage');
    fs.mkdirSync(this.pluginDataRootDir, { recursive: true });
    this.registryPath = resolveSafeSubpath(resolvedRoot, 'plugins-registry.json');
    this.backupsPath = resolveSafeSubpath(resolvedRoot, 'plugin-config-backups.json');
    this.pluginsDir = path.resolve(pluginsDir);
    this.configManager = configManager;
    this.logger = logger;
    this.trustStore = new PluginTrustStore(resolvedRoot);
    this.runtimeCallbacks = runtimeCallbacks;
    this.loadPersisted();
  }

  setRuntimeCallbacks(callbacks: PluginHostRuntimeCallbacks): void {
    this.runtimeCallbacks = callbacks;
  }

  isPluginActive(pluginId: string): boolean {
    const rec = this.records.get(pluginId);
    if (!rec) return false;
    if (rec.configFlagKey) {
      return Boolean(this.configManager.get()[rec.configFlagKey]);
    }
    return Boolean(rec.enabled && rec.status === 'ACTIVE');
  }

  private emitPluginTelemetry(
    severity: 'INFO' | 'WARN' | 'ERROR',
    eventType: string,
    pluginId: string,
    message: string,
    outcome: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'INFO' = 'INFO',
    metadata?: Record<string, unknown>
  ): void {
    this.runtimeCallbacks.telemetryBus?.emit({
      source: 'PLUGIN',
      category: 'PLUGIN_SANDBOX',
      eventType,
      severity,
      botId: this.runtimeCallbacks.botId,
      outcome,
      message,
      metadata: { pluginId, ...(metadata ?? {}) },
    });
  }

  private runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.lifecycleQueue.then(fn, fn);
    this.lifecycleQueue = next.catch(() => undefined);
    return next;
  }

  private loadPersisted(): void {
    if (!fs.existsSync(this.registryPath)) {
      this.savePersisted();
    } else {
      try {
        const raw = JSON.parse(fs.readFileSync(this.registryPath, 'utf8')) as Partial<PersistedRegistryState>;
        this.overrides = raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : {};
        this.history = Array.isArray(raw.history) ? raw.history.slice(0, 150) : [];
      } catch {
        this.overrides = {};
        this.history = [];
      }
    }

    if (fs.existsSync(this.backupsPath)) {
      try {
        const rawBackups = JSON.parse(fs.readFileSync(this.backupsPath, 'utf8')) as unknown;
        this.configBackups = Array.isArray(rawBackups)
          ? (rawBackups as PluginConfigBackupSnapshot[]).slice(0, 50)
          : [];
      } catch {
        this.configBackups = [];
      }
    }
  }

  private savePersisted(): void {
    if (this.disposed || !fs.existsSync(this.storageRootDir)) return;
    const tmp = `${this.registryPath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ overrides: this.overrides, history: this.history.slice(0, 150) }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.registryPath);

    const tmpBackups = `${this.backupsPath}.tmp`;
    fs.writeFileSync(tmpBackups, JSON.stringify(this.configBackups.slice(0, 50), null, 2), 'utf8');
    fs.renameSync(tmpBackups, this.backupsPath);
  }

  async shutdown(): Promise<void> {
    this.disposed = true;
    await this.runExclusive(async () => {
      await this.disposeAllExternalPlugins();
    });
  }

  private pushHistory(
    pluginId: string,
    action: PluginHistoryEntry['action'],
    detail: string
  ): void {
    const entry: PluginHistoryEntry = {
      id: `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      pluginId,
      action,
      detail,
      timestampMs: Date.now(),
    };
    this.history = [entry, ...this.history].slice(0, 150);
  }

  private async disposePluginResources(pluginId: string): Promise<void> {
    // 1. Run registered onDispose callbacks safely
    const disposers = this.pluginDisposers.get(pluginId) ?? [];
    this.pluginDisposers.delete(pluginId);
    for (const fn of disposers) {
      try {
        await fn();
      } catch (err) {
        this.logger.push(
          'WARN',
          'PLUGIN',
          `Cleanup disposer plugin "${pluginId}" gagal: ${err instanceof Error ? err.message : 'Cleanup error'}`
        );
      }
    }

    // 2. Purge all commands belonging to this plugin
    for (const [cmd, entry] of this.externalCommands.entries()) {
      if (entry.pluginId === pluginId) {
        this.externalCommands.delete(cmd);
      }
    }

    // 3. Purge all event hooks belonging to this plugin
    for (const [evt, list] of this.externalHooks.entries()) {
      const filtered = list.filter((item) => item.pluginId !== pluginId);
      if (filtered.length === 0) {
        this.externalHooks.delete(evt);
      } else {
        this.externalHooks.set(evt, filtered);
      }
    }
  }

  private async disposeAllExternalPlugins(): Promise<void> {
    const ids = new Set<string>([
      ...this.pluginDisposers.keys(),
      ...Array.from(this.externalCommands.values()).map((c) => c.pluginId),
      ...Array.from(this.externalHooks.values()).flatMap((arr) => arr.map((x) => x.pluginId)),
    ]);
    for (const id of ids) {
      await this.disposePluginResources(id);
    }
    this.externalCommands.clear();
    this.externalHooks.clear();
    this.pluginDisposers.clear();
  }

  async initializeAll(): Promise<void> {
    this.initializationStatus = 'INITIALIZING';
    const startedAtMs = Date.now();
    try {
      await this.runExclusive(() => this.initializeAllInternal());
      if (!this.disposed) {
        const hasErrorPlugin = Array.from(this.records.values()).some(
          (r) => r.status === 'ERROR' || r.status === 'INCOMPATIBLE'
        );
        this.initializationStatus = hasErrorPlugin ? 'DEGRADED' : 'READY';
        this.lastInitializedAtMs = Date.now();
        this.initDurationMs = Math.max(0, this.lastInitializedAtMs - startedAtMs);
        this.lastInitError = null;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Plugin registry initialization error';
      this.initializationStatus = 'DEGRADED';
      this.lastInitializedAtMs = Date.now();
      this.initDurationMs = Math.max(0, this.lastInitializedAtMs - startedAtMs);
      this.lastInitError = msg;
      this.logger.push('ERROR', 'PLUGIN', `Inisialisasi Plugin Registry mengalami gangguan terisolasi: ${msg}`);
    }
  }

  private async initializeAllInternal(): Promise<void> {
    if (this.disposed) return;
    await this.disposeAllExternalPlugins();
    this.records.clear();
    globalEsmImportSequence += 1;

    const coreCfg = this.configManager.get();

    // 1. Built-in modular descriptors synced with ConfigManager
    for (const desc of BUILTIN_PLUGIN_DESCRIPTORS) {
      const ov = this.overrides[desc.id] ?? {};
      const enabledFromCfg = desc.configFlagKey
        ? Boolean(coreCfg[desc.configFlagKey])
        : ov.enabled ?? desc.defaultEnabled;

      this.records.set(desc.id, {
        id: desc.id,
        name: desc.name,
        displayName: desc.name,
        version: desc.version,
        description: desc.description,
        developer: desc.developer,
        author: desc.developer,
        compatibility: `CUYARA Core >= ${desc.minCuyaraVersion}`,
        category: desc.category,
        icon: desc.icon,
        minCuyaraVersion: desc.minCuyaraVersion,
        dependencies: [...desc.dependencies],
        commands: [...desc.commands],
        permissions: [...desc.permissions],
        enabled: enabledFromCfg,
        isBuiltIn: true,
        requiresRestart: Boolean(desc.requiresRestart),
        status: enabledFromCfg ? 'ACTIVE' : 'DISABLED',
        trustLevel: 'BUILTIN',
        lastError: ov.lastError ?? null,
        errorCount: ov.errorCount ?? 0,
        config: { ...desc.defaultConfig, ...(ov.config ?? {}) },
        access: desc.configFlagKey ? 'OWNER' : 'PUBLIC',
        configFlagKey: desc.configFlagKey,
      });
    }

    // 2. Two-pass external plugin discovery (supports both directory plugins and single-file plugins/*.js)
    const discovered: DiscoveredExternalManifest[] = [];
    if (fs.existsSync(this.pluginsDir)) {
      const entries = fs.readdirSync(this.pluginsDir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      for (const dirEntry of entries) {
        if (dirEntry.name.startsWith('_')) continue;
        if (dirEntry.isDirectory()) {
          const parsed = this.discoverExternalPluginManifest(path.join(this.pluginsDir, dirEntry.name));
          if (parsed) discovered.push(parsed);
        } else if (dirEntry.isFile() && /\.(?:js|mjs)$/i.test(dirEntry.name)) {
          const parsed = this.discoverSingleFilePlugin(path.join(this.pluginsDir, dirEntry.name));
          if (parsed) discovered.push(parsed);
        }
      }
    }

    // Register all discovered metadata first so dependency lookups see every plugin
    for (const item of discovered) {
      this.records.set(item.id, item.rec);
    }

    // Topological activation order for external plugins with dependencies
    const byId = new Map(discovered.map((d) => [d.id, d]));
    const visited = new Set<string>();
    const ordered: DiscoveredExternalManifest[] = [];
    const visit = (item: DiscoveredExternalManifest, stack: Set<string>) => {
      if (visited.has(item.id) || stack.has(item.id)) return;
      stack.add(item.id);
      for (const depId of item.dependencies) {
        const depItem = byId.get(depId);
        if (depItem) visit(depItem, stack);
      }
      stack.delete(item.id);
      visited.add(item.id);
      ordered.push(item);
    };
    for (const item of discovered) {
      visit(item, new Set());
    }

    // 3. Validate dependencies, syntax, and activate enabled external plugins inside isolated boundaries
    for (const item of ordered) {
      await this.activateExternalPlugin(item);
    }
  }

  private discoverSingleFilePlugin(fileAbs: string): DiscoveredExternalManifest | null {
    const fileName = path.basename(fileAbs);
    let sourceCode = '';
    try {
      sourceCode = fs.readFileSync(fileAbs, 'utf8');
    } catch {
      return null;
    }

    const manifest = parseSingleFilePluginHeader(fileAbs, sourceCode);
    const id = String(manifest.id || fileName.replace(/\.(?:js|mjs)$/i, ''))
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(id) || this.records.has(id)) {
      this.logger.push(
        'WARN',
        'PLUGIN',
        `Plugin single-file "${fileName}" dilewati karena ID "${id}" tidak valid atau duplikat.`
      );
      return null;
    }

    const minVer = String(manifest.minCuyaraVersion || '1.0.0');
    const compatible = compareSemver(CUYARA_CORE_VERSION, minVer) >= 0;
    const dependencies = Array.isArray(manifest.dependencies)
      ? manifest.dependencies.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
      : [];
    const defaultCfg =
      manifest.defaultConfig && typeof manifest.defaultConfig === 'object'
        ? (manifest.defaultConfig as Record<string, unknown>)
        : {};
    const ov = this.overrides[id] ?? {};
    const enabled = ov.enabled !== undefined ? ov.enabled : true;

    const rec: PluginRuntimeRecord = {
      id,
      name: String(manifest.name || id),
      displayName: String(manifest.displayName || manifest.name || id),
      version: String(manifest.version || '1.0.0'),
      description: String(manifest.description || `Single-file plugin (${fileName})`),
      developer: String(manifest.author || manifest.developer || 'Custom Developer'),
      author: String(manifest.author || manifest.developer || 'Custom Developer'),
      compatibility: String(manifest.compatibility || `CUYARA Core >= ${minVer}`),
      category: (String(manifest.category || 'CUSTOM').toUpperCase() as PluginCategory) || 'CUSTOM',
      icon: String(manifest.icon || 'Puzzle'),
      minCuyaraVersion: minVer,
      dependencies,
      commands: Array.isArray(manifest.commands) ? manifest.commands.map((c) => String(c)) : [],
      permissions: Array.isArray(manifest.permissions)
        ? manifest.permissions.map((p) => String(p))
        : ['commands:register', 'logs:write', 'storage:plugin'],
      enabled,
      isBuiltIn: false,
      requiresRestart: Boolean(manifest.requiresRestart),
      status: !compatible ? 'INCOMPATIBLE' : enabled ? 'ACTIVE' : ov.lastError ? 'ERROR' : 'DISABLED',
      lastError: compatible ? ov.lastError ?? null : `Butuh CUYARA Core >= ${minVer}`,
      errorCount: ov.errorCount ?? 0,
      config: { ...defaultCfg, ...(ov.config ?? {}) },
      configSchema:
        manifest.configSchema && typeof manifest.configSchema === 'object'
          ? (manifest.configSchema as Record<string, unknown>)
          : undefined,
      sourcePath: path.relative(process.cwd(), fileAbs),
      pluginSourceType: 'SINGLE_FILE',
      access: String(manifest.access || 'PUBLIC').toUpperCase() === 'OWNER' ? 'OWNER' : 'PUBLIC',
    };

    return {
      pluginDir: path.dirname(fileAbs),
      entryFileName: fileName,
      sourceType: 'SINGLE_FILE',
      id,
      manifest,
      fileConfig: defaultCfg,
      minVer,
      compatible,
      dependencies,
      enabled,
      rec,
    };
  }

  private discoverExternalPluginManifest(pluginDir: string): DiscoveredExternalManifest | null {
    const folderName = path.basename(pluginDir);
    const manifestPath = path.join(pluginDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) return null;

    let manifest: Record<string, unknown>;
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'JSON error';
      const fallbackId = folderName.toLowerCase().replace(/[^a-z0-9-_]/g, '-') || 'invalid-plugin';
      this.logger.push('ERROR', 'PLUGIN', `Manifest plugin "${folderName}" tidak valid: ${reason}`);
      this.records.set(fallbackId, {
        id: fallbackId,
        name: folderName,
        version: '0.0.0',
        description: 'Manifest JSON tidak valid.',
        developer: 'Unknown',
        category: 'CUSTOM',
        icon: 'Puzzle',
        minCuyaraVersion: '1.0.0',
        dependencies: [],
        commands: [],
        permissions: [],
        enabled: false,
        isBuiltIn: false,
        requiresRestart: false,
        status: 'ERROR',
        lastError: `Manifest JSON error: ${reason}`,
        errorCount: 1,
        config: {},
        sourcePath: path.relative(process.cwd(), pluginDir),
      });
      return null;
    }

    const id = String(manifest.id || folderName)
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(id) || this.records.has(id)) {
      this.logger.push(
        'WARN',
        'PLUGIN',
        `Plugin "${folderName}" dilewati karena ID "${id}" tidak valid atau duplikat.`
      );
      return null;
    }

    const validationErrors = manifest.manifestVersion === 1 ? validatePluginManifestV1(manifest) : [];
    if (manifest.manifestVersion === 1 && typeof manifest.waAgentApiVersion === 'string') {
      const hostMajor = Number(CUYARA_CORE_VERSION.split('.')[0]);
      const apiMajor = Number(manifest.waAgentApiVersion.split('.')[0]);
      if (hostMajor !== apiMajor) validationErrors.push(`WA-AGENT API major ${apiMajor} tidak cocok dengan ${hostMajor}.`);
    }
    const manifestValidationError = validationErrors.length ? validationErrors.join(' ') : undefined;
    const minVer = String(manifest.minCuyaraVersion || '1.0.0');
    const compatible = compareSemver(CUYARA_CORE_VERSION, minVer) >= 0;
    const dependencies = Array.isArray(manifest.dependencies)
      ? manifest.dependencies.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
      : [];

    const configPath = path.join(pluginDir, 'config.json');
    let fileConfig: Record<string, unknown> = {};
    if (fs.existsSync(configPath)) {
      try {
        fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
      } catch {
        fileConfig = {};
      }
    }

    const readmePath = path.join(pluginDir, 'README.md');
    const readme = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : undefined;

    const ov = this.overrides[id] ?? {};
    const enabled = ov.enabled !== undefined ? ov.enabled : manifest.activation !== 'disabled';

    const rec: PluginRuntimeRecord = {
      id,
      name: String(manifest.name || id),
      displayName: String(manifest.displayName || manifest.name || id),
      version: String(manifest.version || '1.0.0'),
      description: String(manifest.description || ''),
      developer: String(manifest.developer || manifest.author || 'Third-Party Developer'),
      author: String(manifest.author || manifest.developer || 'Third-Party Developer'),
      compatibility: String(manifest.compatibility || `CUYARA Core >= ${minVer}`),
      category: (String(manifest.category || 'CUSTOM').toUpperCase() as PluginCategory) || 'CUSTOM',
      icon: String(manifest.icon || 'Puzzle'),
      minCuyaraVersion: minVer,
      dependencies,
      commands: Array.isArray(manifest.commands) ? manifest.commands.map((c) => String(c)) : [],
      permissions: Array.isArray(manifest.permissions)
        ? manifest.permissions.map((p) => String(p))
        : ['commands:register'],
      enabled,
      isBuiltIn: false,
      requiresRestart: Boolean(manifest.requiresRestart),
      status: manifestValidationError ? 'ERROR' : !compatible ? 'INCOMPATIBLE' : enabled ? 'ACTIVE' : ov.lastError ? 'ERROR' : 'DISABLED',
      lastError: manifestValidationError ?? (compatible ? ov.lastError ?? null : `Butuh CUYARA Core >= ${minVer}`),
      errorCount: ov.errorCount ?? 0,
      config: { ...fileConfig, ...(ov.config ?? {}) },
      configSchema:
        manifest.configSchema && typeof manifest.configSchema === 'object'
          ? (manifest.configSchema as Record<string, unknown>)
          : undefined,
      sourcePath: path.relative(process.cwd(), pluginDir),
      readme,
      pluginSourceType: 'DIRECTORY',
      access: String(manifest.access || 'PUBLIC').toUpperCase() === 'OWNER' ? 'OWNER' : 'PUBLIC',
    };

    return {
      pluginDir,
      sourceType: 'DIRECTORY',
      id,
      manifest,
      fileConfig,
      readme,
      minVer,
      compatible,
      dependencies,
      enabled,
      manifestValidationError,
      rec,
    };
  }

  private isolatePluginLoadFailure(
    rec: PluginRuntimeRecord,
    errMsg: string,
    status: 'ERROR' | 'INCOMPATIBLE' = 'ERROR'
  ): void {
    rec.status = status;
    rec.errorCount += 1;
    rec.lastError = errMsg;
    rec.enabled = false;
    this.overrides[rec.id] = {
      ...(this.overrides[rec.id] ?? {}),
      enabled: false,
      errorCount: rec.errorCount,
      lastError: errMsg,
    };
    this.pushHistory(rec.id, 'ERROR', `Isolasi error (${status}): ${errMsg}`);
    this.savePersisted();
    this.logger.push('ERROR', 'PLUGIN', `Plugin "${rec.id}" (${rec.name}) gagal dimuat: ${errMsg}`);
  }

  private buildPluginSandboxApi(id: string, format: 'ESM' | 'CJS_LEGACY', permissions: string[]) {
    const pluginStorageDir = resolveSafeSubpath(this.pluginDataRootDir, id);
    const disposers: PluginDisposer[] = [];
    const onLoadCallbacks: Array<() => Promise<void> | void> = [];
    this.pluginDisposers.set(id, disposers);

    const PERM_ALIASES: Record<string, string[]> = {
      'commands:register': ['commands:register', 'command:register'],
      'command:register': ['commands:register', 'command:register'],
      'messages:send': ['messages:send', 'message:send'],
      'message:send': ['messages:send', 'message:send'],
      'messages:read': ['messages:read', 'hook:message', 'events:subscribe'],
      'hook:message': ['messages:read', 'hook:message', 'events:subscribe'],
      'events:subscribe': ['events:subscribe', 'messages:read', 'hook:message'],
      'logs:write': ['logs:write', 'log:write'],
      'log:write': ['logs:write', 'log:write'],
      'storage:plugin': ['storage:plugin', 'storage:write'],
      'storage:write': ['storage:plugin', 'storage:write'],
      'status:read': ['status:read'],
      'business:read': ['business:read'],
      'business:write': ['business:write'],
    };

    const hasPermission = (perm: string) => {
      if (permissions.length === 0) return false;
      const accepted = PERM_ALIASES[perm] ?? [perm];
      return accepted.some(
        (candidate) => candidate !== '*' && candidate !== 'all' && permissions.includes(candidate)
      );
    };

    const registerHookInternal = (eventName: string, handler: ExternalEventHandler) => {
      if (typeof handler !== 'function') {
        throw new Error(`Handler event "${eventName}" di plugin "${id}" harus berupa function.`);
      }
      if (!hasPermission('messages:read') && !hasPermission('events:subscribe')) {
        this.emitPluginTelemetry(
          'WARN',
          'PLUGIN_PERMISSION_DENIED',
          id,
          `Plugin "${id}" ditolak saat mendaftarkan event "${eventName}" (izin kurang).`,
          'BLOCKED',
          { eventName }
        );
        throw new Error(`Plugin "${id}" tidak memiliki izin events:subscribe atau messages:read.`);
      }
      const keys = normalizeEventAliases(eventName);
      for (const k of keys) {
        const list = this.externalHooks.get(k) ?? [];
        if (!list.some((entry) => entry.pluginId === id && entry.handler === handler)) {
          list.push({ pluginId: id, handler });
          this.externalHooks.set(k, list);
        }
      }
      return () => {
        for (const k of keys) {
          const list = this.externalHooks.get(k) ?? [];
          const next = list.filter((entry) => !(entry.pluginId === id && entry.handler === handler));
          if (next.length === 0) this.externalHooks.delete(k);
          else this.externalHooks.set(k, next);
        }
      };
    };

    const assertStoragePermission = () => {
      if (!hasPermission('storage:plugin')) {
        this.emitPluginTelemetry(
          'WARN',
          'PLUGIN_PERMISSION_DENIED',
          id,
          `Plugin "${id}" ditolak mengakses storage:plugin.`,
          'BLOCKED'
        );
        throw new Error(`Plugin "${id}" membutuhkan permission "storage:plugin" di manifest.json.`);
      }
    };

    const sandboxApi = {
      pluginId: id,
      coreVersion: CUYARA_CORE_VERSION,
      format,
      get config() {
        return { ...(recordsRef.get(id)?.config ?? {}) };
      },
      getConfig: () => ({ ...(this.records.get(id)?.config ?? {}) }),
      log: (severity: 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR', msg: string) => {
        if (!hasPermission('logs:write')) {
          this.emitPluginTelemetry(
            'WARN',
            'PLUGIN_PERMISSION_DENIED',
            id,
            `Plugin "${id}" ditolak menulis log tanpa izin logs:write.`,
            'BLOCKED'
          );
          throw new Error(`Plugin "${id}" tidak memiliki izin logs:write.`);
        }
        const safeSev =
          severity === 'ERROR' || severity === 'WARN' || severity === 'SUCCESS' ? severity : 'INFO';
        const formatted = `[${id}] ${String(msg).slice(0, 400)}`;
        const prevLogs = this.pluginLogs.get(id) ?? [];
        this.pluginLogs.set(id, [`[${safeSev}] ${String(msg).slice(0, 220)}`, ...prevLogs].slice(0, 15));
        this.logger.push(safeSev, 'PLUGIN', formatted);
      },
      onLoad: (fn: () => Promise<void> | void) => {
        if (typeof fn === 'function') {
          onLoadCallbacks.push(fn);
        }
      },
      onUnload: (fn: PluginDisposer) => {
        if (typeof fn === 'function') {
          disposers.push(fn);
        }
      },
      onMessage: (handler: ExternalEventHandler) => {
        return registerHookInternal('incoming_message', handler);
      },
      registerCommand: (cmdName: string, handler: ExternalCommandHandler) => {
        const clean = String(cmdName || '').trim().toLowerCase().replace(/^[.#!/]+/, '');
        if (!clean) {
          throw new Error(`Plugin "${id}" mencoba mendaftarkan nama command kosong.`);
        }
        if (typeof handler !== 'function') {
          throw new Error(`Handler command "${clean}" di plugin "${id}" harus berupa function.`);
        }
        if (!hasPermission('commands:register')) {
          this.emitPluginTelemetry(
            'WARN',
            'PLUGIN_PERMISSION_DENIED',
            id,
            `Plugin "${id}" ditolak mendaftarkan command "#${clean}" tanpa izin commands:register.`,
            'BLOCKED',
            { command: clean }
          );
          throw new Error(`Plugin "${id}" tidak memiliki izin commands:register.`);
        }
        if (PROTECTED_CORE_COMMANDS.has(clean)) {
          throw new Error(`Command "${clean}" adalah command inti CUYARA Core dan tidak boleh ditimpa.`);
        }
        const existing = this.externalCommands.get(clean);
        if (existing && existing.pluginId !== id) {
          throw new Error(`Command "${clean}" sudah digunakan oleh plugin "${existing.pluginId}".`);
        }
        this.externalCommands.set(clean, { pluginId: id, handler });
        return () => {
          const cur = this.externalCommands.get(clean);
          if (cur && cur.pluginId === id) {
            this.externalCommands.delete(clean);
          }
        };
      },
      onEvent: (eventName: string, handler: ExternalEventHandler) => {
        return registerHookInternal(eventName, handler);
      },
      onDispose: (fn: PluginDisposer) => {
        if (typeof fn === 'function') {
          disposers.push(fn);
        }
      },
      storage: Object.freeze({
        getDataDir: () => {
          assertStoragePermission();
          fs.mkdirSync(pluginStorageDir, { recursive: true });
          return pluginStorageDir;
        },
        readJson: <T = unknown>(fileName: string, fallback: T): T => {
          assertStoragePermission();
          fs.mkdirSync(pluginStorageDir, { recursive: true });
          const target = resolveSafeSubpath(pluginStorageDir, fileName);
          if (!fs.existsSync(target)) return fallback;
          try {
            return JSON.parse(fs.readFileSync(target, 'utf8')) as T;
          } catch {
            return fallback;
          }
        },
        writeJson: (fileName: string, data: unknown) => {
          assertStoragePermission();
          fs.mkdirSync(pluginStorageDir, { recursive: true });
          const target = resolveSafeSubpath(pluginStorageDir, fileName);
          fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf8');
        },
      }),
      getBotStatus: () => {
        if (!hasPermission('status:read')) {
          this.emitPluginTelemetry(
            'WARN',
            'PLUGIN_PERMISSION_DENIED',
            id,
            `Plugin "${id}" ditolak membaca getBotStatus tanpa izin status:read.`,
            'BLOCKED'
          );
          throw new Error(`Plugin "${id}" tidak memiliki izin status:read.`);
        }
        if (this.runtimeCallbacks.getBotStatus) {
          return this.runtimeCallbacks.getBotStatus();
        }
        return {
          connectionState: 'UNKNOWN',
          connectedName: null,
          coreVersion: CUYARA_CORE_VERSION,
        };
      },
      sendMessage: async (targetJid: string, text: string) => {
        if (!hasPermission('messages:send')) {
          this.emitPluginTelemetry(
            'WARN',
            'PLUGIN_PERMISSION_DENIED',
            id,
            `Plugin "${id}" ditolak memanggil sendMessage tanpa izin messages:send.`,
            'BLOCKED'
          );
          throw new Error(`Plugin "${id}" membutuhkan permission "messages:send" di manifest.json.`);
        }
        if (!this.runtimeCallbacks.sendMessage) {
          throw new Error('Runtime WhatsApp socket belum aktif untuk mengirim pesan.');
        }
        await this.runtimeCallbacks.sendMessage(targetJid, String(text ?? ''));
      },
    };
    Object.freeze(sandboxApi);
    const recordsRef = this.records;
    return { sandboxApi, onLoadCallbacks };
  }

  private async activateExternalPlugin(item: DiscoveredExternalManifest): Promise<void> {
    const { pluginDir, id, manifest, compatible, dependencies, enabled, rec } = item;

    if (item.manifestValidationError) {
      rec.enabled = false;
      this.logger.push('ERROR', 'PLUGIN', `Manifest plugin "${id}" ditolak: ${item.manifestValidationError}`);
      return;
    }

    if (!compatible) {
      this.logger.push('WARN', 'PLUGIN', `Plugin "${id}" tidak kompatibel: ${rec.lastError}`);
      return;
    }

    const entryName =
      item.sourceType === 'SINGLE_FILE' && item.entryFileName
        ? item.entryFileName
        : String(manifest.entry || 'index.js');
    let entryAbs: string;
    try {
      entryAbs = resolveSafeSubpath(pluginDir, entryName);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid plugin entry path';
      this.isolatePluginLoadFailure(rec, msg);
      return;
    }

    if (!fs.existsSync(entryAbs)) {
      this.isolatePluginLoadFailure(rec, `Entrypoint "${entryName}" tidak ditemukan.`);
      return;
    }

    // Fail-closed integrity & trust gate BEFORE any parsing, import(), or vm.Script execution
    const actualDigest = computePluginPackageDigest({
      sourceType: item.sourceType,
      pluginDir,
      entryFileName: entryName,
    });
    const trustLevel = this.trustStore.evaluateTrust({
      pluginId: id,
      actualDigest,
      isStoreCatalogMatch: isOfficialStoreCatalogDigest,
    });
    rec.trustLevel = trustLevel;
    if (actualDigest) {
      rec.codeSha256 = actualDigest;
    }

    if (trustLevel === 'UNTRUSTED') {
      await this.disposePluginResources(id);
      const blockedMsg =
        'Plugin eksternal belum tepercaya (fail-closed): digest kode tidak cocok dengan katalog resmi atau belum mendapat persetujuan eksplisit Owner.';
      rec.status = 'ERROR';
      rec.enabled = false;
      rec.lastError = blockedMsg;
      this.pushHistory(
        id,
        'TRUST_BLOCKED',
        `${blockedMsg} (sha256=${actualDigest ? actualDigest.slice(0, 12) : 'unknown'})`
      );
      this.emitPluginTelemetry(
        'WARN',
        'PLUGIN_UNTRUSTED_BLOCKED',
        id,
        `Eksekusi plugin "${id}" diblokir fail-closed (status=${trustLevel}).`,
        'BLOCKED',
        { trustLevel, sha256: actualDigest }
      );
      this.logger.push('WARN', 'PLUGIN', `Plugin "${id}" diblokir (fail-closed / UNTRUSTED).`);
      return;
    }

    // Dependency verification across all discovered + built-in plugins
    const missingDeps = dependencies.filter((depId) => !this.records.has(depId));
    if (missingDeps.length > 0) {
      rec.status = 'INCOMPATIBLE';
      rec.lastError = `Dependency tidak ditemukan: ${missingDeps.join(', ')}`;
      rec.enabled = false;
      this.logger.push('ERROR', 'PLUGIN', `Plugin "${id}" incompatible: ${rec.lastError}`);
      return;
    }

    const failedDeps = dependencies.filter((depId) => {
      const dep = this.records.get(depId);
      return dep && (dep.status === 'ERROR' || dep.status === 'INCOMPATIBLE');
    });
    if (failedDeps.length > 0 && enabled) {
      const reason = `Dependency bermasalah/nonaktif: ${failedDeps.join(', ')}`;
      this.isolatePluginLoadFailure(rec, reason, 'INCOMPATIBLE');
      return;
    }

    const sourceCode = fs.readFileSync(entryAbs, 'utf8');
    const validation = await validatePluginSourceCode(sourceCode, { allowLegacyCjs: true });
    if (item.sourceType === 'DIRECTORY') {
      const entryRel = entryName.replace(/\\/g, '/').replace(/^\.\//, '');
      const helperFiles = listPluginHelperCodeFiles(pluginDir, new Set([entryRel]));
      for (const rel of helperFiles) {
        const libAbs = resolveSafeSubpath(pluginDir, rel);
        const libSrc = fs.readFileSync(libAbs, 'utf8');
        for (const rule of DISALLOWED_PLUGIN_PATTERNS) {
          if (rule.pattern.test(libSrc)) {
            validation.errors.push(`${rel}: ${rule.reason}`);
            validation.valid = false;
          }
        }
      }
    }
    rec.pluginFormat = validation.format === 'CJS_LEGACY' ? 'CJS_LEGACY' : 'ESM';

    if (!enabled) {
      return;
    }

    const disabledDeps = dependencies.filter((depId) => !this.records.get(depId)?.enabled);
    if (disabledDeps.length > 0) {
      rec.status = 'DISABLED';
      rec.enabled = false;
      rec.lastError = `Menunggu dependency aktif: ${disabledDeps.join(', ')}`;
      this.logger.push('WARN', 'PLUGIN', `Plugin "${id}" ditahan nonaktif (${rec.lastError}).`);
      return;
    }

    if (!validation.valid) {
      this.isolatePluginLoadFailure(rec, validation.errors.join(' | '));
      return;
    }

    await this.disposePluginResources(id);
    const { sandboxApi, onLoadCallbacks } = this.buildPluginSandboxApi(
      id,
      rec.pluginFormat,
      rec.permissions
    );

    const initTimeoutMs = this.getExecutionTimeoutMs(rec);
    try {
      if (validation.format === 'CJS_LEGACY') {
        await this.withPluginTimeout(
          () => this.executeLegacyCjsPlugin(entryAbs, sourceCode, rec, sandboxApi),
          initTimeoutMs,
          id,
          'init:cjs'
        );
        this.logger.push(
          'WARN',
          'PLUGIN',
          `Plugin "${id}" dimuat via Legacy CommonJS Adapter (disarankan migrasi ke ESM export default function initPlugin(api)).`
        );
      } else {
        const moduleUrl = `${pathToFileURL(entryAbs).href}?rev=${globalEsmImportSequence}`;
        const mod = (await this.withPluginTimeout(
          () => import(moduleUrl) as Promise<{ default?: (api: unknown) => unknown }>,
          initTimeoutMs,
          id,
          'import:esm'
        ));
        if (typeof mod.default !== 'function') {
          throw new Error('Entrypoint plugin wajib mengekspor default function initPlugin(api).');
        }
        await this.withPluginTimeout(
          () => Promise.resolve(mod.default!(sandboxApi)),
          initTimeoutMs,
          id,
          'init:esm'
        );
      }

      for (const cb of onLoadCallbacks) {
        await this.withPluginTimeout(() => Promise.resolve(cb()), initTimeoutMs, id, 'onLoad');
      }

      rec.status = 'ACTIVE';
      rec.lastError = null;
      if (this.overrides[id]) {
        this.overrides[id] = { ...this.overrides[id], lastError: null };
      }
      this.logger.push('SUCCESS', 'PLUGIN', `Plugin "${id}" aktif (${rec.pluginFormat}, ${trustLevel}).`);
    } catch (err) {
      await this.disposePluginResources(id);
      const errMsg = err instanceof Error ? err.message : 'Plugin initialization crashed';
      this.isolatePluginLoadFailure(rec, errMsg);
    }
  }

  private async executeLegacyCjsPlugin(
    entryAbs: string,
    sourceCode: string,
    rec: PluginRuntimeRecord,
    sandboxApi: ReturnType<OpenPluginHost['buildPluginSandboxApi']>['sandboxApi']
  ): Promise<void> {
    const pluginRoot = path.dirname(entryAbs);
    const localRequire = createRequire(entryAbs);
    const safeRequire = (specifier: string) => {
      const cleanSpec = String(specifier || '').trim();
      if (!cleanSpec.startsWith('./') || cleanSpec.includes('..')) {
        throw new Error(
          `Akses require("${specifier}") dilarang: hanya sub-modul lokal ./ di dalam folder plugin yang diizinkan.`
        );
      }
      const targetAbs = resolveSafeSubpath(pluginRoot, cleanSpec);
      if (!fs.existsSync(targetAbs) || !fs.statSync(targetAbs).isFile()) {
        throw new Error(`Sub-modul lokal "${specifier}" tidak ditemukan di folder plugin.`);
      }
      const ext = path.extname(targetAbs).toLowerCase();
      if (ext !== '.js' && ext !== '.cjs' && ext !== '.json') {
        throw new Error(`Ekstensi sub-modul "${specifier}" tidak diizinkan.`);
      }
      if (ext !== '.json') {
        const subSrc = fs.readFileSync(targetAbs, 'utf8');
        for (const rule of DISALLOWED_PLUGIN_PATTERNS) {
          if (rule.pattern.test(subSrc)) {
            throw new Error(`${cleanSpec}: ${rule.reason}`);
          }
        }
      }
      return localRequire(targetAbs);
    };

    const cjsModule: { exports: unknown } = { exports: {} };
    const sandboxContext = vm.createContext({
      module: cjsModule,
      exports: cjsModule.exports,
      require: safeRequire,
      __filename: entryAbs,
      __dirname: path.dirname(entryAbs),
      console: {
        log: (...args: unknown[]) => sandboxApi.log('INFO', args.map(String).join(' ')),
        warn: (...args: unknown[]) => sandboxApi.log('WARN', args.map(String).join(' ')),
        error: (...args: unknown[]) => sandboxApi.log('ERROR', args.map(String).join(' ')),
      },
      setTimeout,
      clearTimeout,
      Buffer,
      URL,
      URLSearchParams,
    }, { codeGeneration: { strings: false, wasm: false } });

    const script = new vm.Script(sourceCode, { filename: entryAbs });
    script.runInContext(sandboxContext, { timeout: 5000 });

    const exported = cjsModule.exports;
    if (typeof exported === 'function') {
      await (exported as (api: unknown) => unknown)(sandboxApi);
      return;
    }

    if (!exported || typeof exported !== 'object') {
      throw new Error('Legacy CommonJS plugin wajib mengekspor function(api) atau objek { onInit, onCommand, onEvent }.');
    }

    const legacyObj = exported as {
      id?: string;
      commands?: string[];
      command?: string;
      onInit?: (ctx: unknown) => Promise<void> | void;
      onCommand?: (ctx: unknown, args: string) => Promise<string | void> | string | void;
      onEvent?: (ctx: unknown, eventName: string, payload: Record<string, unknown>) => Promise<void> | void;
      onDispose?: (ctx: unknown) => Promise<void> | void;
    };

    const legacyCtx = {
      pluginId: rec.id,
      config: sandboxApi.getConfig(),
      getConfig: sandboxApi.getConfig,
      log: sandboxApi.log,
      storage: sandboxApi.storage,
      getBotStatus: sandboxApi.getBotStatus,
      sendMessage: sandboxApi.sendMessage,
    };

    if (typeof legacyObj.onInit === 'function') {
      await legacyObj.onInit(legacyCtx);
    }

    if (typeof legacyObj.onCommand === 'function') {
      const cmdCandidates = new Set<string>([
        ...rec.commands.map((c) => c.trim().toLowerCase()).filter(Boolean),
        ...(Array.isArray(legacyObj.commands) ? legacyObj.commands.map((c) => String(c).trim().toLowerCase()) : []),
        ...(legacyObj.command ? [String(legacyObj.command).trim().toLowerCase()] : []),
      ]);
      for (const cmd of cmdCandidates) {
        sandboxApi.registerCommand(cmd, async (cmdCtx) => {
          return legacyObj.onCommand!({ ...legacyCtx, ...cmdCtx }, cmdCtx.argsText);
        });
      }
    }

    if (typeof legacyObj.onEvent === 'function') {
      const forwardEvent = async (evtName: string, payload: Record<string, unknown>) => {
        await legacyObj.onEvent!(legacyCtx, evtName, payload);
      };
      sandboxApi.onEvent('message:incoming', (payload) => forwardEvent('message:incoming', payload));
      sandboxApi.onEvent('story_detected', (payload) => forwardEvent('story_detected', payload));
    }

    if (typeof legacyObj.onDispose === 'function') {
      sandboxApi.onDispose(() => legacyObj.onDispose!(legacyCtx));
    }
  }

  private computeCompatibilityIssues(rec: PluginRuntimeRecord): string[] {
    const issues: string[] = [];
    if (compareSemver(CUYARA_CORE_VERSION, rec.minCuyaraVersion) < 0) {
      issues.push(`Membutuhkan CUYARA Core >= v${rec.minCuyaraVersion}`);
    }
    for (const depId of rec.dependencies) {
      const dep = this.records.get(depId);
      if (!dep) {
        issues.push(`Dependency "${depId}" tidak ditemukan`);
      } else if (dep.status === 'ERROR' || dep.status === 'INCOMPATIBLE') {
        issues.push(`Dependency "${depId}" berstatus ${dep.status}`);
      }
    }
    if (!rec.isBuiltIn && rec.permissions.length === 0) {
      issues.push('Manifest permissions kosong (sandbox fail-closed memblokir API istimewa)');
    }
    if (!rec.isBuiltIn && rec.permissions.some((p) => p === '*' || p === 'all')) {
      issues.push('Wildcard permission "*" / "all" ditolak (gunakan izin spesifik per kapabilitas)');
    }
    if (rec.status === 'INCOMPATIBLE' && rec.lastError && !issues.includes(rec.lastError)) {
      issues.push(rec.lastError);
    }
    return issues;
  }

  private getExecutionTimeoutMs(rec: PluginRuntimeRecord): number {
    const raw = Number(rec.config?.executionTimeoutMs);
    if (Number.isFinite(raw) && raw >= 200) {
      return Math.min(60_000, Math.max(200, Math.floor(raw)));
    }
    return 8000;
  }

  private recordPluginMetric(pluginId: string, durationMs: number, timedOut = false): void {
    const cur = this.pluginMetrics.get(pluginId) ?? {
      execCount: 0,
      timeoutCount: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
      lastExecutedAtMs: null,
    };
    cur.execCount += 1;
    if (timedOut) cur.timeoutCount += 1;
    cur.totalDurationMs += Math.max(0, durationMs);
    cur.maxDurationMs = Math.max(cur.maxDurationMs, Math.max(0, durationMs));
    cur.lastExecutedAtMs = Date.now();
    this.pluginMetrics.set(pluginId, cur);
  }

  private async withPluginTimeout<T>(
    fn: () => Promise<T> | T,
    timeoutMs: number,
    pluginId: string,
    opLabel: string
  ): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        Promise.resolve().then(fn),
        new Promise<T>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(
              new Error(`PLUGIN_TIMEOUT:${pluginId}:${opLabel} melebihi batas ${timeoutMs}ms`)
            );
          }, timeoutMs);
          if (typeof timer.unref === 'function') timer.unref();
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  getSnapshot(): PluginRegistrySnapshot {
    const cfg = this.configManager.get();
    const list: PluginRuntimeRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.configFlagKey) {
        const flagVal = Boolean(cfg[rec.configFlagKey]);
        rec.enabled = flagVal;
        if (rec.status !== 'ERROR' && rec.status !== 'INCOMPATIBLE') {
          rec.status = flagVal ? 'ACTIVE' : 'DISABLED';
        }
      }
      const { configFlagKey: _omit, ...publicRec } = rec;
      const metric = this.pluginMetrics.get(rec.id);
      const issues = this.computeCompatibilityIssues(rec);
      list.push({
        ...publicRec,
        dependencies: [...rec.dependencies],
        commands: [...rec.commands],
        permissions: [...rec.permissions],
        config: { ...rec.config },
        recentLogs: [...(this.pluginLogs.get(rec.id) ?? [])],
        execCount: metric?.execCount ?? 0,
        timeoutCount: metric?.timeoutCount ?? 0,
        avgDurationMs:
          metric && metric.execCount > 0 ? Math.round(metric.totalDurationMs / metric.execCount) : 0,
        maxDurationMs: metric?.maxDurationMs ?? 0,
        lastExecutedAtMs: metric?.lastExecutedAtMs ?? null,
        executionTimeoutMs: this.getExecutionTimeoutMs(rec),
        permissionsEnforced: true,
        compatibilityOk: issues.length === 0,
        compatibilityIssues: issues,
      });
    }
    return {
      coreVersion: CUYARA_CORE_VERSION,
      plugins: list,
      history: this.history.map((h) => ({ ...h })),
      configBackups: this.configBackups.slice(0, 30).map((b) => ({
        ...b,
        config: { ...b.config },
      })),
      initializationStatus: this.initializationStatus,
      lastInitializedAtMs: this.lastInitializedAtMs,
      initDurationMs: this.initDurationMs,
      lastInitError: this.lastInitError,
    };
  }

  listConfigBackups(pluginId?: string): PluginConfigBackupSnapshot[] {
    const items = pluginId
      ? this.configBackups.filter((b) => b.pluginId === pluginId)
      : this.configBackups;
    return items.map((b) => ({ ...b, config: { ...b.config } }));
  }

  createConfigBackup(pluginId: string, reason = 'Manual snapshot'): PluginConfigBackupSnapshot {
    const rec = this.records.get(pluginId);
    if (!rec) throw new Error(`Plugin "${pluginId}" tidak ditemukan.`);
    const snap: PluginConfigBackupSnapshot = {
      id: `pcb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      pluginId: rec.id,
      pluginName: rec.name,
      version: rec.version,
      reason: String(reason || 'Manual snapshot').slice(0, 120),
      createdAtMs: Date.now(),
      config: JSON.parse(JSON.stringify(rec.config ?? {})) as Record<string, unknown>,
    };
    this.configBackups = [snap, ...this.configBackups].slice(0, 50);
    this.savePersisted();
    return { ...snap, config: { ...snap.config } };
  }

  async rollbackPluginConfig(backupId: string): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const target = this.configBackups.find((b) => b.id === backupId);
      if (!target) {
        throw new Error(`Backup konfigurasi plugin "${backupId}" tidak ditemukan.`);
      }
      const rec = this.records.get(target.pluginId);
      if (!rec) {
        throw new Error(`Plugin "${target.pluginId}" tidak terdaftar lagi.`);
      }

      // Preserve current config as a rollback-point backup before restoring
      const preRollback: PluginConfigBackupSnapshot = {
        id: `pcb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        pluginId: rec.id,
        pluginName: rec.name,
        version: rec.version,
        reason: `Pre-rollback safety snapshot (${target.id})`,
        createdAtMs: Date.now(),
        config: JSON.parse(JSON.stringify(rec.config ?? {})) as Record<string, unknown>,
      };

      rec.config = JSON.parse(JSON.stringify(target.config ?? {})) as Record<string, unknown>;
      this.overrides[rec.id] = {
        ...(this.overrides[rec.id] ?? {}),
        config: { ...rec.config },
      };

      if (!rec.isBuiltIn && rec.sourcePath && rec.pluginSourceType !== 'SINGLE_FILE') {
        try {
          const cfgFile = resolveSafeSubpath(this.pluginsDir, path.join(rec.id, 'config.json'));
          fs.writeFileSync(cfgFile, JSON.stringify(rec.config, null, 2), 'utf8');
        } catch {
          // Non-fatal
        }
      }

      this.configBackups = [preRollback, ...this.configBackups].slice(0, 50);
      this.pushHistory(
        rec.id,
        'CONFIG_ROLLBACK',
        `Config plugin "${rec.name}" dipulihkan dari snapshot ${target.id} (${target.reason}).`
      );
      this.savePersisted();
      this.logger.push('SUCCESS', 'PLUGIN', `Rollback config plugin "${rec.id}" selesai.`);
      this.emitPluginTelemetry(
        'INFO',
        'PLUGIN_CONFIG_ROLLBACK',
        rec.id,
        `Config plugin "${rec.name}" di-rollback ke snapshot ${target.id}.`,
        'SUCCESS',
        { backupId: target.id }
      );
      return this.getSnapshot();
    });
  }

  async approvePluginForOwner(
    pluginId: string,
    options: { acceptUntrustedRisk: boolean }
  ): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      if (options?.acceptUntrustedRisk !== true) {
        throw new Error(
          'Persetujuan eksplisit Owner (acceptUntrustedRisk: true) wajib sebelum menyetujui plugin eksternal.'
        );
      }
      const cleanId = String(pluginId || '').trim().toLowerCase();
      if (!cleanId) {
        throw new Error('Plugin ID wajib diisi.');
      }
      if (BUILTIN_PLUGIN_DESCRIPTORS.some((d) => d.id === cleanId)) {
        throw new Error('Plugin bawaan sudah tepercaya.');
      }

      let foundDigest: string | null = null;
      const folderDir = path.join(this.pluginsDir, cleanId);
      if (fs.existsSync(path.join(folderDir, 'manifest.json'))) {
        const manifest = JSON.parse(
          fs.readFileSync(path.join(folderDir, 'manifest.json'), 'utf8')
        ) as Record<string, unknown>;
        const entryName = String(manifest.entry || 'index.js');
        foundDigest = computePluginPackageDigest({
          sourceType: 'DIRECTORY',
          pluginDir: folderDir,
          entryFileName: entryName,
        });
      } else {
        for (const ext of ['.js', '.mjs']) {
          const singleAbs = path.join(this.pluginsDir, `${cleanId}${ext}`);
          if (fs.existsSync(singleAbs) && fs.statSync(singleAbs).isFile()) {
            foundDigest = computePluginPackageDigest({
              sourceType: 'SINGLE_FILE',
              pluginDir: this.pluginsDir,
              entryFileName: `${cleanId}${ext}`,
            });
            break;
          }
        }
        // Fallback scan for single-file plugin whose manifest.id differs from filename
        if (!foundDigest && fs.existsSync(this.pluginsDir)) {
          const entries = fs.readdirSync(this.pluginsDir, { withFileTypes: true });
          for (const d of entries) {
            if (!d.isFile() || !/\.(?:js|mjs)$/i.test(d.name)) continue;
            const parsed = this.discoverSingleFilePlugin(path.join(this.pluginsDir, d.name));
            if (parsed && parsed.id === cleanId) {
              foundDigest = computePluginPackageDigest({
                sourceType: 'SINGLE_FILE',
                pluginDir: this.pluginsDir,
                entryFileName: d.name,
              });
              break;
            }
          }
        }
      }

      if (!foundDigest) {
        throw new Error(`File paket plugin "${cleanId}" tidak ditemukan di plugins/.`);
      }

      this.trustStore.approveOwnerPlugin(cleanId, foundDigest);
      this.overrides[cleanId] = {
        ...(this.overrides[cleanId] ?? {}),
        enabled: true,
        lastError: null,
      };
      this.pushHistory(
        cleanId,
        'TRUST_APPROVED',
        `Owner menyetujui plugin eksternal "${cleanId}" (sha256=${foundDigest.slice(0, 12)}).`
      );
      this.emitPluginTelemetry(
        'INFO',
        'PLUGIN_TRUST_APPROVED',
        cleanId,
        `Owner menyetujui plugin eksternal "${cleanId}".`,
        'SUCCESS',
        { sha256: foundDigest }
      );
      this.savePersisted();
      await this.initializeAllInternal();
      return this.getSnapshot();
    });
  }

  async revokePluginApproval(pluginId: string): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const cleanId = String(pluginId || '').trim().toLowerCase();
      if (!cleanId) {
        throw new Error('Plugin ID wajib diisi.');
      }
      const rec = this.records.get(cleanId);
      if (!rec) {
        throw new Error(`Plugin "${cleanId}" tidak ditemukan.`);
      }
      if (rec.isBuiltIn) {
        throw new Error('Plugin bawaan tidak dapat dicabut persetujuannya.');
      }

      await this.disposePluginResources(cleanId);
      this.trustStore.revokeApproval(cleanId);
      this.overrides[cleanId] = {
        ...(this.overrides[cleanId] ?? {}),
        enabled: false,
      };
      this.pushHistory(
        cleanId,
        'TRUST_BLOCKED',
        `Owner mencabut persetujuan eksekusi plugin "${cleanId}".`
      );
      this.emitPluginTelemetry(
        'WARN',
        'PLUGIN_TRUST_REVOKED',
        cleanId,
        `Owner mencabut persetujuan plugin eksternal "${cleanId}".`,
        'BLOCKED'
      );
      this.savePersisted();
      await this.initializeAllInternal();
      return this.getSnapshot();
    });
  }

  async setPluginEnabled(pluginId: string, enabled: boolean): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const rec = this.records.get(pluginId);
      if (!rec) throw new Error(`Plugin "${pluginId}" tidak ditemukan.`);

      if (enabled) {
        if (!rec.isBuiltIn && rec.trustLevel === 'UNTRUSTED') {
          throw new Error(
            `Plugin "${rec.name}" berstatus UNTRUSTED (fail-closed) dan harus disetujui Owner sebelum diaktifkan.`
          );
        }
        for (const depId of rec.dependencies) {
          const dep = this.records.get(depId);
          if (!dep || !dep.enabled) {
            throw new Error(`Plugin "${rec.name}" membutuhkan plugin "${depId}" aktif terlebih dahulu.`);
          }
        }
      }

      if (rec.configFlagKey) {
        this.configManager.update({ [rec.configFlagKey]: enabled });
      }
      rec.enabled = enabled;
      rec.status = enabled ? 'ACTIVE' : 'DISABLED';
      rec.lastError = null;
      this.overrides[pluginId] = {
        ...(this.overrides[pluginId] ?? {}),
        enabled,
        lastError: null,
      };
      this.pushHistory(
        pluginId,
        enabled ? 'ENABLED' : 'DISABLED',
        `${rec.name} diubah ke ${enabled ? 'ACTIVE' : 'DISABLED'}`
      );
      this.savePersisted();

      if (!rec.isBuiltIn) {
        if (!enabled) {
          await this.disposePluginResources(pluginId);
        }
        await this.initializeAllInternal();
      }
      return this.getSnapshot();
    });
  }

  async bulkSetEnabled(enabled: boolean): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const configPatch: Partial<AutoReadStoryConfig> = {};
      for (const rec of this.records.values()) {
        if (rec.status === 'INCOMPATIBLE') continue;
        if (enabled && !rec.isBuiltIn && rec.trustLevel === 'UNTRUSTED') {
          continue;
        }
        if (rec.configFlagKey) {
          (configPatch as Record<string, unknown>)[rec.configFlagKey] = enabled;
        }
        rec.enabled = enabled;
        rec.status = enabled ? 'ACTIVE' : 'DISABLED';
        if (enabled) rec.lastError = null;
        this.overrides[rec.id] = {
          ...(this.overrides[rec.id] ?? {}),
          enabled,
          ...(enabled ? { lastError: null } : {}),
        };
      }
      if (Object.keys(configPatch).length > 0) {
        this.configManager.update(configPatch);
      }
      this.pushHistory(
        '*',
        enabled ? 'ENABLED' : 'DISABLED',
        enabled
          ? 'Plugin terverifikasi diaktifkan (plugin UNTRUSTED tetap diblokir fail-closed)'
          : 'Semua plugin dinonaktifkan (Disable All)'
      );
      this.savePersisted();
      await this.initializeAllInternal();
      return this.getSnapshot();
    });
  }

  async updatePluginConfig(
    pluginId: string,
    nextConfig: Record<string, unknown>
  ): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const rec = this.records.get(pluginId);
      if (!rec) throw new Error(`Plugin "${pluginId}" tidak ditemukan.`);
      // Auto-snapshot existing config before applying changes
      const autoBackup: PluginConfigBackupSnapshot = {
        id: `pcb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        pluginId: rec.id,
        pluginName: rec.name,
        version: rec.version,
        reason: 'Auto backup sebelum update config',
        createdAtMs: Date.now(),
        config: JSON.parse(JSON.stringify(rec.config ?? {})) as Record<string, unknown>,
      };
      this.configBackups = [autoBackup, ...this.configBackups].slice(0, 50);

      rec.config = { ...rec.config, ...nextConfig };
      this.overrides[pluginId] = {
        ...(this.overrides[pluginId] ?? {}),
        config: { ...rec.config },
      };

      if (!rec.isBuiltIn && rec.sourcePath && rec.pluginSourceType !== 'SINGLE_FILE') {
        try {
          const cfgFile = resolveSafeSubpath(this.pluginsDir, path.join(pluginId, 'config.json'));
          fs.writeFileSync(cfgFile, JSON.stringify(rec.config, null, 2), 'utf8');
        } catch {
          // Non-fatal if plugins dir is read-only.
        }
      }

      this.pushHistory(pluginId, 'CONFIG_CHANGED', `Konfigurasi plugin "${rec.name}" diperbarui (backup ${autoBackup.id} disimpan).`);
      this.savePersisted();
      this.emitPluginTelemetry(
        'INFO',
        'PLUGIN_CONFIG_UPDATED',
        pluginId,
        `Config plugin "${rec.name}" diperbarui.`,
        'SUCCESS',
        { backupId: autoBackup.id }
      );
      return this.getSnapshot();
    });
  }

  async validatePluginSubmission(input: {
    id?: string;
    code: string;
    commands?: string[];
    allowLegacyCjs?: boolean;
  }): Promise<PluginCodeValidationResult> {
    const result = await validatePluginSourceCode(input.code, {
      allowLegacyCjs: input.allowLegacyCjs ?? true,
    });
    const cleanId = String(input.id || '')
      .trim()
      .toLowerCase();
    if (cleanId) {
      if (!/^[a-z0-9][a-z0-9-_]{1,40}$/.test(cleanId)) {
        result.errors.push('ID plugin harus huruf kecil/angka/dash (2-41 karakter).');
      } else if (BUILTIN_PLUGIN_DESCRIPTORS.some((d) => d.id === cleanId)) {
        result.errors.push(`ID "${cleanId}" sudah dipakai oleh plugin bawaan.`);
      }
    }
    if (Array.isArray(input.commands)) {
      for (const cmd of input.commands) {
        const norm = String(cmd || '').trim().toLowerCase().replace(/^[.#!/]+/, '');
        if (norm && PROTECTED_CORE_COMMANDS.has(norm)) {
          result.errors.push(`Command "${norm}" adalah command inti CUYARA Core.`);
        }
      }
    }
    result.valid = result.errors.length === 0;
    return result;
  }

  getCustomPluginSource(pluginId: string): {
    id: string;
    name: string;
    version: string;
    description: string;
    commands: string[];
    code: string;
    configJson: string;
    format: 'ESM' | 'CJS_LEGACY' | 'UNKNOWN';
  } {
    const rec = this.records.get(pluginId);
    if (!rec) throw new Error(`Plugin "${pluginId}" tidak ditemukan.`);
    if (rec.isBuiltIn) throw new Error('Plugin bawaan tidak memiliki file sumber editable di plugins/.');

    if (rec.pluginSourceType === 'SINGLE_FILE' && rec.sourcePath) {
      const absSingle = path.resolve(process.cwd(), rec.sourcePath);
      const code = fs.existsSync(absSingle) ? fs.readFileSync(absSingle, 'utf8') : '';
      return {
        id: rec.id,
        name: rec.name,
        version: rec.version,
        description: rec.description,
        commands: [...rec.commands],
        code,
        configJson: JSON.stringify(rec.config ?? {}, null, 2),
        format: detectPluginSourceFormat(code),
      };
    }

    const pluginDir = resolveSafeSubpath(this.pluginsDir, pluginId);
    const entryPath = resolveSafeSubpath(pluginDir, 'index.js');
    const configPath = resolveSafeSubpath(pluginDir, 'config.json');
    const code = fs.existsSync(entryPath) ? fs.readFileSync(entryPath, 'utf8') : '';
    const configJson = fs.existsSync(configPath)
      ? fs.readFileSync(configPath, 'utf8')
      : JSON.stringify(rec.config ?? {}, null, 2);

    return {
      id: rec.id,
      name: rec.name,
      version: rec.version,
      description: rec.description,
      commands: [...rec.commands],
      code,
      configJson,
      format: detectPluginSourceFormat(code),
    };
  }

  private async validateInstallInput(input: {
    id: string;
    commands?: string[];
    code: string;
    permissions?: string[];
  }): Promise<{ id: string; cleanCommands: string[]; format: 'ESM' | 'CJS_LEGACY' | 'UNKNOWN' }> {
    const id = String(input.id || '')
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9][a-z0-9-_]{1,40}$/.test(id)) {
      throw new Error('ID plugin harus huruf kecil/angka/dash (2-41 karakter).');
    }
    if (BUILTIN_PLUGIN_DESCRIPTORS.some((d) => d.id === id)) {
      throw new Error(`ID "${id}" sudah dipakai oleh plugin bawaan.`);
    }

    if (Array.isArray(input.permissions) && input.permissions.some((p) => String(p).trim() === '*' || String(p).trim() === 'all')) {
      throw new Error('Wildcard permission "*" atau "all" ditolak: gunakan permission kapabilitas yang spesifik.');
    }

    const validation = await validatePluginSourceCode(input.code, { allowLegacyCjs: true });
    if (!validation.valid) {
      throw new Error(`Validasi plugin gagal: ${validation.errors.join(' | ')}`);
    }

    const cleanCommands = Array.isArray(input.commands)
      ? input.commands.map((c) => String(c).trim().toLowerCase().replace(/^[.#!/]+/, '')).filter(Boolean)
      : [];
    for (const cmd of cleanCommands) {
      if (PROTECTED_CORE_COMMANDS.has(cmd)) {
        throw new Error(`Command "${cmd}" adalah command inti CUYARA Core dan tidak boleh ditimpa.`);
      }
    }
    return { id, cleanCommands, format: validation.format };
  }

  private async writeAndLoadExternalPlugin(
    input: {
      id: string;
      name: string;
      version?: string;
      description?: string;
      commands?: string[];
      code: string;
      config?: Record<string, unknown>;
      permissions?: string[];
      dependencies?: string[];
    },
    mode: 'OWNER_CUSTOM' | 'VERIFIED_STORE'
  ): Promise<PluginRegistrySnapshot> {
    const { id, cleanCommands, format } = await this.validateInstallInput(input);

    const manifest = buildExternalPluginManifest({
      id,
      name: input.name,
      version: input.version,
      description: input.description,
      commands: cleanCommands,
      permissions: input.permissions,
      dependencies: input.dependencies,
    });
    const manifestJson = JSON.stringify(manifest, null, 2);
    const digest = computeCanonicalPluginDigest([
      ['manifest.json', manifestJson],
      ['index.js', input.code],
    ]);

    if (mode === 'VERIFIED_STORE' && !isOfficialStoreCatalogDigest(id, digest)) {
      throw new Error(
        `Integritas paket CUYARA Store untuk "${id}" gagal diverifikasi (digest mismatch).`
      );
    }

    const isUpdate = this.records.has(id);
    const pluginDir = resolveSafeSubpath(this.pluginsDir, id);
    fs.mkdirSync(pluginDir, { recursive: true });

    fs.writeFileSync(path.join(pluginDir, 'manifest.json'), manifestJson, 'utf8');
    fs.writeFileSync(
      path.join(pluginDir, 'config.json'),
      JSON.stringify(input.config ?? {}, null, 2),
      'utf8'
    );
    fs.writeFileSync(path.join(pluginDir, 'index.js'), input.code, 'utf8');
    fs.writeFileSync(
      path.join(pluginDir, 'README.md'),
      `# ${String(manifest.name)}\n\n${String(manifest.description)}\n`,
      'utf8'
    );

    if (mode === 'OWNER_CUSTOM') {
      this.trustStore.approveOwnerPlugin(id, digest);
      this.pushHistory(
        id,
        'TRUST_APPROVED',
        `Owner menyetujui pemasangan kode kustom "${id}" (sha256=${digest.slice(0, 12)}).`
      );
    } else {
      // Remove any stale owner override when relying on official Store catalog digest verification
      this.trustStore.revokeApproval(id);
    }

    this.overrides[id] = {
      ...(this.overrides[id] ?? {}),
      enabled: true,
      errorCount: 0,
      lastError: null,
      config: input.config ?? {},
    };

    this.pushHistory(
      id,
      isUpdate ? 'UPDATED' : 'INSTALLED',
      `Plugin ${mode === 'VERIFIED_STORE' ? 'Store terverifikasi' : 'kustom'} "${String(manifest.name)}" (${format}) ${isUpdate ? 'diperbarui' : 'dipasang'} ke plugins/${id}/`
    );
    this.savePersisted();
    await this.initializeAllInternal();
    return this.getSnapshot();
  }

  async installVerifiedStorePlugin(input: {
    id: string;
    name: string;
    version?: string;
    description?: string;
    commands?: string[];
    code: string;
    config?: Record<string, unknown>;
    permissions?: string[];
    dependencies?: string[];
  }): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(() => this.writeAndLoadExternalPlugin(input, 'VERIFIED_STORE'));
  }

  async installCustomPlugin(input: {
    id: string;
    name: string;
    version?: string;
    description?: string;
    commands?: string[];
    code: string;
    config?: Record<string, unknown>;
    permissions?: string[];
    dependencies?: string[];
    acceptUntrustedRisk?: boolean;
  }): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      // Security & static code validation MUST run first so forbidden payloads are always rejected with their security reason
      await this.validateInstallInput(input);
      if (input.acceptUntrustedRisk !== true) {
        throw new Error(
          'Pemasangan plugin kustom memerlukan persetujuan risiko eksplisit Owner (acceptUntrustedRisk: true) karena node:vm dan import() bukan sandbox isolasi OS/V8.'
        );
      }
      return this.writeAndLoadExternalPlugin(input, 'OWNER_CUSTOM');
    });
  }

  async removeCustomPlugin(pluginId: string): Promise<PluginRegistrySnapshot> {
    return this.runExclusive(async () => {
      const rec = this.records.get(pluginId);
      if (!rec) throw new Error(`Plugin "${pluginId}" tidak ditemukan.`);
      if (rec.isBuiltIn) throw new Error('Plugin bawaan tidak dapat dihapus permanen, cukup nonaktifkan.');

      await this.disposePluginResources(pluginId);
      if (rec.pluginSourceType === 'SINGLE_FILE' && rec.sourcePath) {
        const absSingle = path.resolve(process.cwd(), rec.sourcePath);
        if (absSingle.startsWith(`${this.pluginsDir}${path.sep}`) && fs.existsSync(absSingle)) {
          fs.unlinkSync(absSingle);
        }
      } else {
        const pluginDir = resolveSafeSubpath(this.pluginsDir, pluginId);
        if (fs.existsSync(pluginDir)) {
          fs.rmSync(pluginDir, { recursive: true, force: true });
        }
      }
      delete this.overrides[pluginId];
      this.trustStore.revokeApproval(pluginId);
      this.pluginLogs.delete(pluginId);
      this.pushHistory(pluginId, 'REMOVED', `Plugin "${rec.name}" dihapus dari plugins/.`);
      this.savePersisted();
      await this.initializeAllInternal();
      return this.getSnapshot();
    });
  }

  hasRegisteredCommand(cmdName: string): boolean {
    const clean = String(cmdName ?? '')
      .replace(/^[\u200b-\u200f\u2060\ufeff.#!/\s]+/, '')
      .trim()
      .toLowerCase();
    return Boolean(clean && this.externalCommands.has(clean));
  }

  getRegisteredCommandNames(): string[] {
    return Array.from(this.externalCommands.keys());
  }

  async executeExternalCommand(
    cmdName: string,
    ctx: ExternalCommandContext
  ): Promise<{ handled: boolean; ok?: boolean; output?: string }> {
    const clean = String(cmdName ?? '')
      .replace(/^[\u200b-\u200f\u2060\ufeff.#!/\s]+/, '')
      .trim()
      .toLowerCase();
    const entry = clean ? this.externalCommands.get(clean) : undefined;
    if (!entry) return { handled: false };
    const rec = this.records.get(entry.pluginId);
    if (!rec || !rec.enabled || rec.status !== 'ACTIVE') {
      return { handled: false };
    }
    if (rec.access === 'OWNER' && ctx.source === 'WHATSAPP' && !ctx.isOwner) {
      return {
        handled: true,
        ok: false,
        output: `Akses ditolak: perintah plugin "${rec.name}" (#${cmdName}) hanya untuk pemilik bot.`,
      };
    }

    const activeTrace = getActiveJobTraceContext();
    if (activeTrace) {
      activeTrace.stage = `PLUGIN_COMMAND:${entry.pluginId}`;
      activeTrace.traceStore?.appendEvent(activeTrace.traceId, {
        eventType: 'PROCESSING',
        stage: `PLUGIN_COMMAND:${entry.pluginId}`,
        attempt: activeTrace.attempt,
        attemptId: activeTrace.attemptId,
        message: `Menjalankan command plugin #${cmdName} (${entry.pluginId})`,
      });
    }

    const timeoutMs = this.getExecutionTimeoutMs(rec);
    const startedAtMs = Date.now();
    try {
      const result = await this.withPluginTimeout(
        () => entry.handler(ctx),
        timeoutMs,
        entry.pluginId,
        `#${clean}`
      );
      const durationMs = Date.now() - startedAtMs;
      this.recordPluginMetric(entry.pluginId, durationMs, false);
      this.logger.push(
        'SUCCESS',
        'PLUGIN',
        `Command plugin #${cmdName} (${entry.pluginId}) selesai dijalankan (${durationMs}ms).`
      );
      return {
        handled: true,
        ok: true,
        output: typeof result === 'string' ? result : 'Perintah plugin dijalankan.',
      };
    } catch (err) {
      const durationMs = Date.now() - startedAtMs;
      const errMsg = err instanceof Error ? err.message : 'Plugin runtime error';
      const isTimeout = errMsg.startsWith('PLUGIN_TIMEOUT:');
      this.recordPluginMetric(entry.pluginId, durationMs, isTimeout);
      rec.errorCount += 1;
      rec.lastError = errMsg;
      rec.status = 'ERROR';
      this.pushHistory(
        entry.pluginId,
        isTimeout ? 'TIMEOUT' : 'ERROR',
        `${isTimeout ? 'Timeout' : 'Error'} saat eksekusi command #${cmdName} (${durationMs}ms): ${errMsg}`
      );
      this.savePersisted();
      this.logger.push('ERROR', 'PLUGIN', `Plugin "${entry.pluginId}" error (#${cmdName}): ${errMsg}`);
      if (activeTrace?.traceStore) {
        activeTrace.traceStore.failTrace(activeTrace.traceId, err, {
          stage: `PLUGIN_COMMAND:${entry.pluginId}`,
          subsystem: 'PLUGIN',
          failureSource: `plugin:${entry.pluginId}`,
          attempt: activeTrace.attempt,
          attemptId: activeTrace.attemptId,
        });
      }
      this.emitPluginTelemetry(
        'ERROR',
        isTimeout ? 'PLUGIN_COMMAND_TIMEOUT' : 'PLUGIN_COMMAND_ERROR',
        entry.pluginId,
        `Plugin "${entry.pluginId}" gagal pada command #${cmdName}: ${errMsg}`,
        'FAILED',
        { command: cmdName, durationMs, isTimeout }
      );
      return {
        handled: true,
        ok: false,
        output: `Plugin "${rec.name}" mengalami error terisolasi: ${errMsg}`,
      };
    }
  }

  async dispatchHook(eventName: string, payload: Record<string, unknown>): Promise<void> {
    const clean = String(eventName || '').trim().toLowerCase();
    const listeners = this.externalHooks.get(clean) ?? [];
    const activeTrace = getActiveJobTraceContext();
    for (const item of listeners) {
      const rec = this.records.get(item.pluginId);
      if (!rec || !rec.enabled || rec.status !== 'ACTIVE') continue;
      const timeoutMs = this.getExecutionTimeoutMs(rec);
      const startedAtMs = Date.now();
      try {
        await this.withPluginTimeout(
          () => item.handler(payload),
          timeoutMs,
          item.pluginId,
          `hook:${clean}`
        );
        this.recordPluginMetric(item.pluginId, Date.now() - startedAtMs, false);
      } catch (err) {
        const durationMs = Date.now() - startedAtMs;
        const errMsg = err instanceof Error ? err.message : 'Hook error';
        const isTimeout = errMsg.startsWith('PLUGIN_TIMEOUT:');
        this.recordPluginMetric(item.pluginId, durationMs, isTimeout);
        rec.errorCount += 1;
        rec.lastError = errMsg;
        if (isTimeout) {
          this.pushHistory(item.pluginId, 'TIMEOUT', `Timeout hook "${eventName}" (${durationMs}ms): ${errMsg}`);
        }
        this.logger.push('ERROR', 'PLUGIN', `Hook "${eventName}" di plugin "${item.pluginId}" error: ${errMsg}`);
        if (activeTrace?.traceStore) {
          activeTrace.traceStore.appendEvent(activeTrace.traceId, {
            eventType: 'PROCESSING',
            stage: `PLUGIN_HOOK:${item.pluginId}`,
            attempt: activeTrace.attempt,
            attemptId: activeTrace.attemptId,
            durationMs,
            errorCategory: isTimeout ? 'TIMEOUT' : 'PLUGIN_ERROR',
            failureSource: `plugin:${item.pluginId}`,
            message: `Hook "${eventName}" di plugin "${item.pluginId}" error: ${errMsg}`,
          });
        }
        this.emitPluginTelemetry(
          'WARN',
          isTimeout ? 'PLUGIN_HOOK_TIMEOUT' : 'PLUGIN_HOOK_ERROR',
          item.pluginId,
          `Hook "${eventName}" di plugin "${item.pluginId}" error: ${errMsg}`,
          'FAILED',
          { eventName, durationMs, isTimeout }
        );
      }
    }
  }

  getPluginReadme(pluginId: string): string {
    const rec = this.records.get(pluginId);
    if (rec?.readme) return rec.readme;
    const guidePath = path.resolve(process.cwd(), 'docs/PLUGIN_DEVELOPER_GUIDE.md');
    if (fs.existsSync(guidePath)) return fs.readFileSync(guidePath, 'utf8');
    return '# CUYARA Plugin Docs';
  }
}

