import { sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import {
  canonicalizeGroupId,
  formatGroupDisplayLabel,
  isGroupTransportJid,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import { getZonedParts, parseScheduleTimestampInput, type PluginManager } from './pluginManager.ts';
import type { OpenPluginHost } from './openPluginHost.ts';
import type { QrPdfPlugin } from './qrPdfPlugin.ts';
import type { ForwardingRouter } from './forwardingRouter.ts';
import { resolveExplicitForwardTargetArg } from './forwardingCore.ts';
import type {
  BackupManager,
  ContactMonitorManager,
  GroupManager,
  KeywordAlertManager,
  PriorityDirectory,
  SecurityAuditManager,
} from './ecosystemServices.ts';
import type { GroupAutomationManager } from './groupAutomationSuite.ts';
import type { AiSettingsManager } from './aiSettingsManager.ts';
import type {
  LanDashboardController,
  LocalOwnerSecurityManager,
} from './localSecurityManager.ts';
import {
  parseIngatScheduleArgs,
  type PersonalReminderTodoManager,
} from './personalReminderTodoManager.ts';
import type { PersonalVaultManager } from './personalVaultManager.ts';
import {
  analyzeTextMetrics,
  transformTextUtility,
  type TextTransformAction,
} from './textFormatter.ts';
import {
  formatIndonesianDateTime,
  formatIndonesianDateTimeWithZone,
  formatIndonesianTimeOnly,
} from './timeFormat.ts';
import type { RemoteControlManager } from './remoteControlManager.ts';
import type { AssetConfigKey, AssetConfigManager } from './assetConfigManager.ts';
import {
  CUYARA_ASSISTANT_FOOTER,
  formatBrandedWhatsAppNotice,
} from './messageFormatter.ts';
import type { InteractiveCardPayload } from './whatsappInteractiveUi.ts';
import { NATIVE_QUICK_REPLY_TEST_BODY } from './nativeQuickReplyTest.ts';
import {
  isRvoCommand,
  RVO_COMMAND_ALIASES,
  RVO_COMMAND_NAME,
} from './rvoService.ts';
import type {
  AutoReadStoryConfig,
  CommandDefinitionInfo,
  CommandExecutionResult,
  PostStoryPayload,
  PostStoryResult,
} from './types.ts';

export interface JoinedGroupSummary {
  jid: string;
  groupId?: string;
  subject: string;
  size: number;
  isAdmin?: boolean;
  metadataStatus?: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
}

export interface CommandMessageContext {
  remoteJid?: string;
  targetGroupJid?: string;
  senderName?: string;
  quotedText?: string;
}

export interface CommandRuntimeContext {
  botId?: string;
  configManager: ConfigManager;
  contactManager: ContactManager;
  pluginManager?: PluginManager;
  openPluginHost?: OpenPluginHost;
  forwardingRouter?: ForwardingRouter;
  priorityDirectory?: PriorityDirectory;
  keywordAlerts?: KeywordAlertManager;
  contactMonitor?: ContactMonitorManager;
  groupManager?: GroupManager;
  groupAutomation?: GroupAutomationManager;
  backupManager?: BackupManager;
  securityAudit?: SecurityAuditManager;
  qrPdfPlugin?: QrPdfPlugin;
  aiSettingsManager?: AiSettingsManager;
  personalReminderTodo?: PersonalReminderTodoManager;
  personalVault?: PersonalVaultManager;
  logger: StructuredBotLogger;
  getUptimeMs: () => number;
  isConnected: () => boolean;
  postStory: (payload: PostStoryPayload) => Promise<PostStoryResult>;
  listJoinedGroups?: () => Promise<JoinedGroupSummary[]>;
  createBackupNow?: () => { id: string; fileName: string; sizeLabel: string };
  getLanDashboardController?: () => LanDashboardController | null;
  getOwnerSecurityManager?: () => LocalOwnerSecurityManager | null;
  getRemoteControlManager?: () => RemoteControlManager | null;
  getAssetConfigManager?: () => AssetConfigManager | null;
  getQuickReplyDiagnostics?: () => {
    activeSessions: number;
    respondedButtonsTotal: number;
    lastOutcome: {
      deliveryStatus: string;
      stages: string[];
      serverAckReceived: boolean;
      deliveryAckReceived: boolean;
      nackReceived: boolean;
      nackErrorCode?: string;
      timedOut: boolean;
      fallbackCount: number;
      fallbackReason?: string;
      realClientRenderVerified: boolean;
    } | null;
  };
  onConfigUpdated?: () => void;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${m}m ${s}s`;
}

export const REGISTERED_COMMANDS: CommandDefinitionInfo[] = [
  {
    name: 'menu',
    aliases: ['menu'],
    descriptionId: 'Menampilkan menu utama status fitur, plugin aktif, dan ringkasan perintah WA AGENT',
    descriptionEn: 'Displays main WA AGENT status, active plugins, and command summary',
    usage: '#menu',
  },
  {
    name: 'fitur',
    aliases: ['fitur', 'features'],
    descriptionId: 'Menampilkan daftar lengkap semua fitur, perintah aktif & plugin eksternal berdasarkan kategori',
    descriptionEn: 'Displays full categorized list of active features, commands, and external plugins',
    usage: '#fitur',
  },
  {
    name: 'help',
    aliases: ['help', 'bantuan'],
    descriptionId: 'Menampilkan panduan cepat semua perintah & plugin (. # ! /)',
    descriptionEn: 'Shows quick command guide for all features & plugins (. # ! /)',
    usage: '!help',
  },
  {
    name: 'ping',
    aliases: ['ping'],
    descriptionId: 'Membalas pong beserta uptime & status koneksi WhatsApp',
    descriptionEn: 'Replies with pong along with runtime uptime and WhatsApp status',
    usage: '!ping',
  },
  {
    name: 'status',
    aliases: ['status'],
    descriptionId: 'Ringkasan status bot, tujuan penerusan aktif, daftar prioritas & plugin',
    descriptionEn: 'Bot summary, active forward target, priority numbers & plugins',
    usage: '#status',
  },
  {
    name: 'testbutton',
    aliases: ['testbutton'],
    descriptionId:
      'Uji coba terisolasi Native WhatsApp Quick Reply (private chat saat aktif) atau #testbutton diag untuk diagnostik aman',
    descriptionEn:
      'Isolated Native WhatsApp Quick Reply test (private chat when enabled) or #testbutton diag for safe diagnostics',
    usage: '#testbutton [diag]',
  },
  {
    name: 'dasbor',
    aliases: ['dasbor', 'dashboard', 'web'],
    descriptionId: 'Aktifkan Local Web Dashboard di Wi-Fi/LAN HP host & kirim URL dengan token akses sementara',
    descriptionEn: 'Starts Local Web Dashboard on host Wi-Fi/LAN & replies with expiring token URL',
    usage: '#dasbor [status|off|revoke|ttl_menit]',
  },
  {
    name: 'remote',
    aliases: ['remote'],
    descriptionId: 'Buat link & kode pairing Remote Control Internet (via proxy Vercel) atau kelola status/revoke',
    descriptionEn: 'Generate Remote Control Internet pairing link & code (via Vercel proxy) or inspect/revoke',
    usage: '#remote [link|status|revoke|15m|1h|6h|24h|72h]',
  },
  {
    name: 'donasi',
    aliases: ['donasi', 'donate'],
    descriptionId: 'Menampilkan informasi dukungan & atribusi resmi WA AGENT',
    descriptionEn: 'Displays WA AGENT support & official attribution info',
    usage: '#donasi',
  },
  {
    name: 'pinreset',
    aliases: ['pinreset'],
    descriptionId: 'Buat kode pemulihan PIN Owner sekali pakai (berlaku 5 menit, khusus HP host 127.0.0.1)',
    descriptionEn: 'Issues a 5-minute single-use Owner PIN recovery code (host device 127.0.0.1 only)',
    usage: '#pinreset',
  },
  {
    name: 'set',
    aliases: ['set'],
    descriptionId: 'Ubah fitur on/off dari chat pemilik (autoread, antidelete, antiedit, dll)',
    descriptionEn: 'Toggle bot features from owner chat (autoread, antidelete, antiedit, etc.)',
    usage: '#set <fitur> <on|off>',
  },
  {
    name: 'prioritas',
    aliases: ['prioritas', 'priority'],
    descriptionId: 'Kelola nomor prioritas (chat personal, story, anti-delete/edit diteruskan otomatis)',
    descriptionEn: 'Manage priority numbers (auto-forwards personal chat, story, anti-delete/edit)',
    usage: '#prioritas <add|del|list> [nomor]',
  },
  {
    name: 'tujuan',
    aliases: ['tujuan', 'target'],
    descriptionId: 'Atur tujuan penerusan semua fitur/plugin (chat pribadi, nomor, atau JID grup)',
    descriptionEn: 'Configure forwarding destination (owner chat, target number, or group JID)',
    usage: '#tujuan <self|status|listgrup|nomor|jid_grup>',
  },
  {
    name: 'whitelist',
    aliases: ['whitelist'],
    descriptionId: 'Tambah, hapus, atau lihat daftar nomor Whitelist status',
    descriptionEn: 'Add, remove, or list status Whitelist numbers',
    usage: '#whitelist <add|del|list> [nomor]',
  },
  {
    name: 'blacklist',
    aliases: ['blacklist'],
    descriptionId: 'Tambah, hapus, atau lihat daftar nomor Blacklist status',
    descriptionEn: 'Add, remove, or list status Blacklist numbers',
    usage: '#blacklist <add|del|list> [nomor]',
  },
  {
    name: 's',
    aliases: ['s', 'sticker', 'stiker'],
    descriptionId: 'Ubah foto atau video/GIF menjadi stiker WhatsApp WebP',
    descriptionEn: 'Converts image or video/GIF to WhatsApp WebP sticker',
    usage: '#s (kirim/reply media)',
  },
  {
    name: 'toimg',
    aliases: ['toimg'],
    descriptionId: 'Ubah stiker WhatsApp menjadi gambar PNG',
    descriptionEn: 'Converts WhatsApp sticker back into a PNG image',
    usage: '#toimg (reply stiker)',
  },
  {
    name: 'brat',
    aliases: ['brat', 'bratgreen'],
    descriptionId: 'Buat stiker teks gaya Brat (--green untuk warna hijau)',
    descriptionEn: 'Generates Brat text sticker (--green for lime background)',
    usage: '#brat <teks>',
  },
  {
    name: 'bratvideo',
    aliases: ['bratvideo', 'bratvid'],
    descriptionId: 'Buat stiker animasi kata-per-kata gaya Brat Video',
    descriptionEn: 'Generates animated word-by-word Brat Video sticker',
    usage: '#bratvideo <teks>',
  },
  {
    name: 'stickeraudio',
    aliases: ['stickeraudio', 'stikeraudio', 'sa'],
    descriptionId: 'Sticker Audio Maker: konversi video/TikTok/audio menjadi 1 MP4 1:1 H.264+AAC',
    descriptionEn: 'Sticker Audio Maker: converts video/TikTok/audio to 1 playable 1:1 H.264+AAC MP4',
    usage: '#sa [judul|link_tiktok] (reply media atau kirim link)',
  },
  {
    name: RVO_COMMAND_NAME,
    aliases: [...RVO_COMMAND_ALIASES],
    descriptionId:
      'Buka kembali media View Once yang dibalas (foto, video, audio) beserta caption aslinya',
    descriptionEn:
      'Process and resend a replied View Once media message (image, video, audio) with its original caption',
    usage: '.rvo (reply pesan View Once)',
  },
  {
    name: 'self',
    aliases: ['self'],
    descriptionId: 'Ubah mode akses bot menjadi SELF (hanya akun pemilik bot & device ter-pair)',
    descriptionEn: 'Switch bot access mode to SELF (paired account owner & linked device only)',
    usage: '#self',
  },
  {
    name: 'public',
    aliases: ['public'],
    descriptionId: 'Ubah mode akses bot menjadi PUBLIC (perintah umum terbuka, perintah admin tetap terkunci)',
    descriptionEn: 'Switch bot access mode to PUBLIC (public commands open, admin commands owner-only)',
    usage: '#public',
  },
  {
    name: 'lang',
    aliases: ['lang', 'bahasa'],
    descriptionId: 'Mengganti bahasa bot & log (id / en)',
    descriptionEn: 'Switches bot and log language (id / en)',
    usage: '#lang id | #lang en',
  },
  {
    name: 'listkontak',
    aliases: ['listkontak', 'contacts'],
    descriptionId: 'Menampilkan atau mencari daftar kontak WhatsApp tersinkron',
    descriptionEn: 'Lists or searches synced WhatsApp contacts',
    usage: '#listkontak [nama/nomor]',
  },
  {
    name: 'poststory',
    aliases: ['poststory'],
    descriptionId: 'Memposting status teks WhatsApp ke semua atau nomor target',
    descriptionEn: 'Posts a text WhatsApp status to all or targeted numbers',
    usage: '#poststory [teks] | [628xxx,628yyy]',
  },
  {
    name: 'responder',
    aliases: ['responder'],
    descriptionId: 'Kelola aturan Auto-Responder (#responder add kata | balasan, list, del)',
    descriptionEn: 'Manage Auto-Responder rules (#responder add keyword | reply, list, del)',
    usage: '#responder <list|add|del>',
  },
  {
    name: 'kirimchat',
    aliases: ['kirimchat', 'schedule'],
    descriptionId: 'Jadwalkan pesan chat/story (#kirimchat <HH:mm|YYYY-MM-DD_HH:mm|+10m> <nomor|grup> <pesan>)',
    descriptionEn: 'Schedule chat/story message (#kirimchat <HH:mm|YYYY-MM-DD_HH:mm|+10m> <number|group> <text>)',
    usage: '#kirimchat 09:00 628xxx Halo pagi',
  },
  {
    name: 'jadwal',
    aliases: ['jadwal'],
    descriptionId:
      'Buat/kelola jadwal pesan (#jadwal <HH:mm> <pesan>, daily|weekly <HH:mm> <pesan>, list|history|pause|resume|cancel)',
    descriptionEn:
      'Create/manage scheduled messages (#jadwal <HH:mm> <text>, daily|weekly <HH:mm> <text>, list|history|pause|resume|cancel)',
    usage: '#jadwal 20:00 Halo, jangan lupa istirahat',
  },
  {
    name: 'qr',
    aliases: ['qr'],
    descriptionId: 'Buat QR Code PNG dari teks, URL, atau nomor WhatsApp',
    descriptionEn: 'Generate QR Code PNG from text, URL, or WhatsApp number',
    usage: '#qr <teks|url|nomor>',
  },
  {
    name: 'qrmedia',
    aliases: ['qrmedia'],
    descriptionId: 'Buat QR Code menuju URL media yang dikirim/di-reply',
    descriptionEn: 'Generate QR Code linking to a sent/replied media file URL',
    usage: '#qrmedia (kirim/reply media)',
  },
  {
    name: 'pdf',
    aliases: ['pdf', 'topdf'],
    descriptionId: 'Konversi foto atau dokumen DOCX/XLSX/XLS/TXT yang dikirim/di-reply menjadi PDF',
    descriptionEn: 'Convert sent/replied photo or DOCX/XLSX/XLS/TXT document into a PDF file',
    usage: '#pdf [nama_file]',
  },
  {
    name: 'alert',
    aliases: ['alert'],
    descriptionId: 'Kelola Keyword Alert (#alert add|del|list [kata])',
    descriptionEn: 'Manage Keyword Alerts (#alert add|del|list [keyword])',
    usage: '#alert add urgent',
  },
  {
    name: 'monitor',
    aliases: ['monitor'],
    descriptionId: 'Monitor status & presence kontak (#monitor add|del|list [nomor])',
    descriptionEn: 'Monitor contact presence & status (#monitor add|del|list [number])',
    usage: '#monitor add 628xxx',
  },
  {
    name: 'antispam',
    aliases: ['antispam'],
    descriptionId: 'Aktif/nonaktifkan proteksi Anti-Spam grup (#antispam on|off)',
    descriptionEn: 'Toggle Group Anti-Spam protection (#antispam on|off)',
    usage: '#antispam on',
  },
  {
    name: 'antilink',
    aliases: ['antilink'],
    descriptionId: 'Aktif/nonaktifkan proteksi Anti-Link grup (#antilink on|off)',
    descriptionEn: 'Toggle Group Anti-Link protection (#antilink on|off)',
    usage: '#antilink on',
  },
  {
    name: 'welcome',
    aliases: ['welcome'],
    descriptionId: 'Aktif/nonaktifkan pesan Welcome grup (#welcome on|off)',
    descriptionEn: 'Toggle Group Welcome message (#welcome on|off)',
    usage: '#welcome on',
  },
  {
    name: 'goodbye',
    aliases: ['goodbye'],
    descriptionId: 'Aktif/nonaktifkan pesan Goodbye grup (#goodbye on|off)',
    descriptionEn: 'Toggle Group Goodbye message (#goodbye on|off)',
    usage: '#goodbye on',
  },
  {
    name: 'backup',
    aliases: ['backup'],
    descriptionId: 'Buat atau lihat status backup konfigurasi & workflow (#backup [status])',
    descriptionEn: 'Create or inspect config/workflow backup (#backup [status])',
    usage: '#backup',
  },
  {
    name: 'ai',
    aliases: ['ai'],
    descriptionId: 'Tanya AI Assistant menggunakan provider AI yang dikonfigurasi (#ai <pertanyaan>)',
    descriptionEn: 'Ask AI Assistant using configured AI provider (#ai <prompt>)',
    usage: '#ai Buat kalimat sapaan pelanggan',
  },
  {
    name: 'afk',
    aliases: ['afk'],
    descriptionId: 'Aktifkan/nonaktifkan Mode AFK auto-reply (#afk <alasan> | #afk off)',
    descriptionEn: 'Enable/disable AFK auto-reply mode (#afk <reason> | #afk off)',
    usage: '#afk [alasan|off]',
  },
  {
    name: 'bukagrup',
    aliases: ['bukagrup', 'unlock'],
    descriptionId: 'Buka grup agar semua anggota dapat mengirim pesan (khusus admin/owner)',
    descriptionEn: 'Open group chat for all members (admin/owner only)',
    usage: '#bukagrup | !unlock',
  },
  {
    name: 'tutupgrup',
    aliases: ['tutupgrup', 'lock'],
    descriptionId: 'Tutup grup agar hanya admin yang dapat mengirim pesan',
    descriptionEn: 'Close group chat so only admins can send messages',
    usage: '#tutupgrup | !lock',
  },
  {
    name: 'resetwarn',
    aliases: ['resetwarn'],
    descriptionId: 'Reset catatan peringatan pelanggaran di grup saat ini',
    descriptionEn: 'Reset warning counter for the current group',
    usage: '#resetwarn [@anggota]',
  },
  {
    name: 'catat',
    aliases: ['catat'],
    descriptionId: 'Catat pemasukan/pengeluaran kas (#catat masuk 50000 order | #catat keluar 15000 gas)',
    descriptionEn: 'Log cashbook income/expense (#catat masuk|keluar <amount> [note])',
    usage: '#catat masuk|keluar <nominal> [catatan]',
  },
  {
    name: 'rekap',
    aliases: ['rekap'],
    descriptionId: 'Rekap kas & order harian/bulanan/semua (#rekap [hari|bulan|semua])',
    descriptionEn: 'Cashbook & order summary (#rekap [hari|bulan|semua])',
    usage: '#rekap [hari|bulan|semua]',
  },
  {
    name: 'absen',
    aliases: ['absen'],
    descriptionId: 'Mulai sesi absen interaktif di grup (anggota balas "Hadir" untuk tercatat)',
    descriptionEn: 'Start interactive attendance in group (members reply "Hadir")',
    usage: '#absen [judul]',
  },
  {
    name: 'cekabsen',
    aliases: ['cekabsen'],
    descriptionId: 'Lihat daftar anggota yang sudah konfirmasi Hadir/Lunas pada sesi terakhir',
    descriptionEn: 'View list of confirmed participants for the latest session',
    usage: '#cekabsen',
  },
  {
    name: 'todo',
    aliases: ['todo'],
    descriptionId: 'Kelola daftar to-do pribadi (#todo tambah <judul>, done <id/no>, hapus <id/no>, list)',
    descriptionEn: 'Manage personal to-do tasks (#todo add <title>, done <id/idx>, delete <id/idx>, list)',
    usage: '#todo <tambah|done|hapus|list> [judul]',
  },
  {
    name: 'format',
    aliases: ['format'],
    descriptionId: 'Format teks cepat & hitung kata (#format <upper|lower|title|clean|ringkas> <teks>)',
    descriptionEn: 'Quick text transform & word counter (#format <upper|lower|title|clean|ringkas> <text>)',
    usage: '#format <upper|lower|title|clean|ringkas> <teks>',
  },
  {
    name: 'ingat',
    aliases: ['ingat', 'remind', 'pengingat'],
    descriptionId: 'Buat & kelola pengingat pribadi zona WIB (#ingat 15:00 bayar listrik, list, snooze, done)',
    descriptionEn: 'Create & manage personal reminders (#ingat 15:00 pay electricity bill, list, snooze, done)',
    usage: '#ingat <HH:mm|daily HH:mm|+15m|list|snooze|done|hapus> [pesan]',
  },
  {
    name: 'save',
    aliases: ['save', 'simpan'],
    descriptionId: 'Simpan pesan/media/link/kontak balasan ke Personal Vault lokal (#save [kategori | catatan #tag])',
    descriptionEn: 'Save replied message/media/link/contact to local Personal Vault (#save [category | note #tag])',
    usage: '#save [kategori | catatan #tag]',
  },
  {
    name: 'vault',
    aliases: ['vault', 'brankas'],
    descriptionId: 'Cari, lihat daftar, favoritkan, dan cek kapasitas Personal Vault lokal',
    descriptionEn: 'Search, list, favorite, and inspect local Personal Vault capacity',
    usage: '#vault <list|cari <kata>|fav <id>|stats>',
  },
  {
    name: 'tagall',
    aliases: ['tagall'],
    descriptionId: 'Mention semua anggota grup secara bertahap dengan chunking aman',
    descriptionEn: 'Mention all group members in safe chunks',
    usage: '!tagall [pesan]',
  },
  {
    name: 'hidetag',
    aliases: ['hidetag'],
    descriptionId: 'Mention semua anggota grup tanpa menuliskan daftar @nomor di isi pesan',
    descriptionEn: 'Mention all group members without visible @number list',
    usage: '!hidetag <pengumuman>',
  },
  {
    name: 'autodelcmd',
    aliases: ['autodelcmd'],
    descriptionId: 'Aktif/nonaktifkan Auto-Hapus pesan command pemicu setelah bot selesai membalas',
    descriptionEn: 'Toggle selective auto-delete for trigger command messages after bot reply succeeds',
    usage: '!autodelcmd <on|off>',
  },
  {
    name: 'tagadmin',
    aliases: ['tagadmin', 'adminlist'],
    descriptionId: 'Mention semua admin dan pemilik grup berdasarkan metadata grup',
    descriptionEn: 'Mention all group admins and owner from live metadata',
    usage: '!tagadmin [pesan]',
  },
  {
    name: 'groupinfo',
    aliases: ['groupinfo', 'infogrup'],
    descriptionId: 'Tampilkan ringkasan info, jumlah anggota, admin, dan status hak bot grup',
    descriptionEn: 'Show group info, member count, admins, and bot admin status',
    usage: '!groupinfo',
  },
  {
    name: 'promote',
    aliases: ['promote'],
    descriptionId: 'Jadikan anggota grup yang ditandai sebagai Admin Grup',
    descriptionEn: 'Promote mentioned/replied group member to Group Admin',
    usage: '!promote @anggota',
  },
  {
    name: 'demote',
    aliases: ['demote'],
    descriptionId: 'Turunkan status Admin Grup dengan proteksi pemilik grup & bot',
    descriptionEn: 'Demote Group Admin with owner/bot protection',
    usage: '!demote @admin',
  },
  {
    name: 'resetlink',
    aliases: ['resetlink', 'linkgrup'],
    descriptionId: 'Cabut link undangan grup lama dan buat link undangan baru',
    descriptionEn: 'Revoke current group invite link and generate a new invite URL',
    usage: '!resetlink',
  },
  {
    name: 'setname',
    aliases: ['setname'],
    descriptionId: 'Ubah nama/subjek grup (1–100 karakter)',
    descriptionEn: 'Update group subject name (1–100 characters)',
    usage: '!setname <nama_baru>',
  },
  {
    name: 'setdesc',
    aliases: ['setdesc'],
    descriptionId: 'Ubah deskripsi grup (maksimal 2.048 karakter)',
    descriptionEn: 'Update group description (max 2,048 chars)',
    usage: '!setdesc <deskripsi_baru>',
  },
  {
    name: 'rules',
    aliases: ['rules', 'aturan'],
    descriptionId: 'Lihat atau atur aturan resmi per grup (!rules | !rules set <teks>)',
    descriptionEn: 'View or update per-group rules (!rules | !rules set <text>)',
    usage: '!rules [set <teks>|clear]',
  },
  {
    name: 'tagnewmember',
    aliases: ['tagnewmember'],
    descriptionId: 'Otomatis mention anggota baru saat bergabung ke grup',
    descriptionEn: 'Automatically mention newly joined group members',
    usage: '!tagnewmember <on|off>',
  },
  {
    name: 'poll',
    aliases: ['poll', 'polling'],
    descriptionId: 'Buat polling resmi WhatsApp di grup (2–12 pilihan)',
    descriptionEn: 'Create a native WhatsApp group poll (2–12 options)',
    usage: '!poll Pertanyaan? | Opsi 1 | Opsi 2 [--multi]',
  },
  {
    name: 'pin',
    aliases: ['pin'],
    descriptionId: 'Sematkan pesan yang di-reply di grup (24h, 7d, 30d)',
    descriptionEn: 'Pin a replied message in the group (24h, 7d, 30d)',
    usage: '!pin [24h|7d|30d] (reply pesan)',
  },
  {
    name: 'unpin',
    aliases: ['unpin'],
    descriptionId: 'Lepas sematan pesan yang di-reply di grup',
    descriptionEn: 'Unpin a replied message in the group',
    usage: '!unpin (reply pesan)',
  },
  {
    name: 'antitoxic',
    aliases: ['antitoxic'],
    descriptionId: 'Aktif/nonaktifkan filter kata terlarang berbasis aturan & sensitivitas',
    descriptionEn: 'Toggle rule-based toxic word filter per group',
    usage: '!antitoxic <on|off|low|medium|high>',
  },
  {
    name: 'warn',
    aliases: ['warn'],
    descriptionId: 'Berikan poin peringatan manual kepada anggota grup (reply atau @mention)',
    descriptionEn: 'Issue a warning point to a group member',
    usage: '!warn @anggota [alasan]',
  },
  {
    name: 'warnings',
    aliases: ['warnings'],
    descriptionId: 'Lihat daftar peringatan aktif anggota di grup',
    descriptionEn: 'List active member warnings in the group',
    usage: '!warnings [@anggota]',
  },
  {
    name: 'antifloodmention',
    aliases: ['antifloodmention'],
    descriptionId: 'Aktif/nonaktifkan proteksi mention massal di grup',
    descriptionEn: 'Toggle mass-mention flood protection',
    usage: '!antifloodmention <on|off>',
  },
  {
    name: 'antidelete',
    aliases: ['antidelete'],
    descriptionId: 'Aktif/nonaktifkan pelaporan pesan dihapus (cache sesi runtime)',
    descriptionEn: 'Toggle deleted message capture (session runtime cache)',
    usage: '!antidelete <on|off>',
  },
  {
    name: 'autoreply',
    aliases: ['autoreply'],
    descriptionId: 'Kelola aturan AutoReply kata kunci khusus per grup',
    descriptionEn: 'Manage per-group keyword AutoReply rules',
    usage: '!autoreply <add kata | balasan | list | del id>',
  },
  {
    name: 'autoreact',
    aliases: ['autoreact'],
    descriptionId: 'Kelola aturan reaksi emoji otomatis per grup',
    descriptionEn: 'Manage per-group AutoReact emoji rules',
    usage: '!autoreact <add kata | emoji | list | del id>',
  },
  {
    name: 'autoreadchat',
    aliases: ['autoreadchat'],
    descriptionId: 'Aktif/nonaktifkan AutoRead pesan masuk (memperhatikan privasi Read Receipts)',
    descriptionEn: 'Toggle incoming chat AutoRead (respects Read Receipts privacy)',
    usage: '!autoreadchat <on|off>',
  },
  {
    name: 'autotyping',
    aliases: ['autotyping'],
    descriptionId: 'Aktif/nonaktifkan indikator mengetik saat memproses balasan/command',
    descriptionEn: 'Toggle typing presence while processing replies/commands',
    usage: '!autotyping <on|off>',
  },
  {
    name: 'autorecording',
    aliases: ['autorecording'],
    descriptionId: 'Aktif/nonaktifkan indikator merekam saat memproses perintah audio',
    descriptionEn: 'Toggle recording presence strictly during audio processing',
    usage: '!autorecording <on|off>',
  },
  {
    name: 'anticall',
    aliases: ['anticall'],
    descriptionId: 'Aktif/nonaktifkan penolakan otomatis panggilan WhatsApp masuk (1-on-1)',
    descriptionEn: 'Toggle auto-rejection of incoming 1:1 WhatsApp call offers',
    usage: '!anticall <on|off>',
  },
  {
    name: 'groupstats',
    aliases: ['groupstats', 'statgrup'],
    descriptionId: 'Tampilkan statistik nyata pesan, media, command, dan moderasi grup',
    descriptionEn: 'Show observed message, media, command, and moderation group stats',
    usage: '!groupstats',
  },
  {
    name: 'groupactivity',
    aliases: ['groupactivity', 'aktivitasgrup'],
    descriptionId: 'Tampilkan linimasa kejadian terbaru di grup',
    descriptionEn: 'Show recent group timeline events',
    usage: '!groupactivity',
  },
  {
    name: 'chatbackup',
    aliases: ['chatbackup'],
    descriptionId: 'Ekspor buffer chat & metadata grup lokal dengan konfirmasi persetujuan pemilik',
    descriptionEn: 'Export local observed group chat buffer and metadata with owner consent',
    usage: '!chatbackup [confirm|txt|json]',
  },
  {
    name: 'grupconfig',
    aliases: ['grupconfig'],
    descriptionId: 'Lihat atau reset konfigurasi override grup (!grupconfig status|reset)',
    descriptionEn: 'Inspect or reset per-group configuration overrides',
    usage: '!grupconfig <status|reset confirm>',
  },
  {
    name: 'forward',
    aliases: ['forward', 'teruskan', 'fwd'],
    descriptionId: 'Teruskan pesan/media yang di-reply dengan format terstruktur (#forward [nomor/grup])',
    descriptionEn: 'Forward replied message/media with structured sender and recipient info (#forward [target])',
    usage: '#forward [nomor|grup|owner]',
  },
];

const SET_KEY_MAP: Record<string, keyof AutoReadStoryConfig> = {
  autoread: 'autoReadStatus',
  autoreadstatus: 'autoReadStatus',
  autolike: 'autoLikeStatus',
  autolikestatus: 'autoLikeStatus',
  downloadstory: 'downloadMediaStatus',
  downloadmedia: 'downloadMediaStatus',
  downloadmediastatus: 'downloadMediaStatus',
  sensornomor: 'sensorNomor',
  sensor: 'sensorNomor',
  antitelpon: 'antiTelpon',
  anticall: 'antiTelpon',
  autokick: 'autoKickStory',
  autokickstory: 'autoKickStory',
  viewonce: 'viewOnce',
  antidelete: 'antiDeleteMessage',
  antihapus: 'antiDeleteMessage',
  antiedit: 'antiEditMessage',
  testbutton: 'nativeQuickReplyTestEnabled',
  nativequickreplytest: 'nativeQuickReplyTestEnabled',
  quickreplytest: 'nativeQuickReplyTestEnabled',
  interactive: 'nativeInteractiveEnabled',
  nativeinteractive: 'nativeInteractiveEnabled',
  pollmenu: 'nativePollMenuEnabled',
  nativepoll: 'nativePollMenuEnabled',
  poll: 'nativePollMenuEnabled',
};

const OWNER_ONLY_COMMANDS = new Set([
  'set',
  'self',
  'public',
  'prioritas',
  'priority',
  'tujuan',
  'target',
  'forward',
  'teruskan',
  'fwd',
  'whitelist',
  'blacklist',
  'poststory',
  'lang',
  'bahasa',
  'responder',
  'schedule',
  'kirimchat',
  'jadwal',
  'alert',
  'monitor',
  'antispam',
  'antilink',
  'welcome',
  'goodbye',
  'backup',
  'status',
  'dasbor',
  'dashboard',
  'web',
  'remote',
  'pinreset',
  'listkontak',
  'contacts',
  'afk',
  'bukagrup',
  'unlock',
  'tutupgrup',
  'lock',
  'resetwarn',
  'catat',
  'rekap',
  'absen',
  'cekabsen',
  'todo',
  'ingat',
  'remind',
  'pengingat',
  'save',
  'simpan',
  'vault',
  'brankas',
  'antidelete',
  'autoreadchat',
  'autotyping',
  'autorecording',
  'anticall',
  'chatbackup',
]);

const INVISIBLE_LEADING_RE = /^[\u200b-\u200f\u2060\ufeff]+/;

export function normalizeCommandToken(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(INVISIBLE_LEADING_RE, '')
    .trim()
    .toLowerCase();
}

export interface ParsedCommandToken {
  prefix: string;
  name: string;
  rawName: string;
  argsText: string;
}

export interface ParseCommandOptions {
  prefixes?: string[];
  triggerMode?: 'PREFIX_OPTIONAL' | 'PREFIX_REQUIRED';
  customPrefix?: string;
  caseInsensitive?: boolean;
  extraKnownCommands?: Iterable<string>;
}

/**
 * Global flexible command parser (Phase 9 + FIX-004):
 * - Matches active legacy prefixes + optional custom prefix longest-first.
 * - In PREFIX_OPTIONAL mode, also matches a known command/alias ONLY at the start of the message
 *   after leading whitespace/invisible chars (requiring >= 2 chars when unprefixed so single letters like "s" never false-trigger).
 * - Preserves exact casing of `rawName` and user `argsText` (URLs, passwords, names, prompts).
 * - Keeps default behavior `'PREFIX_REQUIRED'` when called as `parseCommandText(raw)` or `parseCommandText(raw, prefixes[])` for backwards compatibility.
 */
export function parseCommandText(
  rawText: string,
  configuredPrefixesOrOptions?: string[] | ParseCommandOptions
): ParsedCommandToken | null {
  const cleaned = String(rawText ?? '')
    .replace(INVISIBLE_LEADING_RE, '')
    .trim();
  if (!cleaned) return null;

  const opts: ParseCommandOptions = Array.isArray(configuredPrefixesOrOptions)
    ? { prefixes: configuredPrefixesOrOptions }
    : (configuredPrefixesOrOptions ?? {});

  const triggerMode = opts.triggerMode ?? 'PREFIX_REQUIRED';
  const caseInsensitive = opts.caseInsensitive !== false;

  const rawPrefixes =
    Array.isArray(opts.prefixes) && opts.prefixes.length > 0
      ? opts.prefixes
      : ['.', '#', '!', '/'];
  const customPrefix = String(opts.customPrefix ?? '').replace(/\s+/g, '').trim();
  const combinedPrefixes = customPrefix ? [...rawPrefixes, customPrefix] : rawPrefixes;
  const sortedPrefixes = Array.from(
    new Set(combinedPrefixes.map((p) => String(p ?? '').trim()).filter(Boolean))
  ).sort((a, b) => b.length - a.length);

  const cleanedCompare = caseInsensitive ? cleaned.toLowerCase() : cleaned;
  const matchedPrefix = sortedPrefixes.find((p) =>
    cleanedCompare.startsWith(caseInsensitive ? p.toLowerCase() : p)
  );

  if (matchedPrefix) {
    const actualPrefix = cleaned.slice(0, matchedPrefix.length);
    const withoutPrefix = cleaned
      .slice(matchedPrefix.length)
      .replace(INVISIBLE_LEADING_RE, '')
      .trim();
    if (!withoutPrefix) return null;

    const spaceIdx = withoutPrefix.search(/\s/);
    const rawName = (spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx))
      .replace(INVISIBLE_LEADING_RE, '');
    if (!rawName) return null;
    if (!caseInsensitive && rawName !== rawName.toLowerCase()) {
      const extraCommands = opts.extraKnownCommands ? Array.from(opts.extraKnownCommands) : [];
      const hasExactExtra = extraCommands.some(
        (c) => normalizeCommandToken(c) === rawName.toLowerCase() && c.trim() === rawName
      );
      if (KNOWN_WHATSAPP_COMMANDS_SET.has(rawName.toLowerCase()) && !hasExactExtra) {
        return null;
      }
    }
    const name = caseInsensitive ? rawName.toLowerCase() : rawName;
    if (!name) return null;

    const argsText = spaceIdx === -1 ? '' : withoutPrefix.slice(spaceIdx + 1).trim();
    return { prefix: actualPrefix, name, rawName, argsText };
  }

  if (triggerMode !== 'PREFIX_OPTIONAL') {
    return null;
  }

  // Prefixless command trigger: ONLY matches when the command/alias is the first token after whitespace.
  const spaceIdx = cleaned.search(/\s/);
  const rawName = (spaceIdx === -1 ? cleaned : cleaned.slice(0, spaceIdx))
    .replace(INVISIBLE_LEADING_RE, '');
  if (!rawName || rawName.length < 2) {
    return null;
  }
  const normalizedCandidate = caseInsensitive ? rawName.toLowerCase() : rawName;
  // Require strict lowercase match when caseInsensitive is disabled
  if (!caseInsensitive && rawName !== rawName.toLowerCase()) {
    return null;
  }

  const isKnownCore = KNOWN_WHATSAPP_COMMANDS_SET.has(normalizedCandidate);
  let isKnownExtra = false;
  if (!isKnownCore && opts.extraKnownCommands) {
    for (const extra of opts.extraKnownCommands) {
      const cleanExtra = normalizeCommandToken(extra);
      if (cleanExtra && cleanExtra === normalizedCandidate) {
        isKnownExtra = true;
        break;
      }
    }
  }

  if (!isKnownCore && !isKnownExtra) {
    return null;
  }

  const argsText = spaceIdx === -1 ? '' : cleaned.slice(spaceIdx + 1).trim();
  return { prefix: '', name: normalizedCandidate, rawName, argsText };
}

export const KNOWN_WHATSAPP_COMMANDS = Array.from(
  new Set(
    REGISTERED_COMMANDS.flatMap((c) => c.aliases)
      .concat(['schedule'])
      .map((a) => normalizeCommandToken(a))
      .filter(Boolean)
  )
);

const KNOWN_WHATSAPP_COMMANDS_SET = new Set<string>(KNOWN_WHATSAPP_COMMANDS);

const CANONICAL_ALIAS_MAP = new Map<string, string>();
for (const cmd of REGISTERED_COMMANDS) {
  const canon = normalizeCommandToken(cmd.name);
  CANONICAL_ALIAS_MAP.set(canon, canon);
  for (const alias of cmd.aliases) {
    const normAlias = normalizeCommandToken(alias);
    if (normAlias) CANONICAL_ALIAS_MAP.set(normAlias, canon);
  }
}

export function isKnownWhatsAppCommand(commandName: string): boolean {
  return KNOWN_WHATSAPP_COMMANDS_SET.has(normalizeCommandToken(commandName));
}

export function isOwnerOnlyCommand(commandName: string): boolean {
  return OWNER_ONLY_COMMANDS.has(normalizeCommandToken(commandName));
}

export function resolveCanonicalCommand(commandOrAlias: string): string | null {
  return CANONICAL_ALIAS_MAP.get(normalizeCommandToken(commandOrAlias)) ?? null;
}

export function detectCommandAliasCollisions(): Array<{ alias: string; commands: string[] }> {
  const owners = new Map<string, Set<string>>();
  for (const cmd of REGISTERED_COMMANDS) {
    const canon = normalizeCommandToken(cmd.name);
    for (const rawAlias of [cmd.name, ...cmd.aliases]) {
      const a = normalizeCommandToken(rawAlias);
      if (!a) continue;
      let set = owners.get(a);
      if (!set) {
        set = new Set<string>();
        owners.set(a, set);
      }
      set.add(canon);
    }
  }
  const collisions: Array<{ alias: string; commands: string[] }> = [];
  for (const [alias, set] of owners.entries()) {
    if (set.size > 1) {
      collisions.push({ alias, commands: Array.from(set) });
    }
  }
  return collisions;
}

export class CommandHandler {
  private readonly ctx: CommandRuntimeContext;
  private readonly botSentMessageIds = new Set<string>();
  private readonly processedIncomingIds = new Set<string>();

  constructor(ctx: CommandRuntimeContext) {
    this.ctx = ctx;
  }

  rememberBotSentId(messageId: string | undefined | null): void {
    if (!messageId) return;
    this.botSentMessageIds.add(messageId);
    if (this.botSentMessageIds.size > 1000) {
      const oldest = this.botSentMessageIds.values().next().value;
      if (oldest) this.botSentMessageIds.delete(oldest);
    }
  }

  isBotOwnMessageId(messageId: string | undefined | null): boolean {
    return Boolean(messageId && this.botSentMessageIds.has(messageId));
  }

  markProcessedMessage(messageId: string | undefined | null): boolean {
    if (!messageId) return true;
    if (this.processedIncomingIds.has(messageId)) {
      return false;
    }
    this.processedIncomingIds.add(messageId);
    if (this.processedIncomingIds.size > 2000) {
      const oldest = this.processedIncomingIds.values().next().value;
      if (oldest) this.processedIncomingIds.delete(oldest);
    }
    return true;
  }

  parseCommand(rawText: string): ParsedCommandToken | null {
    const config = this.ctx.configManager.get();
    const extraKnownCommands = this.ctx.openPluginHost?.getRegisteredCommandNames?.();
    return parseCommandText(rawText, {
      prefixes: config.commandPrefixes,
      triggerMode: config.commandTriggerMode ?? 'PREFIX_OPTIONAL',
      customPrefix: config.customCommandPrefix ?? '',
      caseInsensitive: config.commandCaseInsensitive !== false,
      extraKnownCommands,
    });
  }

  private describeForwardTarget(config: AutoReadStoryConfig): string {
    if (config.forwardTargetMode === 'GROUP' && config.forwardTargetJid) {
      return `Grup (${canonicalizeGroupId(config.forwardTargetJid) || config.forwardTargetJid})`;
    }
    if (config.forwardTargetMode === 'NUMBER' && config.forwardTargetJid) {
      return `Nomor (${maskPhoneNumber(config.forwardTargetJid, config.sensorNomor)})`;
    }
    return config.language === 'id' ? 'Chat Pribadi Pemilik (OWNER)' : 'Owner Private Chat';
  }

  buildInteractiveMenuPayload(options: {
    categoryRaw?: string;
    isOwner: boolean;
    prefix?: string;
    enableNativeInteractive?: boolean;
  }): InteractiveCardPayload {
    const config = this.ctx.configManager.get();
    const nativeInteractiveActive =
      typeof options.enableNativeInteractive === 'boolean'
        ? options.enableNativeInteractive
        : config.nativeInteractiveEnabled === true;
    const lang = config.language;
    const prefix =
      options.prefix || config.customCommandPrefix?.trim() || config.commandPrefixes?.[0] || '#';
    const accessMode = config.accessMode ?? 'SELF';
    const rawCat = String(options.categoryRaw ?? '').trim().toLowerCase();

    const pList = [
      ...(config.commandPrefixes ?? ['.', '#', '!', '/']),
      ...(config.customCommandPrefix?.trim() ? [config.customCommandPrefix.trim()] : []),
    ].join(' ');
    const aiConfigured = this.ctx.aiSettingsManager?.isAnyProviderConfigured() ?? false;

    const categoryMap: Record<
      string,
      {
        title: string;
        subtitle: string;
        assetKey: AssetConfigKey;
        bodyLines: string[];
      }
    > = {
      account: {
        title: 'WA AGENT — AKUN & KEAMANAN',
        subtitle: `Mode Akses: ${accessMode}`,
        assetKey: 'CUYARA_MENU_ACCOUNT_IMAGE_URL',
        bodyLines: [
          `• ${prefix}self / ${prefix}public — Atur hak akses perintah`,
          `• ${prefix}prioritas <add|del|list> — Kontak prioritas`,
          `• ${prefix}tujuan <self|status|listgrup|nomor> — Rute forward`,
          `• ${prefix}whitelist / ${prefix}blacklist — Filter story`,
          `• ${prefix}dasbor · ${prefix}remote · ${prefix}pinreset — Kontrol web & PIN`,
        ],
      },
      system: {
        title: 'WA AGENT — SISTEM & GRUP',
        subtitle: `Uptime: ${formatDuration(this.ctx.getUptimeMs())}`,
        assetKey: 'CUYARA_MENU_SYSTEM_IMAGE_URL',
        bodyLines: [
          `• ${prefix}status · ${prefix}ping — Kesehatan koneksi & uptime`,
          `• ${prefix}set <fitur> <on|off> — Sakelar fitur cepat`,
          `• ${prefix}lang <id|en> · ${prefix}backup — Bahasa & backup`,
          `• ${prefix}antispam · ${prefix}antilink · ${prefix}welcome · ${prefix}goodbye`,
          `• ${prefix}alert · ${prefix}monitor · ${prefix}listkontak`,
        ],
      },
      media: {
        title: 'WA AGENT — MEDIA, STIKER & DOKUMEN',
        subtitle: 'FFmpegKit · Sharp · WebP · PDF',
        assetKey: 'CUYARA_MENU_MEDIA_IMAGE_URL',
        bodyLines: [
          `• ${prefix}s — Foto/Video/GIF menjadi stiker WebP`,
          `• ${prefix}toimg — Ubah stiker ke gambar PNG`,
          `• ${prefix}brat / ${prefix}bratvideo — Stiker teks Brat`,
          `• ${prefix}sa [link/judul] — Sticker Audio MP4 / PTT / MP3`,
          `• ${prefix}qr · ${prefix}qrmedia · ${prefix}pdf — QR Code & PDF`,
        ],
      },
      downloader: {
        title: 'WA AGENT — DOWNLOADER & CAPTURE',
        subtitle: `Story DL: ${config.downloadMediaStatus ? 'ON' : 'OFF'} · ViewOnce: ${config.viewOnce ? 'ON' : 'OFF'}`,
        assetKey: 'CUYARA_MENU_DOWNLOADER_IMAGE_URL',
        bodyLines: [
          `• ${prefix}sa <link_tiktok_publik> — Unduh audio/video TikTok publik`,
          `• Story Downloader — Aktif untuk kontak prioritas & non-prioritas`,
          `• ViewOnce Capture (${config.viewOnce ? 'ON' : 'OFF'}) — Simpan media sekali lihat`,
          `• ${prefix}rvo (alias: ${prefix}vv, ${prefix}vo, ${prefix}viewonce, ${prefix}readviewonce, ${prefix}rvv) — Reply pesan View Once`,
          `• Anti-Delete (${config.antiDeleteMessage ? 'ON' : 'OFF'}) & Anti-Edit (${config.antiEditMessage ? 'ON' : 'OFF'})`,
        ],
      },
      story: {
        title: 'WA AGENT — STORY MANAGER',
        subtitle: `Read: ${config.autoReadStatus ? 'ON' : 'OFF'} · Like: ${config.autoLikeStatus ? 'ON' : 'OFF'}`,
        assetKey: 'CUYARA_MENU_STORY_IMAGE_URL',
        bodyLines: [
          `• ${prefix}poststory <teks> [| nomor] — Posting status WhatsApp`,
          `• ${prefix}set autoread <on|off> — Auto lihat story`,
          `• ${prefix}set autolike <on|off> — Auto reaksi story`,
          `• ${prefix}set downloadstory <on|off> — Unduh & teruskan story`,
          `• ${prefix}whitelist / ${prefix}blacklist / ${prefix}prioritas`,
        ],
      },
      remote: {
        title: 'WA AGENT — REMOTE & DASBOR',
        subtitle: 'Akses Aman via Proxy & LAN Lokal',
        assetKey: 'CUYARA_MENU_REMOTE_IMAGE_URL',
        bodyLines: [
          `• ${prefix}remote link [15m|1h|6h|24h|72h] — Link & kode pairing internet`,
          `• ${prefix}remote status — Cek status tunnel & perangkat aktif`,
          `• ${prefix}remote revoke — Cabut pairing pending tanpa memutus sesi aktif`,
          `• ${prefix}dasbor [status|off|revoke] — Web dashboard Wi-Fi/LAN lokal`,
        ],
      },
      tools: {
        title: 'WA AGENT — AI & TOOLS',
        subtitle: `AI: ${aiConfigured ? 'Siap' : 'Belum Diatur'}`,
        assetKey: 'CUYARA_MENU_SYSTEM_IMAGE_URL',
        bodyLines: [
          `• ${prefix}ai <tanya> · ${prefix}responder · ${prefix}jadwal`,
          `• ${prefix}catat · ${prefix}rekap · ${prefix}format`,
          `• ${prefix}ingat · ${prefix}todo · ${prefix}save · ${prefix}vault`,
        ],
      },
    };

    const aliasToCat: Record<string, string> = {
      akun: 'account',
      account: 'account',
      keamanan: 'account',
      security: 'account',
      sistem: 'system',
      system: 'system',
      grup: 'system',
      group: 'system',
      media: 'media',
      stiker: 'media',
      sticker: 'media',
      downloader: 'downloader',
      dl: 'downloader',
      story: 'story',
      status: 'story',
      remote: 'remote',
      dasbor: 'remote',
      tools: 'tools',
      ai: 'tools',
    };

    const resolvedCat = aliasToCat[rawCat];
    const ownerOnlyCats = new Set(['account', 'system', 'story', 'remote']);
    if (resolvedCat && categoryMap[resolvedCat] && (options.isOwner || !ownerOnlyCats.has(resolvedCat))) {
      const cat = categoryMap[resolvedCat];
      return {
        title: cat.title,
        subtitle: cat.subtitle,
        assetKey: cat.assetKey,
        bodyText: cat.bodyLines.join('\n'),
        footer: CUYARA_ASSISTANT_FOOTER,
        preferNativeInteractive: nativeInteractiveActive,
        buttons: [
          { id: `${prefix}menu`, displayText: 'Menu Utama' },
          { id: `${prefix}fitur`, displayText: 'Semua Fitur' },
          ...(resolvedCat === 'remote' && options.isOwner
            ? [
                {
                  id: 'cta:remote_portal',
                  type: 'cta_url' as const,
                  displayText: 'Portal Remote',
                  url: 'https://itsmecuya.vercel.app',
                },
              ]
            : options.isOwner
              ? [{ id: `${prefix}status`, displayText: 'Status Bot' }]
              : [{ id: `${prefix}donasi`, displayText: 'Info Pengembang' }]),
        ],
      };
    }

    const activePlugins =
      this.ctx.openPluginHost
        ?.getSnapshot()
        .plugins.filter((p) => !p.isBuiltIn && p.enabled && p.status === 'ACTIVE') ?? [];
    const visiblePlugins = activePlugins.filter((p) => options.isOwner || p.access === 'PUBLIC');

    const overviewLines = [
      lang === 'id'
        ? 'Halo! Pilih kategori di tombol *Pilih Kategori* atau gunakan tombol aksi cepat di bawah.'
        : 'Hello! Choose a category from the *Select Category* button or tap a quick action below.',
      '',
      `Status   : ${this.ctx.isConnected() ? '🟢 TERHUBUNG' : '🟡 STANDBY'} · Mode *${accessMode}*`,
      `Uptime   : ${formatDuration(this.ctx.getUptimeMs())} · Prefix: ${pList}`,
      `Story    : Read ${config.autoReadStatus ? 'ON' : 'OFF'} · Like ${config.autoLikeStatus ? 'ON' : 'OFF'} · DL ${config.downloadMediaStatus ? 'ON' : 'OFF'}`,
      `Proteksi : Anti-Del ${config.antiDeleteMessage ? 'ON' : 'OFF'} · Anti-Edit ${config.antiEditMessage ? 'ON' : 'OFF'} · ViewOnce ${config.viewOnce ? 'ON' : 'OFF'}`,
      ...(options.isOwner
        ? [
            `Routing  : ${config.priorityNumbers.length} prioritas · ${this.describeForwardTarget(config)}`,
            `Layanan  : AI ${aiConfigured ? 'Siap' : 'Belum Atur'} · Plugin ${visiblePlugins.length}`,
          ]
        : [`Layanan  : AI ${aiConfigured ? 'Siap' : 'Belum Atur'}`]),
      ...(visiblePlugins.length > 0
        ? [
            '',
            lang === 'id' ? '*Plugin Eksternal Aktif:*' : '*Active External Plugins:*',
            ...visiblePlugins.slice(0, 8).map((p) => {
              const cmds = p.commands.map((c) => `${prefix}${c}`).join(', ') || '-';
              const badge = p.access === 'OWNER' ? ' [Owner]' : '';
              return `• ${p.name}${badge}: ${cmds}`;
            }),
          ]
        : []),
    ];

    return {
      title: lang === 'id' ? 'WA AGENT ASSISTANT' : 'WA AGENT MENU',
      subtitle: 'Pusat Kendali WhatsApp Pintar',
      assetKey: 'CUYARA_MENU_BANNER_URL',
      bodyText: overviewLines.join('\n'),
      footer: CUYARA_ASSISTANT_FOOTER,
      buttonLabel: 'Pilih Kategori',
      preferNativeInteractive: nativeInteractiveActive,
      sections: [
        {
          title: 'Kategori Menu Utama',
          rows: [
            ...(options.isOwner
              ? [
                  {
                    id: `${prefix}menu account`,
                    title: 'Akun & Keamanan',
                    description: 'Mode akses, prioritas, tujuan forward & filter',
                  },
                  {
                    id: `${prefix}menu system`,
                    title: 'Sistem & Grup',
                    description: 'Status runtime, setelan fitur, moderasi grup & backup',
                  },
                ]
              : []),
            {
              id: `${prefix}menu media`,
              title: 'Media, Stiker & Dokumen',
              description: 'Stiker WebP, Brat, Sticker Audio, QR & PDF',
            },
            {
              id: `${prefix}menu downloader`,
              title: 'Downloader & Capture',
              description: 'TikTok audio, Story DL, ViewOnce, Anti-Delete/Edit',
            },
            ...(options.isOwner
              ? [
                  {
                    id: `${prefix}menu story`,
                    title: 'Story Manager',
                    description: 'Post Story, Auto-Read/Like, Whitelist & Blacklist',
                  },
                  {
                    id: `${prefix}menu remote`,
                    title: 'Remote Control & Dasbor',
                    description: 'Link pairing remote via Vercel & Web LAN lokal',
                  },
                ]
              : []),
            {
              id: `${prefix}menu tools`,
              title: 'AI & Personal Tools',
              description: 'AI Assistant, reminder, vault & produktivitas',
            },
          ],
        },
      ],
      fallbackButtons: [
        { id: `${prefix}fitur`, displayText: 'Daftar Fitur' },
        { id: `${prefix}donasi`, displayText: 'Info Pengembang' },
        ...(options.isOwner
          ? [{ id: `${prefix}remote status`, displayText: 'Status Remote' }]
          : [{ id: `${prefix}ping`, displayText: 'Cek Ping' }]),
      ],
    };
  }

  buildInteractiveFiturPayload(options: {
    isOwner: boolean;
    prefix?: string;
    bodyText?: string;
    enableNativeInteractive?: boolean;
  }): InteractiveCardPayload {
    const config = this.ctx.configManager.get();
    const nativeInteractiveActive =
      typeof options.enableNativeInteractive === 'boolean'
        ? options.enableNativeInteractive
        : config.nativeInteractiveEnabled === true;
    const lang = config.language;
    const prefix =
      options.prefix || config.customCommandPrefix?.trim() || config.commandPrefixes?.[0] || '#';
    const accessMode = config.accessMode ?? 'SELF';
    const pList = (config.commandPrefixes ?? ['.', '#', '!', '/']).join(' ');
    const aiConfigured = this.ctx.aiSettingsManager?.isAnyProviderConfigured() ?? false;
    const activeExternalPlugins =
      this.ctx.openPluginHost
        ?.getSnapshot()
        .plugins.filter((p) => !p.isBuiltIn && p.enabled && p.status === 'ACTIVE') ?? [];
    const visibleExternal = activeExternalPlugins.filter((p) => options.isOwner || p.access === 'PUBLIC');

    const defaultBodyLines: string[] = [
      `Mode Akses : *${accessMode}* · Prefix: ${pList}`,
      `Peran Anda : ${options.isOwner ? 'Owner / Perangkat Ter-pair' : 'Pengguna Umum (Public)'}`,
      '',
      `*🎛️ Kontrol & Remote:* ${prefix}menu, ${prefix}fitur, ${prefix}ping, ${prefix}status${options.isOwner ? `, ${prefix}remote, ${prefix}dasbor, ${prefix}set, ${prefix}self/${prefix}public, ${prefix}backup` : ''}`,
      `*🎨 Media & Dokumen:* ${prefix}s, ${prefix}toimg, ${prefix}brat, ${prefix}bratvideo, ${prefix}sa, ${prefix}qr, ${prefix}qrmedia, ${prefix}pdf`,
      `*🤖 Otomasi & AI:* ${prefix}ai (${aiConfigured ? 'Siap' : 'Belum Atur'})${options.isOwner ? `, ${prefix}responder, ${prefix}jadwal, ${prefix}kirimchat` : ''}`,
      `*🧰 Produktivitas:* ${prefix}ingat, ${prefix}todo, ${prefix}format, ${prefix}catat, ${prefix}rekap${options.isOwner ? `, ${prefix}save, ${prefix}vault` : ''}`,
      ...(options.isOwner
        ? [
            `*🛡️ Story & Grup:* ${prefix}prioritas, ${prefix}tujuan, ${prefix}whitelist, ${prefix}blacklist, ${prefix}poststory, ${prefix}antispam, ${prefix}antilink, ${prefix}welcome, ${prefix}goodbye`,
          ]
        : []),
      ...(visibleExternal.length > 0
        ? [
            '',
            `*🧩 Plugin Eksternal Aktif (${visibleExternal.length}):* ` +
              visibleExternal
                .slice(0, 6)
                .map((p) => `${p.name} (${p.commands.map((c) => `${prefix}${c}`).join(', ') || 'hook'})`)
                .join(' · '),
          ]
        : []),
    ];

    return {
      title: lang === 'id' ? 'PANDUAN FITUR WA AGENT' : 'WA AGENT FEATURE GUIDE',
      subtitle: `Mode ${accessMode} · Prefix ${pList}`,
      assetKey: 'CUYARA_MENU_BANNER_URL',
      bodyText: options.bodyText || defaultBodyLines.join('\n'),
      footer: CUYARA_ASSISTANT_FOOTER,
      buttonLabel: 'Buka Kategori',
      preferNativeInteractive: nativeInteractiveActive,
      sections: [
        {
          title: 'Navigasi Kategori Fitur',
          rows: [
            ...(options.isOwner
              ? [
                  {
                    id: `${prefix}menu account`,
                    title: 'Akun & Keamanan',
                    description: 'Mode akses, prioritas, tujuan forward & filter',
                  },
                  {
                    id: `${prefix}menu system`,
                    title: 'Sistem & Grup',
                    description: 'Status runtime, moderasi grup & backup',
                  },
                  {
                    id: `${prefix}menu story`,
                    title: 'Story Manager',
                    description: 'Post Story, Auto-Read/Like, Whitelist & Blacklist',
                  },
                  {
                    id: `${prefix}menu remote`,
                    title: 'Remote Control & Dasbor',
                    description: 'Link pairing remote via Vercel & Web LAN lokal',
                  },
                ]
              : []),
            {
              id: `${prefix}menu media`,
              title: 'Media, Stiker & Dokumen',
              description: 'Stiker WebP, Brat, Sticker Audio, QR & PDF',
            },
            {
              id: `${prefix}menu downloader`,
              title: 'Downloader & Capture',
              description: 'TikTok audio, Story DL, ViewOnce, Anti-Delete/Edit',
            },
            {
              id: `${prefix}menu store`,
              title: 'AI, Business Store & Tools',
              description: 'AI Assistant, katalog toko, QRIS & produktivitas',
            },
          ],
        },
      ],
      fallbackButtons: [
        { id: `${prefix}menu`, displayText: 'Menu Utama' },
        { id: `${prefix}donasi`, displayText: 'Donasi / QRIS' },
        ...(options.isOwner
          ? [{ id: `${prefix}status`, displayText: 'Status Bot' }]
          : [{ id: `${prefix}ping`, displayText: 'Cek Ping' }]),
      ],
    };
  }

  async execute(
    rawText: string,
    source: 'DASHBOARD' | 'WHATSAPP' = 'DASHBOARD',
    isOwner = source === 'DASHBOARD',
    msgContext?: CommandMessageContext
  ): Promise<CommandExecutionResult> {
    const trimmed = rawText.trim();
    const parsed = this.parseCommand(trimmed);
    const config = this.ctx.configManager.get();
    const lang = config.language;
    const defaultPrefix =
      config.customCommandPrefix?.trim() || config.commandPrefixes?.[0] || '#';

    if (!parsed) {
      const pList = [
        ...(config.commandPrefixes ?? ['#']),
        ...(config.customCommandPrefix?.trim() ? [config.customCommandPrefix.trim()] : []),
      ].join(' ');
      const triggerMode = config.commandTriggerMode ?? 'PREFIX_OPTIONAL';
      return {
        ok: false,
        command: trimmed,
        output:
          lang === 'id'
            ? triggerMode === 'PREFIX_OPTIONAL'
              ? `Perintah tidak dikenali. Gunakan nama perintah langsung di awal pesan (misal menu, help, ping) atau prefix (${pList}) seperti #menu.`
              : `Gunakan salah satu prefix aktif (${pList}) misalnya #menu atau !ping.`
            : triggerMode === 'PREFIX_OPTIONAL'
              ? `Unrecognized command. Start with a command name (e.g., menu, help, ping) or use an active prefix (${pList}) such as #menu.`
              : `Use an active prefix (${pList}) such as #menu or !ping.`,
      };
    }

    const { name, argsText } = parsed;
    const prefix = parsed.prefix || defaultPrefix;

    if (source === 'WHATSAPP' && OWNER_ONLY_COMMANDS.has(name) && !isOwner) {
      this.ctx.securityAudit?.record(
        'whatsapp_non_owner',
        `BLOCKED_CMD:${name}`,
        false,
        `Non-owner attempted ${prefix}${name}`
      );
      return {
        ok: false,
        command: trimmed,
        output:
          lang === 'id'
            ? 'Akses ditolak: perintah ini hanya dapat dijalankan oleh pemilik bot.'
            : 'Access denied: this command can only be executed by the bot owner.',
      };
    }

    if (name === 'ping') {
      const statusText = this.ctx.isConnected() ? 'CONNECTED' : 'STANDBY';
      const output = `pong! WA AGENT (${statusText} · Uptime ${formatDuration(this.ctx.getUptimeMs())})`;
      this.ctx.logger.push('INFO', 'COMMAND', `[${source}] ${trimmed} -> ${output}`);
      return { ok: true, command: trimmed, output };
    }

    if (name === 'testbutton') {
      const subArg = argsText.trim().toLowerCase();
      const diag = this.ctx.configManager.getDiagnostics?.();
      const testEnabled = config.nativeQuickReplyTestEnabled === true;
      const nativeEnabled = config.nativeInteractiveEnabled === true;
      const sourceLabel = diag
        ? `${diag.configSource} (${diag.configFileLabel} · ${diag.lastUpdateChannel})`
        : 'ConfigManager (config.json)';

      if (subArg === 'diag' || subArg === 'status' || subArg === 'check' || subArg === 'cek') {
        if (source === 'WHATSAPP' && !isOwner) {
          return {
            ok: false,
            command: trimmed,
            output:
              lang === 'id'
                ? 'Akses ditolak: diagnostik konfigurasi hanya dapat dilihat oleh pemilik bot.'
                : 'Access denied: configuration diagnostics are restricted to the bot owner.',
          };
        }
        const rtDiag = this.ctx.getQuickReplyDiagnostics?.();
        const lastOutcome = rtDiag?.lastOutcome ?? null;
        const extraId = rtDiag
          ? [
              `• Sesi Quick Reply Aktif: ${rtDiag.activeSessions} (tombol diklik=${rtDiag.respondedButtonsTotal})`,
              lastOutcome
                ? `• Uji Terakhir: status=${lastOutcome.deliveryStatus} · serverAck=${String(lastOutcome.serverAckReceived)} · deliveryAck=${String(lastOutcome.deliveryAckReceived)} · nack=${String(lastOutcome.nackReceived)}${lastOutcome.nackErrorCode ? `(${lastOutcome.nackErrorCode})` : ''} · timeout=${String(lastOutcome.timedOut)} · fallback=${lastOutcome.fallbackCount}${lastOutcome.fallbackReason ? ` (${lastOutcome.fallbackReason})` : ''} · clientRenderVerified=${String(lastOutcome.realClientRenderVerified)}`
                : '• Uji Terakhir: belum ada eksekusi pada sesi runtime saat ini',
            ]
          : [];
        const extraEn = rtDiag
          ? [
              `• Active Quick Reply Sessions: ${rtDiag.activeSessions} (clicks=${rtDiag.respondedButtonsTotal})`,
              lastOutcome
                ? `• Last Test: status=${lastOutcome.deliveryStatus} · serverAck=${String(lastOutcome.serverAckReceived)} · deliveryAck=${String(lastOutcome.deliveryAckReceived)} · nack=${String(lastOutcome.nackReceived)}${lastOutcome.nackErrorCode ? `(${lastOutcome.nackErrorCode})` : ''} · timeout=${String(lastOutcome.timedOut)} · fallback=${lastOutcome.fallbackCount}${lastOutcome.fallbackReason ? ` (${lastOutcome.fallbackReason})` : ''} · clientRenderVerified=${String(lastOutcome.realClientRenderVerified)}`
                : '• Last Test: no execution recorded in current runtime session',
            ]
          : [];
        return {
          ok: true,
          command: trimmed,
          output:
            lang === 'id'
              ? [
                  '=== DIAGNOSTIK NATIVE QUICK REPLY (#testbutton) ===',
                  `• nativeQuickReplyTestEnabled: ${String(testEnabled)}`,
                  `• nativeInteractiveEnabled: ${String(nativeEnabled)}`,
                  `• Sumber Konfigurasi: ${sourceLabel}`,
                  `• Status Runtime: ${testEnabled ? 'SIAP (berlaku langsung tanpa restart)' : 'NONAKTIF (aktifkan dengan #set testbutton on)'}`,
                  ...extraId,
                ].join('\n')
              : [
                  '=== NATIVE QUICK REPLY DIAGNOSTICS (#testbutton) ===',
                  `• nativeQuickReplyTestEnabled: ${String(testEnabled)}`,
                  `• nativeInteractiveEnabled: ${String(nativeEnabled)}`,
                  `• Config Source: ${sourceLabel}`,
                  `• Runtime Status: ${testEnabled ? 'READY (applied live without restart)' : 'DISABLED (enable via #set testbutton on)'}`,
                  ...extraEn,
                ].join('\n'),
        };
      }

      if (!testEnabled) {
        if (source === 'WHATSAPP' && !isOwner) {
          return {
            ok: false,
            command: trimmed,
            output:
              lang === 'id'
                ? 'Fitur #testbutton saat ini sedang dinonaktifkan oleh owner.'
                : 'The #testbutton feature is currently disabled by the owner.',
          };
        }
        return {
          ok: false,
          command: trimmed,
          output:
            lang === 'id'
              ? [
                  'Eksperimen #testbutton saat ini nonaktif (nativeQuickReplyTestEnabled=false).',
                  '',
                  'Diagnostik Konfigurasi:',
                  `• nativeQuickReplyTestEnabled: ${String(testEnabled)}`,
                  `• nativeInteractiveEnabled: ${String(nativeEnabled)}`,
                  `• Sumber konfigurasi: ${sourceLabel}`,
                  '',
                  'Cara mengaktifkan (owner, langsung aktif tanpa restart):',
                  `• WhatsApp owner: ${prefix}set testbutton on`,
                  '• Dashboard Web/Android: Fitur Bot -> toggle Native Quick Reply Test (#testbutton)',
                  '• API resmi: PUT /api/bot/config {"nativeQuickReplyTestEnabled":true}',
                ].join('\n')
              : [
                  'The #testbutton experiment is currently disabled (nativeQuickReplyTestEnabled=false).',
                  '',
                  'Configuration Diagnostics:',
                  `• nativeQuickReplyTestEnabled: ${String(testEnabled)}`,
                  `• nativeInteractiveEnabled: ${String(nativeEnabled)}`,
                  `• Config source: ${sourceLabel}`,
                  '',
                  'How to enable (owner, applies live without restart):',
                  `• Owner WhatsApp: ${prefix}set testbutton on`,
                  '• Web/Android Dashboard: Bot Features -> Native Quick Reply Test (#testbutton)',
                  '• Official API: PUT /api/bot/config {"nativeQuickReplyTestEnabled":true}',
                ].join('\n'),
        };
      }
      if (!this.ctx.isConnected()) {
        return {
          ok: false,
          command: trimmed,
          output:
            lang === 'id'
              ? 'Perintah #testbutton hanya tersedia ketika bot WhatsApp sudah terhubung.'
              : 'The #testbutton command is only available when the WhatsApp bot is connected.',
        };
      }
      const remoteLower = String(msgContext?.remoteJid ?? '').trim().toLowerCase();
      if (
        msgContext?.targetGroupJid ||
        isGroupTransportJid(remoteLower) ||
        remoteLower.endsWith('@broadcast') ||
        remoteLower.endsWith('@newsletter')
      ) {
        return {
          ok: false,
          command: trimmed,
          output:
            lang === 'id'
              ? 'Perintah #testbutton hanya diizinkan pada private chat (bukan grup/broadcast).'
              : 'The #testbutton command is only allowed in private chats.',
        };
      }
      this.ctx.logger.push(
        'INFO',
        'COMMAND',
        `[NATIVE_QUICK_REPLY_TEST] [${source}] ${trimmed} -> disiapkan untuk uji quick_reply`
      );
      return {
        ok: true,
        command: trimmed,
        output: NATIVE_QUICK_REPLY_TEST_BODY,
      };
    }

    if (name === 'status') {
      const plugins = this.ctx.pluginManager?.getSnapshot();
      const accessMode = config.accessMode ?? 'SELF';
      const diag = this.ctx.configManager.getDiagnostics?.();
      const sourceLabel = diag
        ? `${diag.configSource} (${diag.configFileLabel})`
        : 'ConfigManager (config.json)';
      const lines = [
        '=== STATUS WA AGENT ===',
        `Koneksi: ${this.ctx.isConnected() ? 'CONNECTED' : 'STANDBY'} · Mode Akses: ${accessMode} · Uptime: ${formatDuration(this.ctx.getUptimeMs())}`,
        `Tujuan Penerusan (${prefix}tujuan): ${this.describeForwardTarget(config)}`,
        `Nomor Prioritas (${prefix}prioritas): ${config.priorityNumbers.length} nomor`,
        `Whitelist / Blacklist: ${config.whiteList.length} / ${config.blackList.length}`,
        `Anti-Delete: ${config.antiDeleteMessage ? 'ON' : 'OFF'} · Anti-Edit: ${config.antiEditMessage ? 'ON' : 'OFF'}`,
        `View Once: ${config.viewOnce ? 'ON' : 'OFF'} · Download Story: ${config.downloadMediaStatus ? 'ON' : 'OFF'}`,
        `Native Quick Reply Test (#testbutton): nativeQuickReplyTestEnabled=${String(config.nativeQuickReplyTestEnabled === true)} · nativePollMenuEnabled=${String(config.nativePollMenuEnabled === true)} · nativeInteractiveEnabled=${String(config.nativeInteractiveEnabled === true)} · Sumber=${sourceLabel}`,
        `Plugin: ${plugins?.autoResponders.length ?? 0} Auto-Responder · ${plugins?.scheduledTasks.length ?? 0} Jadwal`,
      ];
      return { ok: true, command: trimmed, output: lines.join('\n') };
    }

    if (name === 'self' || name === 'public') {
      const nextMode = name === 'self' ? 'SELF' : 'PUBLIC';
      this.ctx.configManager.update({ accessMode: nextMode });
      this.ctx.onConfigUpdated?.();
      const output =
        nextMode === 'SELF'
          ? 'Mode akses diubah ke SELF (hanya pemilik bot & device ter-pair yang dapat memakai perintah).'
          : 'Mode akses diubah ke PUBLIC (semua user dapat memakai perintah umum; perintah admin/owner tetap terkunci).';
      this.ctx.logger.push('INFO', 'SECURITY', `[${source}] ${trimmed} -> accessMode=${nextMode}`);
      return { ok: true, command: trimmed, output };
    }

    if (name === 'menu' || name === 'help' || name === 'bantuan') {
      const card = this.buildInteractiveMenuPayload({
        categoryRaw: argsText,
        isOwner,
        prefix,
      });

      const activePlugins =
        this.ctx.openPluginHost
          ?.getSnapshot()
          .plugins.filter((p) => !p.isBuiltIn && p.enabled && p.status === 'ACTIVE') ?? [];
      const visiblePlugins = activePlugins.filter((p) => isOwner || p.access === 'PUBLIC');

      const lines: string[] = [
        `╭━━━〔 🤖 ${card.title} 〕━━━╮`,
        ...(card.subtitle ? [`┃ _${card.subtitle}_`] : []),
        '┃',
        ...card.bodyText.split('\n').map((l) => (l ? `┃ ${l}` : '┃')),
      ];

      if (card.sections && card.sections.length > 0) {
        lines.push('┃');
        lines.push(
          lang === 'id'
            ? '┃ *Kategori Cepat (balas angka atau ketik perintah):*'
            : '┃ *Quick Categories (reply number or type command):*'
        );
        let idx = 1;
        for (const sec of card.sections) {
          for (const row of sec.rows) {
            lines.push(`┃   ${idx}. *${row.title}* (\`${row.id}\`)`);
            if (row.description) {
              lines.push(`┃      _${row.description}_`);
            }
            idx += 1;
          }
        }
      }

      if (visiblePlugins.length > 0) {
        lines.push('┃');
        lines.push(lang === 'id' ? '┃ *Plugin Eksternal Aktif:*' : '┃ *Active External Plugins:*');
        for (const p of visiblePlugins.slice(0, 8)) {
          const cmds = p.commands.map((c) => `${prefix}${c}`).join(', ') || '-';
          const badge = p.access === 'OWNER' ? ' [Owner]' : '';
          lines.push(`┃   • ${p.name}${badge}: ${cmds}`);
        }
      }

      lines.push('┃');
      lines.push(`┃ 💡 *${prefix}fitur* untuk daftar lengkap · *${prefix}donasi* untuk dukungan`);
      lines.push(`┃ ${CUYARA_ASSISTANT_FOOTER}`);
      lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');

      this.ctx.logger.push('INFO', 'COMMAND', `[${source}] ${trimmed} -> menu ditampilkan`);
      return { ok: true, command: trimmed, output: lines.join('\n') };
    }

    if (name === 'fitur' || name === 'features') {
      const accessMode = config.accessMode ?? 'SELF';
      const pList = (config.commandPrefixes ?? ['.', '#', '!', '/']).join(' ');
      const aiConfigured = this.ctx.aiSettingsManager?.isAnyProviderConfigured() ?? false;
      const activeExternalPlugins =
        this.ctx.openPluginHost
          ?.getSnapshot()
          .plugins.filter((p) => !p.isBuiltIn && p.enabled && p.status === 'ACTIVE') ?? [];

      const byName = new Map(REGISTERED_COMMANDS.map((c) => [c.name, c]));
      const formatCommandLine = (cmdName: string) => {
        const def = byName.get(cmdName);
        if (!def) return null;
        const isOwnerCmd = OWNER_ONLY_COMMANDS.has(def.name);
        if (!isOwner && isOwnerCmd) return null;
        const tag = isOwnerCmd ? ' [Owner Only]' : '';
        const desc = lang === 'id' ? def.descriptionId : def.descriptionEn;
        return `┃ • *${def.usage}*${tag}\n┃   ${desc}`;
      };

      const renderSection = (title: string, cmdNames: string[], extraLines: string[] = []): string[] => {
        const rows = cmdNames
          .map((n) => formatCommandLine(n))
          .filter((x): x is string => Boolean(x));
        if (rows.length === 0 && extraLines.length === 0) return [];
        return [`╭─〔 ${title} 〕`, ...rows, ...extraLines, '╰────────────────────', ''];
      };

      const sections: string[] = [
        '╭━━━〔 🤖 PANDUAN FITUR WA AGENT 〕━━━╮',
        `┃ Mode Akses : *${accessMode}* · Prefix: ${pList}`,
        `┃ Peran Anda : ${isOwner ? 'Owner / Perangkat Ter-pair' : 'Pengguna Umum (Public)'}`,
        '╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯',
        '',
        ...renderSection(
          lang === 'id' ? '🎛️ KONTROL, REMOTE & DASBOR' : '🎛️ CONTROL, REMOTE & DASHBOARD',
          ['menu', 'fitur', 'help', 'ping', 'status', 'remote', 'dasbor', 'set', 'self', 'public', 'lang', 'backup', 'pinreset']
        ),
        ...renderSection(
          lang === 'id' ? '🛡️ STORY, PRIVASI, PRIORITAS & GRUP' : '🛡️ STORY, PRIVACY, PRIORITY & GROUPS',
          [
            'prioritas',
            'tujuan',
            'whitelist',
            'blacklist',
            'listkontak',
            'poststory',
            'alert',
            'monitor',
            'antispam',
            'antilink',
            'welcome',
            'goodbye',
          ],
          isOwner
            ? [
                `┃ ℹ️ Latar belakang aktif: Auto-Read (${config.autoReadStatus ? 'ON' : 'OFF'}), Auto-Like (${config.autoLikeStatus ? 'ON' : 'OFF'}), Story DL (${config.downloadMediaStatus ? 'ON' : 'OFF'}), Anti-Delete (${config.antiDeleteMessage ? 'ON' : 'OFF'}), Anti-Edit (${config.antiEditMessage ? 'ON' : 'OFF'}), Anti-Telpon (${config.antiTelpon ? 'ON' : 'OFF'})`,
              ]
            : []
        ),
        ...renderSection(
          lang === 'id' ? '🎨 STIKER, STICKER AUDIO & DOKUMEN' : '🎨 STICKERS, AUDIO & DOCUMENTS',
          ['s', 'toimg', 'brat', 'bratvideo', 'stickeraudio', 'rvo', 'qr', 'qrmedia', 'pdf'],
          [
            lang === 'id'
              ? '┃ ℹ️ #sa mendukung video WhatsApp, TikTok publik, voice note, --webp (stiker + PTT), dan --audio / --mp3.'
              : '┃ ℹ️ #sa supports WhatsApp video, public TikTok URLs, voice notes, --webp, and --audio / --mp3.',
            lang === 'id'
              ? '┃ ℹ️ Alias RVO: .rvo, .vv, .vo, .viewonce, .readviewonce, .rvv (balas pesan View Once).'
              : '┃ ℹ️ RVO aliases: .rvo, .vv, .vo, .viewonce, .readviewonce, .rvv (reply to a View Once message).',
          ]
        ),
        ...renderSection(
          lang === 'id' ? '🤖 OTOMASI & AI ASSISTANT' : '🤖 AUTOMATION & AI ASSISTANT',
          ['responder', 'kirimchat', 'jadwal', 'ai'],
          [
            aiConfigured
              ? lang === 'id'
                ? '┃ ℹ️ Provider AI aktif dan siap digunakan via #ai.'
                : '┃ ℹ️ AI provider configured and ready via #ai.'
              : lang === 'id'
              ? '┃ ⚠️ #ai belum aktif: API key AI belum dikonfigurasi di Dashboard.'
              : '┃ ⚠️ #ai not active yet: AI provider key is not configured in Dashboard.',
          ]
        ),
        ...renderSection(
          lang === 'id' ? '🧰 PERSONAL TOOLS & PRODUKTIVITAS' : '🧰 PERSONAL TOOLS & PRODUCTIVITY',
          ['ingat', 'todo', 'save', 'vault', 'format', 'catat', 'rekap', 'donasi']
        ),
      ];

      const visibleExternal = activeExternalPlugins.filter((p) => isOwner || p.access === 'PUBLIC');
      if (visibleExternal.length > 0) {
        sections.push(
          lang === 'id' ? '╭─〔 🧩 PLUGIN EKSTERNAL AKTIF 〕' : '╭─〔 🧩 ACTIVE EXTERNAL PLUGINS 〕'
        );
        for (const plugin of visibleExternal) {
          const cmds = plugin.commands.map((c) => `${prefix}${c}`).join(', ') || '(hook otomatis)';
          const ownerTag = plugin.access === 'OWNER' ? ' [Owner Only]' : '';
          sections.push(`┃ • *${plugin.name}* v${plugin.version}${ownerTag}`);
          sections.push(`┃   Perintah: ${cmds} — ${plugin.description}`);
        }
        sections.push('╰────────────────────', '');
      }

      sections.push(CUYARA_ASSISTANT_FOOTER);
      this.ctx.logger.push('INFO', 'COMMAND', `[${source}] ${trimmed} -> panduan #fitur ditampilkan`);
      return { ok: true, command: trimmed, output: sections.join('\n') };
    }

    if (name === 'set') {
      const parts = argsText.split(/\s+/).filter(Boolean);
      const rawKey = (parts[0] ?? '').toLowerCase();
      const rawVal = (parts[1] ?? '').toLowerCase();
      const targetKey = SET_KEY_MAP[rawKey];
      if (!targetKey || (rawVal !== 'on' && rawVal !== 'off')) {
        return {
          ok: false,
          command: trimmed,
          output: [
            `Format: ${prefix}set <fitur> <on|off>`,
            'Fitur: autoread, autolike, downloadstory, sensornomor, antitelpon, autokick, viewonce, antidelete, antiedit, testbutton, pollmenu, interactive',
          ].join('\n'),
        };
      }
      const nextBool = rawVal === 'on';
      const updated = this.ctx.configManager.update({ [targetKey]: nextBool });
      this.ctx.onConfigUpdated?.();
      if (
        targetKey === 'nativeQuickReplyTestEnabled' ||
        targetKey === 'nativeInteractiveEnabled' ||
        targetKey === 'nativePollMenuEnabled'
      ) {
        const diag = this.ctx.configManager.getDiagnostics?.();
        const sourceLabel = diag
          ? `${diag.configSource} (${diag.configFileLabel})`
          : 'ConfigManager (config.json)';
        const msg = [
          `Fitur ${rawKey} (${targetKey}) diubah menjadi ${nextBool ? 'ON' : 'OFF'} dan langsung diterapkan ke runtime aktif tanpa restart.`,
          `• nativeQuickReplyTestEnabled: ${String(updated.nativeQuickReplyTestEnabled === true)}`,
          `• nativeInteractiveEnabled: ${String(updated.nativeInteractiveEnabled === true)}`,
          `• Sumber konfigurasi: ${sourceLabel}`,
        ].join('\n');
        this.ctx.logger.push(
          'INFO',
          'COMMAND',
          `[${source}] nativeQuickReplyTestEnabled=${String(updated.nativeQuickReplyTestEnabled === true)} nativeInteractiveEnabled=${String(updated.nativeInteractiveEnabled === true)}`
        );
        return { ok: true, command: trimmed, output: msg };
      }
      const msg = `Fitur ${rawKey} (${targetKey}) diubah menjadi ${nextBool ? 'ON' : 'OFF'}.`;
      this.ctx.logger.push('INFO', 'COMMAND', `[${source}] ${msg}`);
      return { ok: true, command: trimmed, output: msg };
    }

    if (name === 'dasbor' || name === 'dashboard' || name === 'web') {
      const lanCtrl = this.ctx.getLanDashboardController?.() ?? null;
      if (!lanCtrl) {
        return {
          ok: false,
          command: trimmed,
          output: 'Layanan Local Web Dashboard (#DASBOR) belum aktif pada instance runtime ini.',
        };
      }
      const subArg = argsText.trim().toLowerCase();

      if (subArg === 'off' || subArg === 'stop' || subArg === 'tutup') {
        const revoked = lanCtrl.revokeAllTokens();
        await lanCtrl.stop();
        this.ctx.logger.push('INFO', 'SECURITY', `[${source}] #DASBOR dimatikan (${revoked} token dicabut).`);
        return {
          ok: true,
          command: trimmed,
          output: [
            '🔒 *LOCAL WEB DASHBOARD DIMATIKAN*',
            `• Listener LAN telah dihentikan.`,
            `• Token aktif yang dicabut: ${revoked}`,
            `Kirim *${prefix}dasbor* kapan saja untuk mengaktifkan kembali.`,
          ].join('\n'),
        };
      }

      if (subArg === 'revoke' || subArg === 'cabut') {
        const revoked = lanCtrl.revokeAllTokens();
        this.ctx.logger.push('INFO', 'SECURITY', `[${source}] Semua token #DASBOR dicabut (${revoked}).`);
        return {
          ok: true,
          command: trimmed,
          output: `🔐 ${revoked} token akses Local Web Dashboard telah dicabut. Perangkat LAN lain harus meminta URL baru lewat *${prefix}dasbor*.`,
        };
      }

      if (subArg === 'status') {
        const st = lanCtrl.getStatus();
        const ipList = st.lanIps.length > 0 ? st.lanIps.join(', ') : 'Tidak terdeteksi (pastikan Wi-Fi/Hotspot aktif)';
        return {
          ok: true,
          command: trimmed,
          output: [
            '📡 *STATUS LOCAL WEB DASHBOARD (#DASBOR)*',
            `• Status : ${st.running ? 'AKTIF (LAN/Wi-Fi Lokal)' : 'NONAKTIF'}`,
            `• Port LAN : ${st.running ? st.port : '-'}`,
            `• IP LAN Terdeteksi : ${ipList}`,
            `• URL Host : ${st.primaryUrl ?? st.localUrl}`,
            `• Token Aktif : ${st.activeTokenCount}`,
            `• Internet Publik : DIBLOKIR (hanya jaringan lokal RFC1918)`,
            `• Kunci PIN Owner : ${st.ownerLockConfigured ? 'AKTIF' : 'Belum diatur (tindakan sensitif LAN diblokir)'}`,
          ].join('\n'),
        };
      }

      const customMinutes = /^\d+$/.test(subArg) ? Number(subArg) : 120;
      const issued = await lanCtrl.issueAccess({
        label: `WhatsApp ${prefix}dasbor`,
        ttlMinutes: customMinutes,
        botId: this.ctx.botId || 'default',
        autoStart: true,
      });
      const ttlActualMin = Math.max(1, Math.round((issued.expiresAtMs - Date.now()) / 60_000));
      const expiresText = formatIndonesianTimeOnly(issued.expiresAtMs, { includeSeconds: false });
      const altUrls = issued.lanIps
        .slice(1, 3)
        .map((ip) => `• Alternatif IP : http://${ip}:${issued.port}/?dt=${issued.token}`);

      this.ctx.logger.push(
        'INFO',
        'SECURITY',
        `[${source}] #DASBOR diterbitkan (port=${issued.port}, ttl=${ttlActualMin}m, tokenId=${issued.record.id}).`
      );

      return {
        ok: true,
        command: trimmed,
        output: [
          '🌐 *WA AGENT — LOCAL WEB DASHBOARD*',
          '',
          `🔗 *URL LAN (Wi-Fi yang sama):*`,
          issued.url,
          ...(altUrls.length > 0 ? ['', ...altUrls] : []),
          '',
          `📱 *URL HP Host:* ${issued.localUrl}`,
          `⏱️ *Masa Berlaku:* ${ttlActualMin} menit (hingga ~${expiresText})`,
          `🔑 *ID Token:* ${issued.record.id}`,
          '',
          '🛡️ *Keamanan:*',
          '• Hanya dapat diakses dari jaringan Wi-Fi/LAN lokal (tidak diekspos ke internet publik).',
          '• Tindakan sensitif tetap wajib verifikasi PIN Owner.',
          `• Jangan bagikan tautan ini ke orang lain.`,
          `• Cabut akses: *${prefix}dasbor revoke* | Matikan: *${prefix}dasbor off*`,
        ].join('\n'),
      };
    }

    if (name === 'remote') {
      const remoteMgr = this.ctx.getRemoteControlManager?.() ?? null;
      if (!remoteMgr) {
        return {
          ok: false,
          command: trimmed,
          output: formatBrandedWhatsAppNotice({
            tone: 'WARNING',
            title: 'REMOTE CONTROL',
            subtitle: 'Manajer Remote Control Internet belum terpasang pada runtime ini.',
          }),
        };
      }
      const tokens = argsText.split(/\s+/).filter(Boolean);
      const subArg = (tokens[0] ?? 'link').toLowerCase();
      const restArg = tokens.slice(1).join(' ').trim();
      const snap = remoteMgr.getStatusSnapshot({
        redactRelayUrl: true,
        maskPairingCodes: false,
      });

      if (subArg === 'status' || subArg === 'info') {
        const tone = snap.tunnel.connected
          ? 'SUCCESS'
          : snap.config.enabled
            ? 'WARNING'
            : 'INFORMATION';
        const proxyUrl = snap.tunnel.remoteDashboardUrl || 'Belum tersedia (Remote Control belum diaktifkan)';
        return {
          ok: true,
          command: trimmed,
          output: formatBrandedWhatsAppNotice({
            tone,
            title: 'REMOTE CONTROL INTERNET',
            subtitle: snap.config.enabled
              ? 'Status tunnel & koneksi proxy kanonis Vercel'
              : 'Remote Control Internet saat ini nonaktif',
            fields: [
              { label: 'Host ID', value: `\`${snap.config.hostId}\`` },
              { label: 'Mode', value: snap.config.mode },
              { label: 'Tunnel', value: `${snap.tunnel.state}${snap.tunnel.connected ? ' (Online)' : ''}` },
              { label: 'URL Browser', value: proxyUrl },
              { label: 'Perangkat Aktif', value: `${snap.onlineDeviceCount} online / ${snap.activeDeviceCount} terdaftar` },
              { label: 'Pairing Pending', value: String(snap.pairings.filter((p) => p.status === 'PENDING').length) },
            ],
            bodyLines: [
              `Buat link pairing baru: *${prefix}remote link [15m|1h|6h|24h|72h]*`,
              `Cabut pairing pending: *${prefix}remote revoke*`,
            ],
          }),
        };
      }

      if (subArg === 'revoke' || subArg === 'cabut' || subArg === 'batal') {
        const res = remoteMgr.revokePendingPairings(restArg || undefined);
        this.ctx.logger.push(
          'WARN',
          'SECURITY',
          `[${source}] #remote revoke -> ${res.revokedCount} pairing pending dicabut.`
        );
        return {
          ok: true,
          command: trimmed,
          output: formatBrandedWhatsAppNotice({
            tone: res.revokedCount > 0 ? 'WARNING' : 'INFORMATION',
            title: 'REVOKE PAIRING REMOTE',
            subtitle:
              res.revokedCount > 0
                ? `${res.revokedCount} kode/link pairing pending berhasil dicabut.`
                : 'Tidak ada kode/link pairing pending yang cocok untuk dicabut.',
            bodyLines: [
              'Sesi perangkat remote yang sudah terhubung tetap aktif dan tidak terputus.',
              `Buat link pairing baru kapan saja dengan *${prefix}remote link*.`,
            ],
          }),
        };
      }

      if (!snap.config.enabled || snap.config.mode === 'DISABLED') {
        return {
          ok: false,
          command: trimmed,
          output: formatBrandedWhatsAppNotice({
            tone: 'WARNING',
            title: 'REMOTE CONTROL NONAKTIF',
            subtitle: 'Remote Control Internet belum diaktifkan di perangkat host.',
            bodyLines: [
              'Buka tab *Keamanan & LAN/Remote* di aplikasi WA AGENT HP Host,',
              'aktifkan *RELAY_TUNNEL* dan simpan konfigurasi terlebih dahulu.',
            ],
          }),
        };
      }

      const ttlToken = subArg === 'link' || subArg === 'baru' || subArg === 'new' ? restArg : subArg;
      const parseRemoteTtlMinutes = (raw: string): number => {
        const clean = raw.trim().toLowerCase();
        if (!clean) return 1440;
        if (/^(\d+)(m|min|menit)$/.test(clean)) {
          return Number(clean.replace(/[^\d]/g, ''));
        }
        if (/^(\d+)(h|hr|jam|j)$/.test(clean)) {
          return Number(clean.replace(/[^\d]/g, '')) * 60;
        }
        if (/^\d+$/.test(clean)) {
          return Number(clean);
        }
        return 1440;
      };

      const requestedTtlMin = parseRemoteTtlMinutes(ttlToken);
      const challenge = await remoteMgr.createPairingChallenge({
        deviceLabel: 'WhatsApp #remote Invite',
        scope: 'OPERATOR',
        botId: this.ctx.botId || 'default',
        ttlMinutes: requestedTtlMin,
      });

      const expiresText = formatIndonesianDateTimeWithZone(challenge.expiresAtMs);
      const effectiveTtlMin = Math.max(5, Math.round((challenge.expiresAtMs - challenge.createdAtMs) / 60_000));
      const ttlDisplay =
        effectiveTtlMin >= 60 && effectiveTtlMin % 60 === 0
          ? `${effectiveTtlMin / 60} jam (${effectiveTtlMin} menit)`
          : `${effectiveTtlMin} menit`;

      const safeUrl = challenge.claimUrl || snap.tunnel.remoteDashboardUrl || '';
      this.ctx.logger.push(
        'INFO',
        'SECURITY',
        `[${source}] #remote link diterbitkan (hostId=${snap.config.hostId}, ttl=${effectiveTtlMin}m, pairingId=${challenge.pairingId}).`
      );

      return {
        ok: true,
        command: trimmed,
        output: formatBrandedWhatsAppNotice({
          tone: 'SUCCESS',
          title: 'LINK REMOTE CONTROL INTERNET',
          subtitle: 'Semua akses browser diarahkan aman melalui Reverse Proxy Vercel.',
          fields: [
            { label: 'Host ID', value: `\`${snap.config.hostId}\`` },
            { label: 'Status Tunnel', value: snap.tunnel.connected ? 'Terhubung (Online)' : snap.tunnel.state },
            { label: 'Kode Pairing', value: `*${challenge.pairingCode}* (sekali pakai)` },
            { label: 'Masa Berlaku', value: `${ttlDisplay} (s/d ${expiresText})` },
          ],
          bodyLines: [
            safeUrl ? `🔗 *Link Remote:*\n┃ ${safeUrl}` : '🔗 *Link Remote:* Belum tersedia (periksa Public Proxy Origin)',
            '',
            '⚠️ Jangan bagikan kode/link ini kepada orang lain.',
            `• Cabut link pending: *${prefix}remote revoke* | Cek status: *${prefix}remote status*`,
          ],
        }),
      };
    }

    if (name === 'donasi' || name === 'donate') {
      return {
        ok: true,
        command: trimmed,
        output: formatBrandedWhatsAppNotice({
          tone: 'INFORMATION',
          title: 'INFORMASI PENGEMBANG WA AGENT',
          subtitle: 'WA AGENT dibangun dari fondasi open-source oleh SURYA ALFARIZKY (@ITSME.CUYA).',
          fields: [
            { label: 'Aplikasi', value: 'WA AGENT v1.0.0' },
            { label: 'Pengembang Dasar', value: 'SURYA ALFARIZKY (@ITSME.CUYA)' },
          ],
          bodyLines: [
            'Terima kasih telah menggunakan WA AGENT.',
            'Fitur pembayaran dan QRIS tidak diaktifkan pada rilis ini.',
          ],
        }),
      };
    }

    if (name === 'pinreset') {
      const sec = this.ctx.getOwnerSecurityManager?.() ?? null;
      if (!sec || !sec.isConfigured()) {
        return {
          ok: false,
          command: trimmed,
          output: 'PIN Owner lokal belum diatur pada perangkat host.',
        };
      }
      const otp = sec.issueWhatsAppRecoveryOtp();
      this.ctx.logger.push('WARN', 'SECURITY', `[${source}] Kode pemulihan PIN Owner sekali pakai diterbitkan.`);
      return {
        ok: true,
        command: trimmed,
        output: [
          '🔑 *KODE PEMULIHAN PIN OWNER (SEKALI PAKAI)*',
          '',
          `Kode: *${otp.code}*`,
          '• Berlaku selama *5 menit*.',
          '• *HANYA* dapat digunakan langsung di HP host (127.0.0.1), bukan dari perangkat LAN lain.',
          '• Buka layar kunci WA AGENT → tab *Lupa PIN / Pemulihan* → masukkan kode di atas untuk membuat PIN baru.',
        ].join('\n'),
      };
    }

    if (name === 'prioritas' || name === 'priority') {
      const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
      const subLower = sub.toLowerCase();
      const numberArg = normalizePhoneDigits(rest.join(''));
      const current = [...config.priorityNumbers];

      if (subLower === 'list') {
        if (current.length === 0) {
          return {
            ok: true,
            command: trimmed,
            output: `Daftar prioritas kosong. Tambahkan lewat: ${prefix}prioritas add 6281234567890`,
          };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `Daftar Nomor Prioritas (${current.length}):`,
            ...current.map((n, idx) => `${idx + 1}. ${maskPhoneNumber(n, config.sensorNomor)}`),
          ].join('\n'),
        };
      }

      if (subLower === 'clear') {
        this.ctx.configManager.update({ priorityNumbers: [] });
        this.ctx.priorityDirectory?.syncFromConfig();
        this.ctx.onConfigUpdated?.();
        return { ok: true, command: trimmed, output: 'Daftar nomor prioritas dikosongkan.' };
      }

      if (subLower === 'add') {
        if (numberArg.length < 7) {
          return {
            ok: false,
            command: trimmed,
            output: `Masukkan nomor valid, contoh: ${prefix}prioritas add 6281234567890`,
          };
        }
        if (current.includes(numberArg)) {
          return { ok: true, command: trimmed, output: 'Nomor tersebut sudah ada di daftar prioritas.' };
        }
        this.ctx.configManager.update({ priorityNumbers: [...current, numberArg] });
        this.ctx.priorityDirectory?.syncFromConfig();
        this.ctx.onConfigUpdated?.();
        this.ctx.logger.push('INFO', 'PRIORITY', `[${source}] Nomor prioritas ditambahkan.`);
        return {
          ok: true,
          command: trimmed,
          output: `Nomor ${maskPhoneNumber(numberArg, config.sensorNomor)} ditambahkan ke Prioritas (chat personal, story, anti-delete/edit otomatis diteruskan).`,
        };
      }

      if (subLower === 'del' || subLower === 'hapus' || subLower === 'remove') {
        if (numberArg.length < 6) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}prioritas del 628xxx` };
        }
        const next = current.filter((n) => n !== numberArg);
        this.ctx.configManager.update({ priorityNumbers: next });
        this.ctx.priorityDirectory?.syncFromConfig();
        this.ctx.onConfigUpdated?.();
        return {
          ok: true,
          command: trimmed,
          output: `Nomor ${maskPhoneNumber(numberArg, config.sensorNomor)} dihapus dari Prioritas.`,
        };
      }

      return {
        ok: false,
        command: trimmed,
        output: `Format: ${prefix}prioritas <add|del|list|clear> [nomor]`,
      };
    }

    if (name === 'whitelist' || name === 'blacklist') {
      const targetKey = name === 'whitelist' ? 'whiteList' : 'blackList';
      const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
      const subLower = sub.toLowerCase();
      const numDigits = normalizePhoneDigits(rest.join(''));
      const current = [...config[targetKey]];

      if (subLower === 'list') {
        return {
          ok: true,
          command: trimmed,
          output:
            current.length === 0
              ? `${name} kosong.`
              : [
                  `${name} (${current.length}):`,
                  ...current.map((n, i) => `${i + 1}. ${maskPhoneNumber(n, config.sensorNomor)}`),
                ].join('\n'),
        };
      }
      if (subLower === 'add' && numDigits.length >= 6) {
        if (!current.includes(numDigits)) {
          this.ctx.configManager.update({ [targetKey]: [...current, numDigits] });
          this.ctx.onConfigUpdated?.();
        }
        return {
          ok: true,
          command: trimmed,
          output: `Nomor ${maskPhoneNumber(numDigits, config.sensorNomor)} ditambahkan ke ${name}.`,
        };
      }
      if ((subLower === 'del' || subLower === 'hapus') && numDigits.length >= 6) {
        this.ctx.configManager.update({ [targetKey]: current.filter((n) => n !== numDigits) });
        this.ctx.onConfigUpdated?.();
        return {
          ok: true,
          command: trimmed,
          output: `Nomor ${maskPhoneNumber(numDigits, config.sensorNomor)} dihapus dari ${name}.`,
        };
      }
      return {
        ok: false,
        command: trimmed,
        output: `Format: ${prefix}${name} <add|del|list> [nomor]`,
      };
    }

    if (name === 'tujuan' || name === 'target') {
      const arg = argsText.trim();
      const lowerArg = arg.toLowerCase();

      if (!arg || lowerArg === 'status') {
        return {
          ok: true,
          command: trimmed,
          output: [
            `Tujuan penerusan aktif: ${this.describeForwardTarget(config)}`,
            `Ubah tujuan: ${prefix}tujuan self | ${prefix}tujuan 628xxx | ${prefix}tujuan 120363xxx@g.us | ${prefix}tujuan listgrup`,
          ].join('\n'),
        };
      }

      if (lowerArg === 'listgrup' || lowerArg === 'groups') {
        if (!this.ctx.listJoinedGroups) {
          return { ok: false, command: trimmed, output: 'Daftar grup hanya tersedia saat runtime aktif.' };
        }
        try {
          const groups = await this.ctx.listJoinedGroups();
          if (groups.length === 0) {
            return { ok: true, command: trimmed, output: 'Bot belum tergabung ke grup mana pun atau belum terhubung.' };
          }
          return {
            ok: true,
            command: trimmed,
            output: [
              `Daftar Grup (${groups.length}):`,
              ...groups.slice(0, 25).map((g, i) => {
                const idLabel = g.groupId || canonicalizeGroupId(g.jid) || g.jid;
                const name = formatGroupDisplayLabel({ subject: g.subject, groupId: idLabel, fallbackJid: g.jid });
                return `${i + 1}. ${name} (${g.size} anggota)\n   ID: ${idLabel} · JID: ${g.jid}`;
              }),
              `\nGunakan: ${prefix}tujuan <ID_GRUP>`,
            ].join('\n'),
          };
        } catch (err) {
          return {
            ok: false,
            command: trimmed,
            output: `Gagal mengambil daftar grup: ${err instanceof Error ? err.message : 'Error'}`,
          };
        }
      }

      if (lowerArg === 'self' || lowerArg === 'pribadi' || lowerArg === 'owner') {
        if (this.ctx.forwardingRouter) {
          this.ctx.forwardingRouter.setDefaultTarget('OWNER', '');
        } else {
          this.ctx.configManager.update({
            forwardTargetMode: 'OWNER',
            forwardTargetJid: '',
          });
        }
        this.ctx.onConfigUpdated?.();
        return {
          ok: true,
          command: trimmed,
          output: 'Tujuan penerusan semua fitur/plugin dikembalikan ke Chat Pribadi Pemilik (OWNER).',
        };
      }

      const explicitResolved = resolveExplicitForwardTargetArg(null, arg);
      const sanitized = explicitResolved?.jid || resolveBaileysTargetJid(arg) || sanitizeForwardTargetJid(arg);
      if (!sanitized || /@(newsletter|broadcast)$/i.test(arg)) {
        return {
          ok: false,
          command: trimmed,
          output: `Target tidak valid. Masukkan nomor WA (contoh: 6281234567890) atau ID/JID grup (${prefix}tujuan listgrup).`,
        };
      }
      const nextMode = isGroupTransportJid(sanitized) ? 'GROUP' : 'NUMBER';
      try {
        if (this.ctx.forwardingRouter) {
          this.ctx.forwardingRouter.setDefaultTarget(nextMode, arg);
        } else {
          this.ctx.configManager.update({
            forwardTargetMode: nextMode,
            forwardTargetJid: sanitized,
          });
        }
      } catch (err) {
        return {
          ok: false,
          command: trimmed,
          output: err instanceof Error ? err.message : `Target tidak valid (${prefix}tujuan listgrup).`,
        };
      }
      this.ctx.onConfigUpdated?.();
      this.ctx.logger.push('INFO', 'COMMAND', `[${source}] Tujuan penerusan diubah ke mode=${nextMode}.`);
      return {
        ok: true,
        command: trimmed,
        output: `Tujuan penerusan semua fitur/plugin berhasil diubah ke ${nextMode}: ${nextMode === 'GROUP' ? canonicalizeGroupId(sanitized) || sanitized : maskPhoneNumber(sanitized, config.sensorNomor)}`,
      };
    }

    if (name === 'responder' && this.ctx.pluginManager) {
      const [sub = 'list', ...rest] = argsText.split(/\s+/);
      const subLower = sub.toLowerCase();
      if (subLower === 'list') {
        const list = this.ctx.pluginManager.getSnapshot().autoResponders;
        if (list.length === 0) {
          return {
            ok: true,
            command: trimmed,
            output: `Auto-Responder kosong. Contoh: ${prefix}responder add halo | Halo {pengirim}, ada yang bisa dibantu?`,
          };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `Auto-Responder (${list.length}):`,
            ...list.map(
              (r) => `• [${r.id}] ${r.name} (${r.matchMode}: "${r.pattern}") -> ${r.enabled ? 'ON' : 'OFF'} (${r.hitCount}x)`
            ),
          ].join('\n'),
        };
      }
      if (subLower === 'add') {
        const body = rest.join(' ').trim();
        const [patternPart, replyPart] = body.split('|').map((s) => s.trim());
        if (!patternPart || !replyPart) {
          return {
            ok: false,
            command: trimmed,
            output: `Format: ${prefix}responder add <kata_kunci> | <teks_balasan>`,
          };
        }
        this.ctx.pluginManager.upsertAutoResponder({
          name: `WA:${patternPart.slice(0, 24)}`,
          matchMode: 'CONTAINS',
          pattern: patternPart,
          caseSensitive: false,
          replyText: replyPart,
          cooldownSeconds: 15,
          ignoreGroups: false,
          enabled: true,
        });
        return {
          ok: true,
          command: trimmed,
          output: `Aturan Auto-Responder ditambahkan: "${patternPart}" -> "${replyPart}"`,
        };
      }
      if (subLower === 'del' || subLower === 'hapus') {
        const id = rest[0]?.trim() ?? '';
        if (!id) return { ok: false, command: trimmed, output: `Format: ${prefix}responder del <id>` };
        this.ctx.pluginManager.deleteAutoResponder(id);
        return { ok: true, command: trimmed, output: `Auto-Responder ${id} dihapus.` };
      }
    }

    if (name === 'lang' || name === 'bahasa') {
      const arg = argsText.toLowerCase();
      if (arg === 'id' || arg === 'en') {
        this.ctx.configManager.update({ language: arg });
        this.ctx.onConfigUpdated?.();
        const msg =
          arg === 'id'
            ? 'Bahasa bot diubah ke Indonesia (id).'
            : 'Bot language switched to English (en).';
        this.ctx.logger.push('INFO', 'COMMAND', `[${source}] ${trimmed} -> ${msg}`);
        return { ok: true, command: trimmed, output: msg };
      }
      return { ok: false, command: trimmed, output: `Usage: ${prefix}lang id | ${prefix}lang en` };
    }

    if (name === 'listkontak' || name === 'contacts') {
      const all = this.ctx.contactManager.getAll();
      const matched = this.ctx.contactManager.search(argsText);
      const output =
        matched.length === 0
          ? lang === 'id'
            ? 'Tidak ada kontak yang cocok atau belum ada kontak tersinkron.'
            : 'No matching contacts or no contacts synced yet.'
          : [
              lang === 'id'
                ? `Total kontak tersinkron: ${all.length} (menampilkan: ${Math.min(matched.length, 30)})`
                : `Total synced contacts: ${all.length} (showing: ${Math.min(matched.length, 30)})`,
              ...matched
                .slice(0, 30)
                .map(
                  (c, idx) =>
                    `${idx + 1}. ${c.name} (${maskPhoneNumber(c.phoneNumber, config.sensorNomor)})`
                ),
            ].join('\n');
      this.ctx.logger.push(
        'INFO',
        'COMMAND',
        `[${source}] ${trimmed} -> ${matched.length} kontak cocok`
      );
      return { ok: true, command: trimmed, output };
    }

    if (name === 'poststory') {
      const [textPart, targetsPart] = argsText.split('|').map((s) => s.trim());
      if (!textPart) {
        return {
          ok: false,
          command: trimmed,
          output: `Usage: ${prefix}poststory <text> | [628xxx,628yyy]`,
        };
      }
      const targets = targetsPart
        ? targetsPart
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
      try {
        const res = await this.ctx.postStory({
          type: 'TEXT',
          text: textPart,
          targetNumbers: targets,
        });
        return { ok: true, command: trimmed, output: res.message };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to post story.';
        return { ok: false, command: trimmed, output: message };
      }
    }

    const schedulerSubTokens = argsText.split(/\s+/).filter(Boolean);
    const schedulerFirstSubLower = (schedulerSubTokens[0] ?? 'list').toLowerCase();
    const isScheduleAsKirimchat =
      name === 'kirimchat' ||
      (name === 'schedule' &&
        schedulerSubTokens.length >= 3 &&
        ![
          'list',
          'status',
          'history',
          'pause',
          'resume',
          'cancel',
          'hapus',
          'batal',
          'daily',
          'harian',
          'weekly',
          'mingguan',
        ].includes(schedulerFirstSubLower) &&
        (schedulerSubTokens[1].toLowerCase() === 'status' ||
          /@(?:g\.us|s\.whatsapp\.net|lid)$/i.test(schedulerSubTokens[1]) ||
          normalizePhoneDigits(schedulerSubTokens[1]).length >= 7));

    if (isScheduleAsKirimchat && this.ctx.pluginManager) {
      const tokens = argsText.split(/\s+/).filter(Boolean);
      if (tokens.length < 3) {
        return {
          ok: false,
          command: trimmed,
          output: `Format: ${prefix}kirimchat <HH:mm|YYYY-MM-DD_HH:mm|+10m> <nomor|grup|status> <isi pesan>`,
        };
      }
      const [timeToken, targetToken, ...msgParts] = tokens;
      const defaultTz = 'Asia/Jakarta';
      const scheduledAtMs = parseScheduleTimestampInput(timeToken, defaultTz);
      if (!scheduledAtMs) {
        return {
          ok: false,
          command: trimmed,
          output: `Format waktu "${timeToken}" tidak valid. Gunakan HH:mm (misal 08:30), YYYY-MM-DD_HH:mm, atau +10m.`,
        };
      }
      const targetJid =
        targetToken.toLowerCase() === 'status'
          ? 'status@broadcast'
          : resolveBaileysTargetJid(targetToken) || sanitizeForwardTargetJid(targetToken);
      if (!targetJid) {
        return {
          ok: false,
          command: trimmed,
          output: 'Target tidak valid. Gunakan nomor WA (628xxx), JID grup (@g.us), atau "status".',
        };
      }
      const messagePayload = msgParts.join(' ').trim();
      const snap = this.ctx.pluginManager.upsertScheduledTask({
        title: `Chat ${timeToken}`,
        targetJid,
        messagePayload,
        intervalMinutes: 60,
        quietHoursEnabled: false,
        quietStart: '23:00',
        quietEnd: '06:00',
        enabled: true,
        scheduleKind: 'ONE_TIME',
        scheduledAtMs,
        recurrence: 'NONE',
        timezone: defaultTz,
      });
      const created = snap.scheduledTasks[0];
      const whenLabel = formatIndonesianDateTimeWithZone(scheduledAtMs, { timeZone: defaultTz });
      return {
        ok: true,
        command: trimmed,
        output: `Jadwal [${created?.id ?? 'ok'}] dibuat untuk ${whenLabel} -> ${targetJid === 'status@broadcast' ? 'status@broadcast' : maskPhoneNumber(targetJid, config.sensorNomor)}.`,
      };
    }

    if ((name === 'jadwal' || name === 'schedule') && this.ctx.pluginManager) {
      const tokens = argsText.split(/\s+/).filter(Boolean);
      const sub = tokens[0] ?? 'list';
      const subLower = sub.toLowerCase();
      const snap = this.ctx.pluginManager.getSnapshot();
      const tasks = snap.scheduledTasks;
      const defaultTz = 'Asia/Jakarta';

      if (subLower === 'list' || subLower === 'status') {
        if (tasks.length === 0) {
          return {
            ok: true,
            command: trimmed,
            output: `Belum ada jadwal pesan tersimpan.\nContoh: *${prefix}jadwal 20:00 Pesan pengingat*`,
          };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `Daftar Jadwal (${tasks.length}):`,
            ...tasks.map((t) => {
              const tz = t.timezone || defaultTz;
              const when = t.scheduledAtMs
                ? formatIndonesianDateTimeWithZone(t.scheduledAtMs, { timeZone: tz })
                : `/${t.intervalMinutes}m`;
              const modeTag =
                t.recurrence && t.recurrence !== 'NONE' ? t.recurrence : t.scheduleKind || 'ONE_TIME';
              return `• [${t.id}] ${t.title} · ${modeTag} · ${t.status ?? (t.enabled ? 'ACTIVE' : 'PAUSED')} · ${when} -> ${t.targetJid}`;
            }),
          ].join('\n'),
        };
      }

      if (subLower === 'history' || subLower === 'riwayat') {
        const hist = snap.scheduleHistory ?? [];
        if (hist.length === 0) {
          return { ok: true, command: trimmed, output: 'Belum ada riwayat pengiriman jadwal.' };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `Riwayat Pengiriman Jadwal (${Math.min(10, hist.length)} terbaru):`,
            ...hist.slice(0, 10).map((h) => {
              const when = formatIndonesianDateTimeWithZone(h.executedAtMs, { timeZone: defaultTz });
              return `• [${h.status}] ${h.taskTitle} -> ${h.targetJid} (${when})`;
            }),
          ].join('\n'),
        };
      }

      if (subLower === 'cancel' || subLower === 'del' || subLower === 'hapus') {
        const idArg = tokens[1] ?? '';
        if (!idArg) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}jadwal ${subLower} <id>` };
        }
        this.ctx.pluginManager.deleteScheduledTask(idArg);
        return { ok: true, command: trimmed, output: `Jadwal ${idArg} dibatalkan dan dihapus.` };
      }
      if (subLower === 'pause') {
        const idArg = tokens[1] ?? '';
        if (!idArg) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}jadwal pause <id>` };
        }
        this.ctx.pluginManager.setScheduledTaskPaused(idArg, true);
        return { ok: true, command: trimmed, output: `Jadwal ${idArg} dijeda (PAUSED).` };
      }
      if (subLower === 'resume') {
        const idArg = tokens[1] ?? '';
        if (!idArg) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}jadwal resume <id>` };
        }
        this.ctx.pluginManager.setScheduledTaskPaused(idArg, false);
        return { ok: true, command: trimmed, output: `Jadwal ${idArg} dilanjutkan kembali.` };
      }

      // Create schedule directly via #jadwal:
      // 1) #jadwal daily|harian <HH:mm> [target] <pesan>
      // 2) #jadwal weekly|mingguan <HH:mm> [target] <pesan>
      // 3) #jadwal <HH:mm|YYYY-MM-DD_HH:mm|+10m> [target] <pesan>
      let recurrence: 'NONE' | 'DAILY' | 'WEEKLY' = 'NONE';
      let scheduleKind: 'ONE_TIME' | 'RECURRING' = 'ONE_TIME';
      let restTokens = tokens;

      if (subLower === 'daily' || subLower === 'harian') {
        recurrence = 'DAILY';
        scheduleKind = 'RECURRING';
        restTokens = tokens.slice(1);
      } else if (subLower === 'weekly' || subLower === 'mingguan') {
        recurrence = 'WEEKLY';
        scheduleKind = 'RECURRING';
        restTokens = tokens.slice(1);
      }

      const timeToken = restTokens[0] ?? '';
      const scheduledAtMs = parseScheduleTimestampInput(timeToken, defaultTz);
      if (scheduledAtMs && restTokens.length >= 2) {
        const candidateTarget = restTokens[1] ?? '';
        const explicitTarget =
          candidateTarget.toLowerCase() === 'status'
            ? 'status@broadcast'
            : /^\d{8,16}$|@(?:s\.whatsapp\.net|g\.us|lid)$/i.test(candidateTarget) ||
                candidateTarget.toLowerCase().startsWith('group:')
              ? resolveBaileysTargetJid(candidateTarget) || sanitizeForwardTargetJid(candidateTarget)
              : '';
        const msgStartIdx = explicitTarget ? 2 : 1;
        const messagePayload = restTokens.slice(msgStartIdx).join(' ').trim();
        const fallbackTarget =
          (msgContext?.remoteJid && msgContext.remoteJid !== 'status@broadcast'
            ? msgContext.remoteJid
            : '') ||
          (config.forwardTargetMode !== 'OWNER' && config.forwardTargetJid
            ? resolveBaileysTargetJid(config.forwardTargetJid)
            : '');
        const resolvedTarget = explicitTarget || fallbackTarget;

        if (!resolvedTarget) {
          return {
            ok: false,
            command: trimmed,
            output: `Sertakan target nomor/grup atau kirim perintah langsung dari chat tujuan.\nContoh: ${prefix}jadwal ${timeToken} 628xxx Pesan Anda`,
          };
        }
        if (!messagePayload) {
          return {
            ok: false,
            command: trimmed,
            output: `Isi pesan jadwal wajib diisi.\nContoh: ${prefix}jadwal ${timeToken} Halo, ini pesan terjadwal`,
          };
        }

        const dow = recurrence === 'WEEKLY' ? [getZonedParts(scheduledAtMs, defaultTz).weekday] : undefined;
        const createdSnap = this.ctx.pluginManager.upsertScheduledTask({
          title: `${recurrence === 'NONE' ? 'Jadwal' : recurrence} ${timeToken}`,
          targetJid: resolvedTarget,
          messagePayload,
          intervalMinutes: 60,
          quietHoursEnabled: false,
          quietStart: '23:00',
          quietEnd: '06:00',
          enabled: true,
          scheduleKind,
          scheduledAtMs,
          recurrence,
          daysOfWeek: dow,
          timezone: defaultTz,
        });
        const created = createdSnap.scheduledTasks[0];
        const whenLabel = formatIndonesianDateTimeWithZone(scheduledAtMs, { timeZone: defaultTz });
        const targetLabel =
          resolvedTarget === 'status@broadcast'
            ? 'status@broadcast'
            : maskPhoneNumber(resolvedTarget, config.sensorNomor);
        return {
          ok: true,
          command: trimmed,
          output: `Jadwal [${created?.id ?? 'ok'}] (${scheduleKind === 'ONE_TIME' ? 'Sekali' : recurrence}) dibuat untuk ${whenLabel} -> ${targetLabel}.`,
        };
      }

      return {
        ok: false,
        command: trimmed,
        output: `Format: ${prefix}jadwal <HH:mm|daily HH:mm|weekly HH:mm|list|history|pause|resume|cancel> [target/id] [pesan]`,
      };
    }

    if (name === 'alert' && this.ctx.keywordAlerts) {
      const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
      const subLower = sub.toLowerCase();
      const body = rest.join(' ').trim();
      if (subLower === 'list') {
        const list = this.ctx.keywordAlerts.list();
        return {
          ok: true,
          command: trimmed,
          output:
            list.length === 0
              ? `Keyword Alert kosong. Tambah dengan: ${prefix}alert add urgent`
              : [
                  `Keyword Alert (${list.length}):`,
                  ...list.map((r, i) => `${i + 1}. [${r.id}] "${r.keyword}" (${r.targetScope}) · ${r.hitCount}x`),
                ].join('\n'),
        };
      }
      if (subLower === 'add' && body) {
        this.ctx.keywordAlerts.upsert({ keyword: body });
        return { ok: true, command: trimmed, output: `Keyword Alert ditambahkan: "${body}".` };
      }
      if ((subLower === 'del' || subLower === 'hapus') && body) {
        this.ctx.keywordAlerts.deleteByKeyword(body);
        return { ok: true, command: trimmed, output: `Keyword Alert "${body}" dihapus.` };
      }
      return { ok: false, command: trimmed, output: `Format: ${prefix}alert <add|del|list> [kata]` };
    }

    if (name === 'monitor' && this.ctx.contactMonitor) {
      const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
      const subLower = sub.toLowerCase();
      const num = normalizePhoneDigits(rest.join(''));
      if (subLower === 'list') {
        const list = this.ctx.contactMonitor.list();
        return {
          ok: true,
          command: trimmed,
          output:
            list.length === 0
              ? `Daftar Contact Monitor kosong. Tambah: ${prefix}monitor add 628xxx`
              : [
                  `Contact Monitor (${list.length}):`,
                  ...list.map(
                    (c, i) =>
                      `${i + 1}. ${maskPhoneNumber(c.phoneNumber, config.sensorNomor)} (${c.lastStatusNote || 'Menunggu event'})`
                  ),
                ].join('\n'),
        };
      }
      if (subLower === 'add' && num.length >= 6) {
        this.ctx.contactMonitor.upsert({ phoneNumber: num });
        return {
          ok: true,
          command: trimmed,
          output: `Kontak ${maskPhoneNumber(num, config.sensorNomor)} ditambahkan ke Contact Monitor.`,
        };
      }
      if ((subLower === 'del' || subLower === 'hapus') && num.length >= 6) {
        this.ctx.contactMonitor.remove(num);
        return {
          ok: true,
          command: trimmed,
          output: `Kontak ${maskPhoneNumber(num, config.sensorNomor)} dihapus dari Contact Monitor.`,
        };
      }
      return { ok: false, command: trimmed, output: `Format: ${prefix}monitor <add|del|list> [nomor]` };
    }

    if (
      (name === 'antispam' || name === 'antilink' || name === 'welcome' || name === 'goodbye') &&
      this.ctx.groupManager
    ) {
      const val = argsText.toLowerCase();
      if (val !== 'on' && val !== 'off') {
        return { ok: false, command: trimmed, output: `Format: ${prefix}${name} <on|off>` };
      }
      const boolVal = val === 'on';
      const targetGroup = msgContext?.targetGroupJid || (msgContext?.remoteJid && isGroupTransportJid(msgContext.remoteJid) ? msgContext.remoteJid : '');
      const patch =
        name === 'antispam'
          ? { antiSpam: boolVal, antiFlood: boolVal }
          : name === 'antilink'
          ? { antiLink: boolVal }
          : name === 'welcome'
          ? { welcomeEnabled: boolVal }
          : { goodbyeEnabled: boolVal };
      this.ctx.groupManager.updateSettings(patch);
      if (this.ctx.groupAutomation) {
        const featureId =
          name === 'antispam'
            ? 'mod.antispam'
            : name === 'antilink'
              ? 'mod.antilink'
              : 'group.welcome';
        const suitePatch =
          name === 'antispam'
            ? { antiSpamEnabled: boolVal }
            : name === 'antilink'
              ? { antiLinkEnabled: boolVal }
              : name === 'welcome'
                ? { welcomeEnabled: boolVal }
                : { goodbyeEnabled: boolVal };
        if (targetGroup) {
          this.ctx.groupAutomation.updateGroupConfig(targetGroup, suitePatch);
        } else {
          this.ctx.groupAutomation.setFeatureToggle({
            featureId,
            enabled: boolVal,
            scope: 'ACCOUNT',
          });
          if (name === 'goodbye') {
            this.ctx.groupAutomation.updateAccountConfig({ goodbyeEnabled: boolVal });
          }
        }
      }
      return {
        ok: true,
        command: trimmed,
        output: `Manajemen Grup${targetGroup ? ' (grup ini)' : ''}: ${name} diubah menjadi ${boolVal ? 'ON' : 'OFF'}.`,
      };
    }

    if (this.ctx.groupAutomation) {
      const ga = this.ctx.groupAutomation;
      const targetGroup =
        msgContext?.targetGroupJid ||
        (msgContext?.remoteJid && isGroupTransportJid(msgContext.remoteJid)
          ? msgContext.remoteJid
          : '');

      if (name === 'autodelcmd') {
        const val = argsText.trim().toLowerCase();
        if (val !== 'on' && val !== 'off') {
          return { ok: false, command: trimmed, output: `Format: ${prefix}autodelcmd <on|off>` };
        }
        const enabled = val === 'on';
        ga.setFeatureToggle({
          featureId: 'group.autodelete_command',
          enabled,
          scope: targetGroup ? 'GROUP' : 'ACCOUNT',
          groupJid: targetGroup || undefined,
        });
        return {
          ok: true,
          command: trimmed,
          output: `Auto-Hapus Command ${enabled ? 'AKTIF' : 'NONAKTIF'}${targetGroup ? ' di grup ini' : ' (akun bot)'}.`,
        };
      }

      if (name === 'tagnewmember') {
        const val = argsText.trim().toLowerCase();
        if (val !== 'on' && val !== 'off') {
          return { ok: false, command: trimmed, output: `Format: ${prefix}tagnewmember <on|off>` };
        }
        const enabled = val === 'on';
        ga.setFeatureToggle({
          featureId: 'group.tagnewmember',
          enabled,
          scope: targetGroup ? 'GROUP' : 'ACCOUNT',
          groupJid: targetGroup || undefined,
        });
        return {
          ok: true,
          command: trimmed,
          output: `TagNewMember ${enabled ? 'AKTIF' : 'NONAKTIF'}${targetGroup ? ' di grup ini' : ' (akun bot)'}.`,
        };
      }

      if (name === 'antitoxic') {
        const arg = argsText.trim().toLowerCase();
        if (arg === 'on' || arg === 'off') {
          const enabled = arg === 'on';
          ga.setFeatureToggle({
            featureId: 'mod.antitoxic',
            enabled,
            scope: targetGroup ? 'GROUP' : 'ACCOUNT',
            groupJid: targetGroup || undefined,
          });
          return {
            ok: true,
            command: trimmed,
            output: `AntiToxic (filter aturan) ${enabled ? 'AKTIF' : 'NONAKTIF'}.`,
          };
        }
        if (arg === 'low' || arg === 'medium' || arg === 'high') {
          const sens = arg.toUpperCase() as 'LOW' | 'MEDIUM' | 'HIGH';
          if (targetGroup) ga.updateGroupConfig(targetGroup, { antiToxicSensitivity: sens });
          else ga.updateAccountConfig({ antiToxicSensitivity: sens });
          return { ok: true, command: trimmed, output: `Sensitivitas AntiToxic diatur ke ${sens}.` };
        }
        return {
          ok: false,
          command: trimmed,
          output: `Format: ${prefix}antitoxic <on|off|low|medium|high>`,
        };
      }

      if (name === 'antifloodmention') {
        const val = argsText.trim().toLowerCase();
        if (val !== 'on' && val !== 'off') {
          return { ok: false, command: trimmed, output: `Format: ${prefix}antifloodmention <on|off>` };
        }
        const enabled = val === 'on';
        ga.setFeatureToggle({
          featureId: 'mod.antifloodmention',
          enabled,
          scope: targetGroup ? 'GROUP' : 'ACCOUNT',
          groupJid: targetGroup || undefined,
        });
        return {
          ok: true,
          command: trimmed,
          output: `AntiFloodMention ${enabled ? 'AKTIF' : 'NONAKTIF'}.`,
        };
      }

      if (name === 'antidelete') {
        const val = argsText.trim().toLowerCase();
        if (val !== 'on' && val !== 'off') {
          return { ok: false, command: trimmed, output: `Format: ${prefix}antidelete <on|off>` };
        }
        const enabled = val === 'on';
        ga.setFeatureToggle({
          featureId: 'mod.antidelete',
          enabled,
          scope: targetGroup ? 'GROUP' : 'ACCOUNT',
          groupJid: targetGroup || undefined,
        });
        return {
          ok: true,
          command: trimmed,
          output: `AntiDelete (cache sesi) ${enabled ? 'AKTIF' : 'NONAKTIF'}${targetGroup ? ' di grup ini' : ''}.`,
        };
      }

      if (name === 'autoreadchat' || name === 'autotyping' || name === 'autorecording' || name === 'anticall') {
        const val = argsText.trim().toLowerCase();
        if (val !== 'on' && val !== 'off') {
          return { ok: false, command: trimmed, output: `Format: ${prefix}${name} <on|off>` };
        }
        const enabled = val === 'on';
        const featMap = {
          autoreadchat: 'auto.read',
          autotyping: 'auto.typing',
          autorecording: 'auto.recording',
          anticall: 'auto.anticall',
        } as const;
        ga.setFeatureToggle({
          featureId: featMap[name],
          enabled,
          scope: 'ACCOUNT',
        });
        this.ctx.onConfigUpdated?.();
        const extraNote =
          name === 'autoreadchat' && enabled && config.privacySettings?.readReceiptsPrivacy === 'none'
            ? '\nℹ️ Catatan: Privasi Read Receipts akun saat ini disetel "none", sehingga centang biru tidak tampil di lawan bicara.'
            : name === 'anticall'
              ? '\nℹ️ Catatan: AntiCall berlaku pada penawaran panggilan 1-on-1 saat runtime online.'
              : '';
        return {
          ok: true,
          command: trimmed,
          output: `Fitur ${name} diubah ke ${enabled ? 'AKTIF' : 'NONAKTIF'}.${extraNote}`,
        };
      }

      if (name === 'rules' || name === 'aturan') {
        const cleanArgs = argsText.trim();
        const lower = cleanArgs.toLowerCase();
        if (lower.startsWith('set ')) {
          const newText = cleanArgs.slice(4).trim();
          if (!newText) return { ok: false, command: trimmed, output: `Format: ${prefix}rules set <teks aturan>` };
          if (!targetGroup) {
            return { ok: false, command: trimmed, output: `Kirim perintah ini di dalam grup atau pilih grup dari Pusat Manajemen Grup.` };
          }
          ga.updateGroupConfig(targetGroup, { rulesText: newText });
          return { ok: true, command: trimmed, output: `📜 Aturan grup berhasil diperbarui.` };
        }
        if (lower === 'clear' || lower === 'hapus') {
          if (!targetGroup) {
            return { ok: false, command: trimmed, output: `Kirim perintah ini di dalam grup target.` };
          }
          ga.updateGroupConfig(targetGroup, { rulesText: '' });
          return { ok: true, command: trimmed, output: `🗑️ Aturan grup dibersihkan.` };
        }
        const eff = ga.resolveEffectiveConfig(targetGroup || undefined);
        return {
          ok: true,
          command: trimmed,
          output: eff.rulesText
            ? `📜 *Aturan Grup:*\n${eff.rulesText}`
            : `📜 Aturan grup ini belum diisi.\nAdmin dapat mengatur lewat Dashboard atau *${prefix}rules set <teks_aturan>*.`,
        };
      }

      if (name === 'warnings') {
        const list = ga.listWarnings(targetGroup || undefined);
        if (list.length === 0) {
          return { ok: true, command: trimmed, output: `✅ Tidak ada catatan peringatan aktif saat ini.` };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `⚠️ *Daftar Peringatan Aktif (${list.length}):*`,
            ...list.slice(0, 15).map((w, idx) => `${idx + 1}. ${w.participantLabel} · ${w.count}x (${w.reason})`),
          ].join('\n'),
        };
      }

      if (name === 'autoreply') {
        const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
        const subLower = sub.toLowerCase();
        if (subLower === 'list') {
          const rules = ga.listAutoReplyRules(targetGroup || undefined);
          if (rules.length === 0) {
            return {
              ok: true,
              command: trimmed,
              output: `Belum ada aturan AutoReply grup.\nTambah: *${prefix}autoreply add kata_kunci | balasan*`,
            };
          }
          return {
            ok: true,
            command: trimmed,
            output: [
              `🤖 *AutoReply Grup (${rules.length}):*`,
              ...rules.slice(0, 15).map(
                (r) => `• [${r.id}] ${r.name} (${r.keywords.join(', ')}) -> ${r.enabled ? 'ON' : 'OFF'} (${r.hitCount}x)`
              ),
            ].join('\n'),
          };
        }
        if (subLower === 'add') {
          if (!targetGroup) {
            return { ok: false, command: trimmed, output: `Jalankan di dalam grup atau gunakan Pusat Manajemen Grup di Dashboard.` };
          }
          const body = rest.join(' ').trim();
          const [kwPart, replyPart] = body.split('|').map((s) => s.trim());
          if (!kwPart || !replyPart) {
            return { ok: false, command: trimmed, output: `Format: ${prefix}autoreply add <kata1,kata2> | <teks_balasan>` };
          }
          const created = ga.upsertAutoReplyRule({
            groupJid: targetGroup,
            name: kwPart.slice(0, 32),
            keywords: kwPart.split(',').map((s) => s.trim()).filter(Boolean),
            replyText: replyPart,
          });
          return { ok: true, command: trimmed, output: `✅ Aturan AutoReply [${created.id}] tersimpan untuk grup ini.` };
        }
        if (subLower === 'del' || subLower === 'hapus') {
          const id = rest[0]?.trim() || '';
          const ok = id ? ga.deleteAutoReplyRule(id) : false;
          return {
            ok,
            command: trimmed,
            output: ok ? `🗑️ Aturan AutoReply ${id} dihapus.` : `Aturan ${id || '-'} tidak ditemukan.`,
          };
        }
        return { ok: false, command: trimmed, output: `Format: ${prefix}autoreply <list|add kata | balasan|del id>` };
      }

      if (name === 'autoreact') {
        const [sub = 'list', ...rest] = argsText.split(/\s+/).filter(Boolean);
        const subLower = sub.toLowerCase();
        if (subLower === 'list') {
          const rules = ga.listAutoReactRules(targetGroup || undefined);
          if (rules.length === 0) {
            return {
              ok: true,
              command: trimmed,
              output: `Belum ada aturan AutoReact grup.\nTambah: *${prefix}autoreact add mantap | 🔥*`,
            };
          }
          return {
            ok: true,
            command: trimmed,
            output: [
              `✨ *AutoReact Grup (${rules.length}):*`,
              ...rules.slice(0, 15).map((r) => `• [${r.id}] ${r.emoji} jika cocok "${r.keywords.join(', ')}" (${r.hitCount}x)`),
            ].join('\n'),
          };
        }
        if (subLower === 'add') {
          if (!targetGroup) {
            return { ok: false, command: trimmed, output: `Jalankan di dalam grup atau gunakan Pusat Manajemen Grup di Dashboard.` };
          }
          const body = rest.join(' ').trim();
          const [kwPart, emojiPart] = body.split('|').map((s) => s.trim());
          if (!kwPart || !emojiPart) {
            return { ok: false, command: trimmed, output: `Format: ${prefix}autoreact add <kata1,kata2> | <emoji>` };
          }
          const created = ga.upsertAutoReactRule({
            groupJid: targetGroup,
            keywords: kwPart.split(',').map((s) => s.trim()).filter(Boolean),
            emoji: emojiPart,
          });
          return { ok: true, command: trimmed, output: `✅ AutoReact [${created.id}] (${created.emoji}) tersimpan.` };
        }
        if (subLower === 'del' || subLower === 'hapus') {
          const id = rest[0]?.trim() || '';
          const ok = id ? ga.deleteAutoReactRule(id) : false;
          return {
            ok,
            command: trimmed,
            output: ok ? `🗑️ Aturan AutoReact ${id} dihapus.` : `Aturan ${id || '-'} tidak ditemukan.`,
          };
        }
        return { ok: false, command: trimmed, output: `Format: ${prefix}autoreact <list|add kata | emoji|del id>` };
      }

      if (name === 'groupstats' || name === 'statgrup') {
        if (!targetGroup) {
          return { ok: false, command: trimmed, output: `Jalankan ${prefix}groupstats di dalam grup atau lihat tab Analitik di Pusat Manajemen Grup.` };
        }
        const st = ga.getGroupStats(targetGroup);
        return {
          ok: true,
          command: trimmed,
          output: [
            `📊 *Statistik Grup (${st.groupSubject})*`,
            `• Total Pesan Teramati: *${st.messagesTotal}* (Teks: ${st.textMessages}, Media: ${st.mediaMessages})`,
            `• Command Dijalankan: *${st.commandsExecuted}*`,
            `• Pemicu Moderasi: *${st.moderationTriggers}* · Peringatan: *${st.warningsIssued}*`,
            `• Anggota Masuk/Keluar: *+${st.joinsCount}* / *-${st.leavesCount}*`,
            `_Data dihitung murni dari event nyata selama runtime aktif._`,
          ].join('\n'),
        };
      }

      if (name === 'groupactivity' || name === 'aktivitasgrup') {
        const events = ga.listActivityTimeline(targetGroup || undefined, 12);
        if (events.length === 0) {
          return { ok: true, command: trimmed, output: `Belum ada kejadian aktivitas grup yang tercatat.` };
        }
        return {
          ok: true,
          command: trimmed,
          output: [
            `🕒 *Ringkasan Aktivitas Grup (${events.length} terbaru):*`,
            ...events.map((ev) => `• [${ev.type}] ${ev.actorLabel}: ${ev.detail}`),
          ].join('\n'),
        };
      }

      if (name === 'grupconfig') {
        const cleanArg = argsText.trim().toLowerCase();
        if (cleanArg === 'reset confirm') {
          if (!targetGroup) {
            return { ok: false, command: trimmed, output: `Jalankan di dalam grup untuk mereset override grup tersebut.` };
          }
          ga.resetGroupConfig(targetGroup);
          return { ok: true, command: trimmed, output: `✅ Override konfigurasi grup ini direset ke pengaturan Akun/Global.` };
        }
        const eff = ga.resolveEffectiveConfig(targetGroup || undefined);
        return {
          ok: true,
          command: trimmed,
          output: [
            `⚙️ *Konfigurasi Efektif ${targetGroup ? 'Grup Ini' : 'Akun'}*`,
            `• AntiLink: ${eff.antiLinkEnabled ? eff.antiLinkMode : 'OFF'} · AntiSpam: ${eff.antiSpamEnabled ? 'ON' : 'OFF'}`,
            `• AntiToxic: ${eff.antiToxicEnabled ? eff.antiToxicSensitivity : 'OFF'} · Warning: ${eff.warningEnabled ? `Maks ${eff.warningMaxCount}` : 'OFF'}`,
            `• Welcome: ${eff.welcomeEnabled ? 'ON' : 'OFF'} · TagNewMember: ${eff.tagNewMemberEnabled ? 'ON' : 'OFF'}`,
            `• AutoDelCmd: ${eff.autoDeleteCommandDefault ? 'ON' : 'OFF'} · AntiDelete: ${eff.antiDeleteEnabledInGroup ? 'ON' : 'OFF'}`,
            targetGroup ? `_Reset grup ini: ${prefix}grupconfig reset confirm_` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        };
      }

      if (
        [
          'tagall',
          'hidetag',
          'tagadmin',
          'adminlist',
          'groupinfo',
          'infogrup',
          'promote',
          'demote',
          'resetlink',
          'linkgrup',
          'setname',
          'setdesc',
          'poll',
          'polling',
          'pin',
          'unpin',
          'warn',
          'chatbackup',
          'lock',
          'unlock',
          'tutupgrup',
          'bukagrup',
        ].includes(name)
      ) {
        return {
          ok: true,
          command: trimmed,
          output: `Perintah grup *${prefix}${name}* dijalankan langsung pada chat grup WhatsApp atau lewat Pusat Manajemen Grup di Dashboard.`,
        };
      }
    }

    if (name === 'backup' && this.ctx.backupManager) {
      if (argsText.toLowerCase() === 'status') {
        const list = this.ctx.backupManager.list();
        return {
          ok: true,
          command: trimmed,
          output:
            list.length === 0
              ? 'Belum ada file backup.'
              : `Total ${list.length} backup tersimpan. Terbaru: ${list[0].fileName} (${list[0].sizeLabel}).`,
        };
      }
      if (this.ctx.createBackupNow) {
        const rec = this.ctx.createBackupNow();
        return {
          ok: true,
          command: trimmed,
          output: `Backup dibuat: ${rec.fileName} (${rec.sizeLabel}, tanpa session auth).`,
        };
      }
    }

    if (name === 'qr' && this.ctx.qrPdfPlugin) {
      const text = argsText.trim();
      if (!text) {
        return { ok: false, command: trimmed, output: `Format: ${prefix}qr <teks|url|nomor>` };
      }
      const { record } = await this.ctx.qrPdfPlugin.generateQrFromText({ content: text });
      return {
        ok: true,
        command: trimmed,
        output: `QR Code dibuat (${record.fileName} · ${record.sizeLabel}). Download: ${record.downloadUrl}`,
      };
    }

    if (name === 'pdf' || name === 'topdf') {
      return {
        ok: true,
        command: trimmed,
        output:
          `Untuk membuat PDF via WhatsApp: kirim atau reply foto/dokumen (.docx, .xlsx, .xls, .txt, .csv, .md) lalu ketik ${prefix}pdf [nama_file]. ` +
          'Anda juga dapat langsung memakai menu QR & PDF Tools -> tab PDF Maker di Dashboard.',
      };
    }

    if (name === 'stickeraudio' || name === 'stikeraudio' || name === 'sa') {
      return {
        ok: true,
        command: trimmed,
        output:
          `Untuk membuat Sticker Audio via WhatsApp: kirim atau reply video/voice note/audio/foto lalu ketik ${prefix}sa [judul|link_tiktok]. ` +
          'Gunakan --webp untuk Stiker WebP + PTT, atau --audio / --mp3 untuk ekstrak audio. Panel manual tersedia di menu QR & PDF Tools -> tab Sticker Audio.',
      };
    }

    if (name === 'ai' && this.ctx.aiSettingsManager) {
      const promptText = argsText.trim();
      if (!promptText) {
        return { ok: false, command: trimmed, output: `Format: ${prefix}ai <pertanyaan atau instruksi>` };
      }
      try {
        const res = await this.ctx.aiSettingsManager.generateAssist({
          mode: 'WHATSAPP_QA',
          promptText,
          language: lang,
        });
        return {
          ok: res.configured,
          command: trimmed,
          output: res.output,
        };
      } catch (err) {
        return {
          ok: false,
          command: trimmed,
          output: `Gagal memproses #ai: ${err instanceof Error ? err.message : 'Error tidak diketahui'}`,
        };
      }
    }

    // ── Text Formatter & Personal Productivity Commands ──────────────
    if (name === 'format') {
      const cleanArgs = argsText.trim();
      const firstSpace = cleanArgs.search(/\s/);
      const sub = (firstSpace === -1 ? cleanArgs : cleanArgs.slice(0, firstSpace)).toLowerCase();
      let payload = firstSpace === -1 ? '' : cleanArgs.slice(firstSpace + 1).trim();
      if (!payload && msgContext?.quotedText) {
        payload = msgContext.quotedText.trim();
      }
      const actionMap: Record<string, TextTransformAction> = {
        upper: 'UPPER',
        besar: 'UPPER',
        lower: 'LOWER',
        kecil: 'LOWER',
        title: 'TITLE',
        judul: 'TITLE',
        clean: 'NORMALIZE_SPACE',
        rapi: 'NORMALIZE_SPACE',
        bullets: 'BULLETS',
        nomor: 'NUMBERED',
      };
      if (sub === 'ringkas' || sub === 'metrics' || sub === 'hitung') {
        const textTarget = payload || msgContext?.quotedText?.trim() || '';
        if (!textTarget) {
          return {
            ok: false,
            command: trimmed,
            output: `Format: ${prefix}format <upper|lower|title|clean|ringkas> <teks>`,
          };
        }
        const m = analyzeTextMetrics(textTarget);
        return {
          ok: true,
          command: trimmed,
          output: [
            '📏 *Analisis & Statistik Teks*',
            `• Kata: *${m.words}* · Kalimat: *${m.sentences}* · Paragraf: *${m.paragraphs}*`,
            `• Karakter: *${m.characters}* (tanpa spasi: ${m.charactersNoSpaces})`,
            `• Estimasi Waktu Baca: *${m.readingTimeLabel}*`,
          ].join('\n'),
        };
      }
      const mapped = actionMap[sub];
      if (!mapped) {
        if (!cleanArgs && msgContext?.quotedText) {
          const m = analyzeTextMetrics(msgContext.quotedText);
          return {
            ok: true,
            command: trimmed,
            output: `📏 Statistik pesan ter-reply: *${m.words}* kata · *${m.characters}* karakter · estimasi baca *${m.readingTimeLabel}*.`,
          };
        }
        return {
          ok: false,
          command: trimmed,
          output: `Format: ${prefix}format <upper|lower|title|clean|bullets|nomor|ringkas> <teks>`,
        };
      }
      if (!payload) {
        return {
          ok: false,
          command: trimmed,
          output: `Masukkan teks setelah "${sub}" atau reply sebuah pesan.`,
        };
      }
      const formatted = transformTextUtility(payload, mapped);
      const metrics = analyzeTextMetrics(formatted);
      return {
        ok: true,
        command: trimmed,
        output: `${formatted}\n\n_${metrics.words} kata · ${metrics.characters} karakter · ~${metrics.readingTimeLabel}_`,
      };
    }

    if (name === 'todo' && this.ctx.personalReminderTodo) {
      const pMgr = this.ctx.personalReminderTodo;
      const cleanArgs = argsText.trim();
      const firstSpace = cleanArgs.search(/\s/);
      const sub = (cleanArgs === '' ? 'list' : firstSpace === -1 ? cleanArgs : cleanArgs.slice(0, firstSpace)).toLowerCase();
      const rest = firstSpace === -1 ? '' : cleanArgs.slice(firstSpace + 1).trim();

      if (sub === 'list' || sub === 'daftar') {
        const personalActive = pMgr.getSnapshot().todos.filter((t) => !t.completed);
        if (personalActive.length === 0) {
          return {
            ok: true,
            command: trimmed,
            output: `✅ Tidak ada to-do aktif.\nTambah cepat: *${prefix}todo tambah beli kebutuhan rumah*`,
          };
        }
        const outLines: string[] = [`📋 *Personal To-Do (${personalActive.length})*`];
        personalActive.slice(0, 12).forEach((t, i) => {
          const meta = [t.priority !== 'NORMAL' ? t.priority : null, t.dueDateYmd || null].filter(Boolean).join(' · ');
          outLines.push(`${i + 1}. *${t.title}*${meta ? ` _(${meta})_` : ''} \`[${t.id}]\``);
        });
        outLines.push(`\nSelesaikan: *${prefix}todo done <id|nomor>*`);
        return {
          ok: true,
          command: trimmed,
          output: outLines.join('\n'),
        };
      }

      if (sub === 'add' || sub === 'tambah') {
        if (!rest) {
          return {
            ok: false,
            command: trimmed,
            output: `Format: ${prefix}todo tambah <judul>`,
          };
        }
        const created = pMgr.upsertTodo({
          title: rest,
          source: 'WHATSAPP',
        });
        return {
          ok: true,
          command: trimmed,
          output: `✅ To-Do pribadi disimpan:\n• *${created.title}*\n• ID: \`${created.id}\`\nSelesaikan: *${prefix}todo done ${created.id}*`,
        };
      }

      if (sub === 'done' || sub === 'selesai') {
        const target = rest.trim();
        if (!target) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}todo done <nomor_urut|id>` };
        }
        const personalActive = pMgr.getSnapshot().todos.filter((t) => !t.completed);
        const matchedPersonal =
          pMgr.getSnapshot().todos.find((t) => t.id === target) ||
          (/^\d+$/.test(target) && Number(target) >= 1 && Number(target) <= personalActive.length
            ? personalActive[Number(target) - 1]
            : undefined);
        if (matchedPersonal) {
          const updated = pMgr.toggleTodo(matchedPersonal.id, true);
          return {
            ok: true,
            command: trimmed,
            output: `🎉 To-Do pribadi selesai: *${updated.title}* (\`${updated.id}\`).`,
          };
        }
        return { ok: false, command: trimmed, output: `To-do "${target}" tidak ditemukan.` };
      }

      if (sub === 'hapus' || sub === 'delete') {
        const target = rest.trim();
        if (!target) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}todo hapus <nomor_urut|id>` };
        }
        const ok = pMgr.deleteTodo(target);
        return {
          ok,
          command: trimmed,
          output: ok ? `🗑️ To-Do *${target}* dihapus.` : `To-Do "${target}" tidak ditemukan.`,
        };
      }

      return {
        ok: false,
        command: trimmed,
        output: `Format: ${prefix}todo <tambah|add|done|hapus|list> [judul]`,
      };
    }

    if ((name === 'ingat' || name === 'remind' || name === 'pengingat') && this.ctx.personalReminderTodo) {
      const pMgr = this.ctx.personalReminderTodo;
      const cleanArgs = argsText.trim();
      const firstSpace = cleanArgs.search(/\s/);
      const sub = (cleanArgs === '' ? 'list' : firstSpace === -1 ? cleanArgs : cleanArgs.slice(0, firstSpace)).toLowerCase();
      const rest = firstSpace === -1 ? '' : cleanArgs.slice(firstSpace + 1).trim();

      if (sub === 'list' || sub === 'daftar') {
        const snap = pMgr.getSnapshot();
        const active = snap.reminders.filter((r) => r.status !== 'COMPLETED');
        if (active.length === 0) {
          return {
            ok: true,
            command: trimmed,
            output: `⏰ Belum ada pengingat pribadi aktif.\nContoh: *${prefix}ingat 15:00 bayar listrik*`,
          };
        }
        const lines = active.slice(0, 15).map((r, i) => {
          const when = formatIndonesianDateTimeWithZone(r.nextTriggerAtMs, { timeZone: r.timeZone });
          const badge = r.status === 'SNOOZED' ? ' [SNOOZE]' : '';
          return `${i + 1}. *${r.title}* (${r.repeat}${badge})\n   🕒 ${when} · \`${r.id}\``;
        });
        return {
          ok: true,
          command: trimmed,
          output: [
            `⏰ *Pengingat Pribadi Aktif (${active.length})*`,
            ...lines,
            `\nSnooze: *${prefix}ingat snooze 1 10* · Selesai: *${prefix}ingat done 1*`,
          ].join('\n'),
        };
      }

      if (sub === 'snooze' || sub === 'tunda') {
        const parts = rest.split(/\s+/).filter(Boolean);
        const target = parts[0];
        const mins = parts[1] ? Number(parts[1]) : undefined;
        if (!target) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}ingat snooze <no|id> [menit]` };
        }
        try {
          const updated = pMgr.snoozeReminder(target, mins);
          const when = formatIndonesianDateTimeWithZone(updated.nextTriggerAtMs, { timeZone: updated.timeZone });
          return {
            ok: true,
            command: trimmed,
            output: `😴 Pengingat *${updated.title}* ditunda.\n🕒 Jadwal baru: ${when}`,
          };
        } catch (err) {
          return { ok: false, command: trimmed, output: err instanceof Error ? err.message : 'Gagal snooze pengingat.' };
        }
      }

      if (sub === 'done' || sub === 'selesai') {
        const target = rest.trim();
        if (!target) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}ingat done <no|id>` };
        }
        try {
          const updated = pMgr.completeReminder(target);
          return {
            ok: true,
            command: trimmed,
            output: `✅ Pengingat selesai: *${updated.title}* (\`${updated.id}\`).`,
          };
        } catch (err) {
          return { ok: false, command: trimmed, output: err instanceof Error ? err.message : 'Gagal menyelesaikan pengingat.' };
        }
      }

      if (sub === 'hapus' || sub === 'delete') {
        const target = rest.trim();
        if (!target) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}ingat hapus <no|id>` };
        }
        const ok = pMgr.deleteReminder(target);
        return {
          ok,
          command: trimmed,
          output: ok ? `🗑️ Pengingat *${target}* dihapus.` : `Pengingat "${target}" tidak ditemukan.`,
        };
      }

      const tz = pMgr.getSnapshot().timeZone || 'Asia/Jakarta';
      const parsedIngat = parseIngatScheduleArgs(cleanArgs, tz, Date.now());
      if (!parsedIngat.ok) {
        return {
          ok: false,
          command: trimmed,
          output: `${parsedIngat.error}\nContoh: *${prefix}ingat 15:00 bayar listrik* atau *${prefix}ingat daily 07:00 minum vitamin*`,
        };
      }
      const created = pMgr.upsertReminder({
        message: parsedIngat.message,
        scheduleDateYmd: parsedIngat.dateYmd,
        scheduleTimeHhMm: parsedIngat.timeHhMm,
        nextTriggerAtMs: parsedIngat.triggerAtMs,
        repeat: parsedIngat.repeat,
        timeZone: tz,
        targetJid: msgContext?.remoteJid && msgContext.remoteJid !== 'DASHBOARD' ? msgContext.remoteJid : '',
        source: source === 'WHATSAPP' ? 'WHATSAPP' : 'DASHBOARD',
      });
      const when = formatIndonesianDateTimeWithZone(created.nextTriggerAtMs, { timeZone: created.timeZone });
      return {
        ok: true,
        command: trimmed,
        output: [
          `⏰ *Pengingat Pribadi Tersimpan*`,
          `• *Pesan:* ${created.message}`,
          `• *Jadwal:* ${when} (${created.repeat})`,
          `• *ID:* \`${created.id}\``,
        ].join('\n'),
      };
    }

    if ((name === 'save' || name === 'simpan') && this.ctx.personalVault) {
      const vault = this.ctx.personalVault;
      const content = [msgContext?.quotedText, argsText.trim()].filter(Boolean).join('\n').trim();
      if (!content) {
        return {
          ok: false,
          command: trimmed,
          output: `Balas pesan/media di WhatsApp dengan *${prefix}save* atau ketik *${prefix}save <teks/link>*`,
        };
      }
      const item = vault.saveManualItem({
        textContent: content,
        senderName: msgContext?.senderName || 'Dashboard Operator',
      });
      return {
        ok: true,
        command: trimmed,
        output: `🗄️ Tersimpan ke Personal Vault (${item.itemType}): *${item.title}* (\`${item.id}\`).`,
      };
    }

    if ((name === 'vault' || name === 'brankas') && this.ctx.personalVault) {
      const vault = this.ctx.personalVault;
      const cleanArgs = argsText.trim();
      const firstSpace = cleanArgs.search(/\s/);
      const sub = (cleanArgs === '' ? 'list' : firstSpace === -1 ? cleanArgs : cleanArgs.slice(0, firstSpace)).toLowerCase();
      const rest = firstSpace === -1 ? '' : cleanArgs.slice(firstSpace + 1).trim();

      if (sub === 'stats' || sub === 'kapasitas') {
        const snap = vault.getSnapshot();
        const usedKb = Math.round(snap.stats.totalBytes / 1024);
        const quotaMb = Math.round(snap.stats.quotaBytes / (1024 * 1024));
        return {
          ok: true,
          command: trimmed,
          output: [
            `🗄️ *Statistik Personal Vault Lokal*`,
            `• *Total Item:* ${snap.stats.totalItems} (${snap.stats.favoritesCount} favorit)`,
            `• *Kapasitas Terpakai:* ${usedKb} KB / ${quotaMb} MB`,
            `• *Rincian:* Teks=${snap.stats.byType.TEXT}, Link=${snap.stats.byType.LINK}, Gambar=${snap.stats.byType.IMAGE}, Video=${snap.stats.byType.VIDEO}, Dok=${snap.stats.byType.DOCUMENT}, Audio/VN=${snap.stats.byType.AUDIO + snap.stats.byType.VOICE_NOTE}, Stiker=${snap.stats.byType.STICKER}, Kontak=${snap.stats.byType.CONTACT}`,
          ].join('\n'),
        };
      }

      if (sub === 'fav' || sub === 'favorit') {
        if (!rest) {
          return { ok: false, command: trimmed, output: `Format: ${prefix}vault fav <id_item>` };
        }
        const snap = vault.getSnapshot();
        const target = snap.items.find((i) => i.id === rest);
        if (!target) {
          return { ok: false, command: trimmed, output: `Item Vault "${rest}" tidak ditemukan.` };
        }
        const updated = vault.updateItem(target.id, { favorite: !target.favorite });
        return {
          ok: true,
          command: trimmed,
          output: `${updated.favorite ? '⭐' : '☆'} *${updated.title}* (${updated.id}) ${updated.favorite ? 'ditandai favorit' : 'dihapus dari favorit'}.`,
        };
      }

      const query = sub === 'cari' || sub === 'search' ? rest : sub === 'list' || sub === 'daftar' ? '' : cleanArgs;
      const snap = vault.getSnapshot(query ? { q: query } : undefined);
      if (snap.items.length === 0) {
        return {
          ok: true,
          command: trimmed,
          output: query
            ? `🗄️ Tidak ada item Personal Vault yang cocok dengan "${query}".`
            : `🗄️ Personal Vault masih kosong.\nBalas pesan/media di WhatsApp dengan *${prefix}save* untuk menyimpannya secara lokal.`,
        };
      }
      const lines = snap.items.slice(0, 10).map((item, i) => {
        const star = item.favorite ? '⭐ ' : '';
        const when = formatIndonesianDateTimeWithZone(item.savedAtMs, { timeZone: 'Asia/Jakarta' });
        return `${i + 1}. ${star}[${item.itemType}] *${item.title}*\n   📂 ${item.category} · ${when} · \`${item.id}\``;
      });
      return {
        ok: true,
        command: trimmed,
        output: [
          `🗄️ *Personal Vault (${snap.items.length} item${query ? ` · filter "${query}"` : ''})*`,
          ...lines,
        ].join('\n'),
      };
    }

    if (name === 's' || name === 'sticker' || name === 'stiker') {
      return {
        ok: true,
        command: trimmed,
        output:
          lang === 'id'
            ? `Kirim atau balas foto/video/GIF di WhatsApp dengan *${prefix}s*, *sticker*, atau *stiker* untuk mengubahnya menjadi stiker WebP.`
            : `Send or reply to an image/video/GIF on WhatsApp with *${prefix}s*, *sticker*, or *stiker* to convert it into a WebP sticker.`,
      };
    }

    if (isRvoCommand(name)) {
      const displayPrefix = prefix || '.';
      return {
        ok: true,
        command: trimmed,
        output:
          lang === 'id'
            ? `Balas pesan View Once dengan ${displayPrefix}rvo untuk memproses medianya. Alias: ${displayPrefix}vv, ${displayPrefix}vo, ${displayPrefix}viewonce, ${displayPrefix}readviewonce, ${displayPrefix}rvv.`
            : `Reply to a View Once message with ${displayPrefix}rvo to process its media. Aliases: ${displayPrefix}vv, ${displayPrefix}vo, ${displayPrefix}viewonce, ${displayPrefix}readviewonce, ${displayPrefix}rvv.`,
      };
    }

    if (this.ctx.openPluginHost?.hasRegisteredCommand(name)) {
      const extRes = await this.ctx.openPluginHost.executeExternalCommand(name, {
        argsText,
        senderName: source === 'DASHBOARD' ? 'Dashboard Operator' : 'Owner',
        remoteJid: source,
        source,
        isOwner,
      });
      if (extRes.handled) {
        return {
          ok: extRes.ok !== false,
          command: trimmed,
          output: extRes.output || `Perintah plugin ${prefix}${name} selesai.`,
        };
      }
    }

    if (source === 'DASHBOARD') {
      this.ctx.logger.push('WARN', 'COMMAND', `Perintah tidak dikenal: ${trimmed}`);
    }
    return {
      ok: false,
      command: trimmed,
      output:
        lang === 'id'
          ? `Perintah "${trimmed}" tidak dikenal. Gunakan ${prefix}menu atau ${prefix}help.`
          : `Unknown command "${trimmed}". Use ${prefix}menu or ${prefix}help.`,
    };
  }
}
