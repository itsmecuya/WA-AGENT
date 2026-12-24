import {
  ALL_MIGRATION_SECTIONS,
  type ConfigMigrationPreviewReport,
  type MigrationConflictStrategy,
  type MigrationSectionId,
} from './autoReadStoryTypes';

export interface MigrationSectionMeta {
  id: MigrationSectionId;
  labelId: string;
  labelEn: string;
  descriptionId: string;
  descriptionEn: string;
  essential: boolean;
}

export const MIGRATION_SECTION_CATALOG: MigrationSectionMeta[] = [
  {
    id: 'config',
    labelId: 'Pengaturan Inti Bot',
    labelEn: 'Core Bot Settings',
    descriptionId: 'Prefix, mode akses, baterai, bahasa, serta perilaku auto-read & reaction.',
    descriptionEn: 'Prefix, access mode, battery profile, language, and story behaviors.',
    essential: true,
  },
  {
    id: 'priorityEntries',
    labelId: 'Kontak Prioritas',
    labelEn: 'Priority Contacts',
    descriptionId: 'Daftar kontak VIP beserta aturan penundaan & reaksi khusus.',
    descriptionEn: 'VIP contact rules with custom read delays and reactions.',
    essential: true,
  },
  {
    id: 'keywordAlerts',
    labelId: 'Keyword Alert',
    labelEn: 'Keyword Alerts',
    descriptionId: 'Aturan pemicu kata kunci pada story dan pesan masuk.',
    descriptionEn: 'Keyword trigger rules for stories and incoming messages.',
    essential: true,
  },
  {
    id: 'contactMonitors',
    labelId: 'Monitor Kontak',
    labelEn: 'Contact Monitors',
    descriptionId: 'Daftar nomor yang dipantau aktivitasnya oleh bot.',
    descriptionEn: 'Monitored contacts and observation preferences.',
    essential: false,
  },
  {
    id: 'groupSettings',
    labelId: 'Pengaturan Grup',
    labelEn: 'Group Protection Settings',
    descriptionId: 'Anti-link, anti-spam, batas peringatan, dan proteksi grup dasar.',
    descriptionEn: 'Anti-link, anti-spam, warning limits, and core group protections.',
    essential: true,
  },
  {
    id: 'templates',
    labelId: 'Template Pesan',
    labelEn: 'Message Templates',
    descriptionId: 'Kumpulan template balasan cepat & pesan siap kirim.',
    descriptionEn: 'Reusable quick-reply and broadcast message templates.',
    essential: true,
  },
  {
    id: 'profiles',
    labelId: 'Profil Konfigurasi',
    labelEn: 'Config Profiles',
    descriptionId: 'Preset profil konfigurasi yang tersimpan untuk perpindahan cepat.',
    descriptionEn: 'Saved configuration presets for quick profile switching.',
    essential: false,
  },
  {
    id: 'forwarding',
    labelId: 'Forwarding Rules',
    labelEn: 'Forwarding Rules',
    descriptionId: 'Aturan penerusan pesan otomatis ke target JID atau grup.',
    descriptionEn: 'Automated message forwarding rules and targets.',
    essential: true,
  },
  {
    id: 'workflows',
    labelId: 'Automation Workflows',
    labelEn: 'Automation Workflows',
    descriptionId: 'Alur otomasi pemicu-kondisi-aksi beserta parameter pemicunya.',
    descriptionEn: 'Visual and rule-based trigger-condition-action workflows.',
    essential: true,
  },
  {
    id: 'smartResponder',
    labelId: 'Smart Auto-Responder',
    labelEn: 'Smart Auto-Responder',
    descriptionId: 'Aturan kata kunci, jadwal respons, dan mode AFK.',
    descriptionEn: 'Keyword auto-reply rules, business hours, and AFK responder.',
    essential: true,
  },
  {
    id: 'geminiAutoReply',
    labelId: 'Persona AI Auto-Reply',
    labelEn: 'AI Auto-Reply Persona',
    descriptionId: 'Nada balasan, instruksi persona, dan batas konteks (tanpa API key).',
    descriptionEn: 'Persona instructions, reply tone, and scope (no API keys included).',
    essential: false,
  },
  {
    id: 'opsToolkit',
    labelId: 'Ops Toolkit & Reminder',
    labelEn: 'Ops Toolkit & Reminders',
    descriptionId: 'Pengaturan device health, pengingat operasional, dan catatan kas.',
    descriptionEn: 'Device health settings, operational reminders, and ledger config.',
    essential: false,
  },
  {
    id: 'privateForwarder',
    labelId: 'Private Chat Forwarder',
    labelEn: 'Private Chat Forwarder',
    descriptionId: 'Tujuan penerusan chat pribadi, filter media, dan pengecualian nomor.',
    descriptionEn: 'Private chat forwarder destinations, media filters, and exclusions.',
    essential: false,
  },
  {
    id: 'personalReminderTodo',
    labelId: 'Personal Reminder & To-Do',
    labelEn: 'Personal Reminder & To-Do',
    descriptionId: 'Jadwal pengingat pribadi, daftar tugas, dan preferensi zona waktu.',
    descriptionEn: 'Personal reminder schedule, to-do list, and timezone preferences.',
    essential: false,
  },
  {
    id: 'pluginConfigs',
    labelId: 'Konfigurasi Plugin',
    labelEn: 'Plugin Configs',
    descriptionId: 'Status aktif dan parameter konfigurasi plugin (tanpa kode rahasia).',
    descriptionEn: 'Enabled state and non-secret configuration for installed plugins.',
    essential: true,
  },
];

export const MIGRATION_CONFLICT_STRATEGIES: Array<{
  id: MigrationConflictStrategy;
  labelId: string;
  labelEn: string;
  summaryId: string;
  summaryEn: string;
  caution?: boolean;
}> = [
  {
    id: 'SKIP_EXISTING',
    labelId: 'Lewati Yang Sudah Ada (Aman)',
    labelEn: 'Skip Existing (Safe Default)',
    summaryId:
      'Hanya menambahkan item baru. Pengaturan/rule Core yang sudah ada saat ini tidak akan ditimpa.',
    summaryEn:
      'Adds new items only. Existing Core settings and rules stay untouched.',
  },
  {
    id: 'OVERWRITE',
    labelId: 'Timpa Item Yang Bentrok',
    labelEn: 'Overwrite Conflicts',
    summaryId:
      'Item dengan kunci/ID yang sama akan diperbarui mengikuti isi berkas migrasi.',
    summaryEn:
      'Conflicting items are updated to match the imported migration bundle.',
    caution: true,
  },
  {
    id: 'RENAME_DUPLICATES',
    labelId: 'Gandakan & Ganti Nama Duplikat',
    labelEn: 'Rename Duplicates',
    summaryId:
      'Item duplikat tetap diimpor sebagai entri terpisah dengan akhiran nama "(Migrated)".',
    summaryEn:
      'Duplicate entries are imported alongside existing ones with a "(Migrated)" suffix.',
  },
  {
    id: 'REPLACE_ALL',
    labelId: 'Ganti Penuh Bagian Terpilih',
    labelEn: 'Replace Selected Sections',
    summaryId:
      'Mengganti total daftar pada bagian yang dipilih sesuai isi berkas impor (sesi WhatsApp tetap aman).',
    summaryEn:
      'Replaces selected sections completely with the imported bundle (WhatsApp session stays safe).',
    caution: true,
  },
];

export function validateMigrationPassphrase(
  passphrase: string,
  confirmPassphrase?: string,
  requireConfirm = false
): string | null {
  const raw = String(passphrase ?? '');
  if (raw.length < 8) {
    return 'Passphrase minimal 8 karakter agar enkripsi AES-256-GCM + scrypt aman.';
  }
  if (raw.length > 128) {
    return 'Passphrase maksimal 128 karakter.';
  }
  if (requireConfirm && raw !== String(confirmPassphrase ?? '')) {
    return 'Konfirmasi passphrase tidak sama. Pastikan kedua kolom identik.';
  }
  return null;
}

export function formatBytesLabel(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type MigrationUiErrorCategory =
  | 'FILE_READ_ERROR'
  | 'PERMISSION_ERROR'
  | 'CORRUPT_FILE'
  | 'UNSUPPORTED_FORMAT'
  | 'WRONG_PASSPHRASE'
  | 'STORAGE_APPLY_ERROR'
  | 'UNKNOWN';

export function classifyMigrationError(errOrCode: unknown): {
  category: MigrationUiErrorCategory;
  titleId: string;
  titleEn: string;
  message: string;
} {
  const errObj = errOrCode && typeof errOrCode === 'object' ? (errOrCode as { code?: unknown; message?: unknown }) : null;
  const code = typeof errObj?.code === 'string' ? errObj.code.toUpperCase() : '';
  const msg =
    errOrCode instanceof Error
      ? errOrCode.message
      : typeof errObj?.message === 'string'
        ? errObj.message
        : typeof errOrCode === 'string'
          ? errOrCode
          : 'Terjadi kesalahan saat memproses berkas migrasi.';
  const lower = msg.toLowerCase();

  if (code === 'PERMISSION_ERROR' || /izin|securityexception|content:\/\//i.test(lower)) {
    return {
      category: 'PERMISSION_ERROR',
      titleId: 'Izin Berkas Android Ditolak',
      titleEn: 'File Permission Error',
      message: msg,
    };
  }
  if (code === 'WRONG_PASSPHRASE' || code === 'INVALID_PASSPHRASE' || /passphrase salah|mendekripsi|decrypt/i.test(lower)) {
    return {
      category: 'WRONG_PASSPHRASE',
      titleId: 'Passphrase Salah atau Dekripsi Gagal',
      titleEn: 'Wrong Passphrase or Decryption Failed',
      message: msg,
    };
  }
  if (code === 'UNSUPPORTED_FORMAT' || /tidak didukung|bukan bundel migrasi|session\.enc|tidak dikenali/i.test(lower)) {
    return {
      category: 'UNSUPPORTED_FORMAT',
      titleId: 'Format Berkas Tidak Didukung',
      titleEn: 'Unsupported File Format',
      message: msg,
    };
  }
  if (code === 'CORRUPT_FILE' || code === 'EMPTY_FILE' || code === 'EMPTY_PAYLOAD' || /korup|bukan json|rusak|terpotong|kosong/i.test(lower)) {
    return {
      category: 'CORRUPT_FILE',
      titleId: 'Berkas Rusak atau Kosong',
      titleEn: 'Corrupt or Empty File',
      message: msg,
    };
  }
  if (code === 'APPLY_FAILED' || /rollback|menyimpan|gagal menerapkan/i.test(lower)) {
    return {
      category: 'STORAGE_APPLY_ERROR',
      titleId: 'Gagal Menyimpan Konfigurasi (Di-Rollback)',
      titleEn: 'Failed to Save Configuration (Rolled Back)',
      message: msg,
    };
  }
  if (code === 'FILE_READ_ERROR' || code === 'FILE_TOO_LARGE' || /gagal membaca berkas/i.test(lower)) {
    return {
      category: 'FILE_READ_ERROR',
      titleId: 'Gagal Membaca Berkas',
      titleEn: 'File Read Error',
      message: msg,
    };
  }
  return {
    category: 'UNKNOWN',
    titleId: 'Validasi / Impor Bermasalah',
    titleEn: 'Validation / Import Error',
    message: msg,
  };
}

export function extractMigrationEnvelopeFromText(rawText: string): {
  parsed: unknown;
  error: string | null;
  errorCode?: MigrationUiErrorCategory;
} {
  const cleaned = String(rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return {
      parsed: null,
      error: 'Pilih berkas migrasi atau tempel konten JSON terlebih dahulu.',
      errorCode: 'CORRUPT_FILE',
    };
  }
  try {
    let parsed = JSON.parse(cleaned) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        parsed: null,
        error: 'Struktur berkas tidak valid: isi berkas harus berupa objek JSON.',
        errorCode: 'CORRUPT_FILE',
      };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.envelope && typeof obj.envelope === 'object' && !Array.isArray(obj.envelope)) {
      parsed = obj.envelope;
    }
    return { parsed, error: null };
  } catch {
    return {
      parsed: null,
      error: 'Berkas bukan JSON valid (rusak atau terpotong). Pastikan Anda memilih file .cuyara.mig.enc atau .cuyara.enc yang utuh.',
      errorCode: 'CORRUPT_FILE',
    };
  }
}

export function requiresPassphraseForEnvelope(parsed: unknown): boolean {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return (
    obj.format === 'CUYARA_CORE_CONFIG_MIGRATION_V1' ||
    obj.format === 'CUYARA_CORE_WA_SESSION_TRANSFER_V1' ||
    obj.format === 'CUYARA_ENC_BACKUP_V1' ||
    typeof obj.ciphertextB64 === 'string'
  );
}

export function summarizePreviewSelection(
  report: ConfigMigrationPreviewReport,
  selectedSections: MigrationSectionId[]
): {
  selectedCount: number;
  incomingItemsTotal: number;
  matchingConflictsCount: number;
} {
  const activeSet = new Set(selectedSections);
  let incomingItemsTotal = 0;
  for (const sec of report.availableSections) {
    if (activeSet.has(sec.section)) {
      incomingItemsTotal += sec.incomingCount;
    }
  }
  const matchingConflictsCount = report.conflicts.filter((c) => activeSet.has(c.section)).length;
  return {
    selectedCount: selectedSections.length,
    incomingItemsTotal,
    matchingConflictsCount,
  };
}

export function getEssentialMigrationSections(): MigrationSectionId[] {
  return MIGRATION_SECTION_CATALOG.filter((item) => item.essential).map((item) => item.id);
}

export function getAllMigrationSections(): MigrationSectionId[] {
  return [...ALL_MIGRATION_SECTIONS];
}
