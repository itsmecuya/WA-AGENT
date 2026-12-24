import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import type {
  BotLanguage,
  ConfigMigrationApplySummary,
  ConfigMigrationExportResult,
  ConfigMigrationPreviewReport,
  FullMigrationExportResult,
  FullMigrationPreviewReport,
  FullMigrationRestoreResult,
  MigrationConflictStrategy,
  MigrationSectionId,
  WhatsAppSessionTransferExportResult,
  WhatsAppSessionTransferImportResult,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  classifyMigrationError,
  extractMigrationEnvelopeFromText,
  formatBytesLabel,
  getAllMigrationSections,
  getEssentialMigrationSections,
  MIGRATION_CONFLICT_STRATEGIES,
  MIGRATION_SECTION_CATALOG,
  requiresPassphraseForEnvelope,
  summarizePreviewSelection,
  validateMigrationPassphrase,
} from '../core/migrationHelpers';
import {
  exportNativeMigrationFile,
  hasNativeMigrationFileExporter,
  hasNativeMigrationFilePicker,
  pickNativeMigrationFile,
} from '../core/reliabilityBridge';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CoreActionButton,
  CoreCard,
  CoreErrorBanner,
  CoreSectionHeader,
  CoreStatTile,
  CoreStatusTag,
} from './CorePrimitives';

interface EncryptedConfigMigrationPanelProps {
  language?: BotLanguage;
  onSyncConfigState?: () => Promise<void> | void;
}

const MAX_MIGRATION_BYTES = 16 * 1024 * 1024;

export const EncryptedConfigMigrationPanel: React.FC<EncryptedConfigMigrationPanelProps> = ({
  language = 'id',
  onSyncConfigState,
}) => {
  const isId = language === 'id';
  const [subMode, setSubMode] = useState<'full' | 'export' | 'import' | 'session'>('full');
  const useNativePicker = hasNativeMigrationFilePicker();
  const useNativeExporter = hasNativeMigrationFileExporter();

  // Export config state
  const [exportSections, setExportSections] = useState<MigrationSectionId[]>(
    getAllMigrationSections()
  );
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportConfirmPassphrase, setExportConfirmPassphrase] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ConfigMigrationExportResult | null>(null);
  const [exportSaveNotice, setExportSaveNotice] = useState<string | null>(null);
  const [copiedBundle, setCopiedBundle] = useState(false);

  // Import config state
  const [rawImportText, setRawImportText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileSizeBytes, setUploadedFileSizeBytes] = useState<number | null>(null);
  const [pickingImportFile, setPickingImportFile] = useState(false);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [showImportPass, setShowImportPass] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [importErrorState, setImportErrorState] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [previewReport, setPreviewReport] = useState<ConfigMigrationPreviewReport | null>(null);
  const [selectedImportSections, setSelectedImportSections] = useState<MigrationSectionId[]>([]);
  const [conflictStrategy, setConflictStrategy] =
    useState<MigrationConflictStrategy>('SKIP_EXISTING');
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);
  const [applySummary, setApplySummary] = useState<ConfigMigrationApplySummary | null>(null);

  // Dedicated WhatsApp Session Transfer state (separate from config migration)
  const [sessionExportPass, setSessionExportPass] = useState('');
  const [sessionExportConfirmPass, setSessionExportConfirmPass] = useState('');
  const [showSessionExportPass, setShowSessionExportPass] = useState(false);
  const [sessionExportConfirmed, setSessionExportConfirmed] = useState(false);
  const [sessionExporting, setSessionExporting] = useState(false);
  const [sessionExportResult, setSessionExportResult] =
    useState<WhatsAppSessionTransferExportResult | null>(null);
  const [sessionExportError, setSessionExportError] = useState<string | null>(null);
  const [sessionSaveNotice, setSessionSaveNotice] = useState<string | null>(null);

  const [sessionImportText, setSessionImportText] = useState('');
  const [sessionFileName, setSessionFileName] = useState<string | null>(null);
  const [sessionFileSizeBytes, setSessionFileSizeBytes] = useState<number | null>(null);
  const [pickingSessionFile, setPickingSessionFile] = useState(false);
  const [sessionImportPass, setSessionImportPass] = useState('');
  const [showSessionImportPass, setShowSessionImportPass] = useState(false);
  const [sessionImportConfirmed, setSessionImportConfirmed] = useState(false);
  const [sessionImporting, setSessionImporting] = useState(false);
  const [sessionImportError, setSessionImportError] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [sessionImportResult, setSessionImportResult] =
    useState<WhatsAppSessionTransferImportResult | null>(null);

  // Unified Full Migration state (.cuyara.full.enc: multi-bot config + WA sessions)
  const [fullExportPass, setFullExportPass] = useState('');
  const [fullExportConfirmPass, setFullExportConfirmPass] = useState('');
  const [fullExportConfirmed, setFullExportConfirmed] = useState(false);
  const [fullExporting, setFullExporting] = useState(false);
  const [fullExportError, setFullExportError] = useState<string | null>(null);
  const [fullExportResult, setFullExportResult] = useState<FullMigrationExportResult | null>(null);
  const [fullSaveNotice, setFullSaveNotice] = useState<string | null>(null);

  const [fullImportText, setFullImportText] = useState('');
  const [fullFileName, setFullFileName] = useState<string | null>(null);
  const [fullFileSizeBytes, setFullFileSizeBytes] = useState<number | null>(null);
  const [pickingFullFile, setPickingFullFile] = useState(false);
  const [fullImportPass, setFullImportPass] = useState('');
  const [fullImportConfirmed, setFullImportConfirmed] = useState(false);
  const [fullPreviewing, setFullPreviewing] = useState(false);
  const [fullImporting, setFullImporting] = useState(false);
  const [fullImportError, setFullImportError] = useState<{ title: string; message: string } | null>(
    null
  );
  const [fullPreviewReport, setFullPreviewReport] = useState<FullMigrationPreviewReport | null>(null);
  const [fullRestoreResult, setFullRestoreResult] = useState<FullMigrationRestoreResult | null>(null);

  const toggleExportSection = (id: MigrationSectionId) => {
    setExportSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleImportSection = (id: MigrationSectionId) => {
    setSelectedImportSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const triggerWebJsonDownload = (fileName: string, json: string) => {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const saveExportFile = async (
    fileName: string,
    json: string,
    onNotice: (msg: string | null) => void,
    onErr: (msg: string | null) => void
  ) => {
    onNotice(null);
    if (useNativeExporter) {
      const saved = await exportNativeMigrationFile(fileName, json);
      if (saved.ok) {
        onNotice(
          isId
            ? `Berkas disimpan ke penyimpanan Android: ${saved.fileName || fileName} (${formatBytesLabel(saved.sizeBytes ?? json.length)}).`
            : `Saved to Android storage: ${saved.fileName || fileName}.`
        );
        return;
      }
      if (saved.cancelled) {
        onNotice(
          isId
            ? 'Penyimpanan lewat pemilih Android dibatalkan. Gunakan tombol Unduh Ulang atau Salin JSON jika diperlukan.'
            : 'Android Save dialog was cancelled.'
        );
        return;
      }
      onErr(
        saved.errorMessage ||
          (isId
            ? 'Gagal menyimpan berkas via Android Storage Access Framework.'
            : 'Failed to save file via Android SAF.')
      );
      return;
    }
    triggerWebJsonDownload(fileName, json);
    onNotice(isId ? `Unduhan dimulai untuk ${fileName}.` : `Download started for ${fileName}.`);
  };

  const handleDownloadJson = (result: ConfigMigrationExportResult) => {
    const json = JSON.stringify(result.envelope, null, 2);
    void saveExportFile(result.fileName, json, setExportSaveNotice, setExportError);
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportError(null);
    setExportSaveNotice(null);
    if (exportSections.length === 0) {
      setExportError(
        isId ? 'Pilih minimal 1 bagian konfigurasi untuk diekspor.' : 'Select at least 1 section.'
      );
      return;
    }
    const passErr = validateMigrationPassphrase(exportPassphrase, exportConfirmPassphrase, true);
    if (passErr) {
      setExportError(passErr);
      return;
    }
    setExporting(true);
    try {
      const res = await controlApiClient.exportConfigMigration(exportPassphrase, exportSections);
      setExportResult(res);
      setExportPassphrase('');
      setExportConfirmPassphrase('');
      await saveExportFile(
        res.fileName,
        JSON.stringify(res.envelope, null, 2),
        setExportSaveNotice,
        setExportError
      );
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal mengekspor bundel migrasi terenkripsi.'
            : 'Failed to export encrypted migration bundle.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyExportedEnvelope = async () => {
    if (!exportResult) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(exportResult.envelope, null, 2));
      setCopiedBundle(true);
      window.setTimeout(() => setCopiedBundle(false), 2200);
    } catch {
      setExportError('Clipboard tidak tersedia. Gunakan tombol Simpan / Unduh Ulang.');
    }
  };

  const canShareBundle =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShareExportedBundle = async () => {
    if (!exportResult || !canShareBundle) return;
    const json = JSON.stringify(exportResult.envelope, null, 2);
    try {
      const file = new File([json], exportResult.fileName, { type: 'application/json' });
      const navWithFiles = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (navWithFiles.canShare?.({ files: [file] })) {
        await navigator.share({
          title: exportResult.fileName,
          files: [file],
        });
      } else {
        await navigator.share({
          title: exportResult.fileName,
          text: json,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setExportError(
        isId
          ? 'Berbagi berkas tidak didukung pada browser/WebView ini. Gunakan Simpan Berkas atau Salin JSON.'
          : 'Native share is unavailable here. Use Save File or Copy JSON.'
      );
    }
  };

  const applySelectedFileContent = (
    fileName: string,
    sizeBytes: number | null,
    contentText: string
  ) => {
    setUploadedFileName(fileName);
    setUploadedFileSizeBytes(sizeBytes);
    setRawImportText(contentText);
    setImportErrorState(null);
    setPreviewReport(null);
    setApplySummary(null);
  };

  const handlePickNativeImportFile = async () => {
    setPickingImportFile(true);
    setImportErrorState(null);
    try {
      const res = await pickNativeMigrationFile();
      if (res.cancelled) return;
      if (!res.ok || typeof res.contentText !== 'string') {
        const classified = classifyMigrationError({
          code: res.errorCode || 'FILE_READ_ERROR',
          message:
            res.errorMessage ||
            (isId
              ? 'Gagal membaca berkas migrasi dari pemilih Android.'
              : 'Failed to read selected file from Android storage.'),
        });
        setImportErrorState({
          title: isId ? classified.titleId : classified.titleEn,
          message: classified.message,
        });
        return;
      }
      applySelectedFileContent(
        res.fileName || 'migration.cuyara.mig.enc',
        typeof res.sizeBytes === 'number' ? res.sizeBytes : res.contentText.length,
        res.contentText
      );
    } finally {
      setPickingImportFile(false);
    }
  };

  const handleImportFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErrorState(null);
    setPreviewReport(null);
    setApplySummary(null);
    if (file.size === 0) {
      setUploadedFileName(file.name);
      setUploadedFileSizeBytes(0);
      setImportErrorState({
        title: isId ? 'Berkas Rusak atau Kosong' : 'Corrupt or Empty File',
        message: isId ? 'Berkas yang dipilih berukuran 0 byte.' : 'Selected file is empty (0 bytes).',
      });
      return;
    }
    if (file.size > MAX_MIGRATION_BYTES) {
      setImportErrorState({
        title: isId ? 'Berkas Terlalu Besar' : 'File Too Large',
        message: isId
          ? `Ukuran berkas melebihi batas 16 MB (${formatBytesLabel(file.size)}).`
          : `File exceeds 16 MB limit (${formatBytesLabel(file.size)}).`,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applySelectedFileContent(file.name, file.size, reader.result);
      } else {
        setImportErrorState({
          title: isId ? 'Gagal Membaca Berkas' : 'File Read Error',
          message: isId ? 'Konten berkas tidak dapat didekode sebagai teks JSON.' : 'File is not readable UTF-8 text.',
        });
      }
    };
    reader.onerror = () => {
      setImportErrorState({
        title: isId ? 'Gagal Membaca Berkas' : 'File Read Error',
        message: isId
          ? 'Gagal membaca berkas yang dipilih dari penyimpanan.'
          : 'Failed to read selected file from storage.',
      });
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handlePreviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportErrorState(null);
    setApplySummary(null);
    const { parsed, error, errorCode } = extractMigrationEnvelopeFromText(rawImportText);
    if (error || !parsed) {
      const classified = classifyMigrationError({ code: errorCode || 'CORRUPT_FILE', message: error });
      setImportErrorState({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
      return;
    }
    if (requiresPassphraseForEnvelope(parsed) && importPassphrase.length < 8) {
      setImportErrorState({
        title: isId ? 'Passphrase Diperlukan' : 'Passphrase Required',
        message: isId
          ? 'Berkas migrasi terenkripsi memerlukan passphrase dekripsi (minimal 8 karakter).'
          : 'Encrypted bundle requires decryption passphrase (minimum 8 characters).',
      });
      return;
    }
    setPreviewing(true);
    try {
      // Preserve exact passphrase bytes/spaces — never trim user passphrase.
      const report = await controlApiClient.previewConfigMigration(
        parsed,
        importPassphrase.length > 0 ? importPassphrase : undefined
      );
      setPreviewReport(report);
      setSelectedImportSections(report.availableSections.map((s) => s.section));
    } catch (err) {
      setPreviewReport(null);
      const classified = classifyMigrationError(err);
      setImportErrorState({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
    } finally {
      setPreviewing(false);
    }
  };

  const handleConfirmApply = async () => {
    if (!previewReport) return;
    const { parsed, error, errorCode } = extractMigrationEnvelopeFromText(rawImportText);
    if (error || !parsed) {
      const classified = classifyMigrationError({ code: errorCode || 'CORRUPT_FILE', message: error });
      setImportErrorState({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
      setConfirmApplyOpen(false);
      return;
    }
    setApplying(true);
    setImportErrorState(null);
    try {
      const summary = await controlApiClient.importConfigMigration({
        envelopeOrPayload: parsed,
        passphrase: importPassphrase.length > 0 ? importPassphrase : undefined,
        conflictStrategy,
        selectedSections: selectedImportSections,
      });
      setApplySummary(summary);
      setConfirmApplyOpen(false);
      setImportPassphrase('');
      if (onSyncConfigState) {
        await onSyncConfigState();
      }
    } catch (err) {
      setConfirmApplyOpen(false);
      const classified = classifyMigrationError(err);
      setImportErrorState({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
    } finally {
      setApplying(false);
    }
  };

  // --- Dedicated Session Transfer Handlers ---
  const handleSessionExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSessionExportError(null);
    setSessionSaveNotice(null);
    if (!sessionExportConfirmed) {
      setSessionExportError(
        isId
          ? 'Centang persetujuan eksplisit pemilik sebelum mengekspor berkas sesi WhatsApp.'
          : 'Confirm owner consent checkbox before exporting WhatsApp session.'
      );
      return;
    }
    const passErr = validateMigrationPassphrase(sessionExportPass, sessionExportConfirmPass, true);
    if (passErr) {
      setSessionExportError(passErr);
      return;
    }
    setSessionExporting(true);
    try {
      const res = await controlApiClient.exportSessionTransfer({
        passphrase: sessionExportPass,
        ownerConfirmedTransfer: true,
      });
      setSessionExportResult(res);
      setSessionExportPass('');
      setSessionExportConfirmPass('');
      await saveExportFile(
        res.fileName,
        JSON.stringify(res.envelope, null, 2),
        setSessionSaveNotice,
        setSessionExportError
      );
    } catch (err) {
      setSessionExportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal mengekspor bundel transfer sesi WhatsApp.'
            : 'Failed to export WhatsApp session transfer bundle.'
      );
    } finally {
      setSessionExporting(false);
    }
  };

  const handlePickNativeSessionFile = async () => {
    setPickingSessionFile(true);
    setSessionImportError(null);
    try {
      const res = await pickNativeMigrationFile();
      if (res.cancelled) return;
      if (!res.ok || typeof res.contentText !== 'string') {
        const classified = classifyMigrationError({
          code: res.errorCode || 'FILE_READ_ERROR',
          message: res.errorMessage || 'Gagal membaca berkas transfer sesi.',
        });
        setSessionImportError({
          title: isId ? classified.titleId : classified.titleEn,
          message: classified.message,
        });
        return;
      }
      setSessionFileName(res.fileName || 'session.cuyara.session.enc');
      setSessionFileSizeBytes(
        typeof res.sizeBytes === 'number' ? res.sizeBytes : res.contentText.length
      );
      setSessionImportText(res.contentText);
      setSessionImportResult(null);
    } finally {
      setPickingSessionFile(false);
    }
  };

  const handleSessionFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSessionImportError(null);
    setSessionImportResult(null);
    if (file.size === 0) {
      setSessionFileName(file.name);
      setSessionFileSizeBytes(0);
      setSessionImportError({
        title: isId ? 'Berkas Rusak atau Kosong' : 'Corrupt or Empty File',
        message: isId ? 'Berkas sesi yang dipilih berukuran 0 byte.' : 'Selected session file is empty (0 bytes).',
      });
      return;
    }
    if (file.size > MAX_MIGRATION_BYTES) {
      setSessionImportError({
        title: isId ? 'Berkas Terlalu Besar' : 'File Too Large',
        message: isId
          ? `Ukuran berkas sesi melebihi batas 16 MB (${formatBytesLabel(file.size)}).`
          : `Session file exceeds 16 MB limit (${formatBytesLabel(file.size)}).`,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSessionFileName(file.name);
        setSessionFileSizeBytes(file.size);
        setSessionImportText(reader.result);
      }
    };
    reader.onerror = () => {
      setSessionImportError({
        title: isId ? 'Gagal Membaca Berkas' : 'File Read Error',
        message: isId ? 'Gagal membaca berkas sesi yang dipilih.' : 'Failed to read selected session file.',
      });
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleSessionImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSessionImportError(null);
    setSessionImportResult(null);
    if (!sessionImportConfirmed) {
      setSessionImportError({
        title: isId ? 'Konfirmasi Pemilik Diperlukan' : 'Owner Confirmation Required',
        message: isId
          ? 'Centang pernyataan konfirmasi pemilik bahwa sesi akan dipindahkan ke perangkat ini dan berisiko re-pairing bila ditolak server WhatsApp.'
          : 'Confirm owner transfer acknowledgement before importing WhatsApp session.',
      });
      return;
    }
    const { parsed, error, errorCode } = extractMigrationEnvelopeFromText(sessionImportText);
    if (error || !parsed) {
      const classified = classifyMigrationError({ code: errorCode || 'CORRUPT_FILE', message: error });
      setSessionImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
      return;
    }
    if (sessionImportPass.length < 8) {
      setSessionImportError({
        title: isId ? 'Passphrase Diperlukan' : 'Passphrase Required',
        message: isId
          ? 'Passphrase transfer sesi minimal 8 karakter.'
          : 'Session transfer passphrase must be at least 8 characters.',
      });
      return;
    }
    setSessionImporting(true);
    try {
      const res = await controlApiClient.importSessionTransfer({
        envelope: parsed,
        passphrase: sessionImportPass,
        ownerConfirmedTransfer: true,
      });
      setSessionImportResult(res);
      setSessionImportPass('');
      if (onSyncConfigState) {
        await onSyncConfigState();
      }
    } catch (err) {
      const classified = classifyMigrationError(err);
      setSessionImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
    } finally {
      setSessionImporting(false);
    }
  };

  const handleFullExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFullExportError(null);
    setFullSaveNotice(null);
    if (!fullExportConfirmed) {
      setFullExportError(
        isId
          ? 'Centang konfirmasi pemilik sebelum mengekspor arsip migrasi penuh.'
          : 'Confirm owner consent before exporting full migration archive.'
      );
      return;
    }
    const passErr = validateMigrationPassphrase(fullExportPass, fullExportConfirmPass, true);
    if (passErr) {
      setFullExportError(passErr);
      return;
    }
    setFullExporting(true);
    try {
      const res = await controlApiClient.exportFullMigration({
        passphrase: fullExportPass,
        ownerConfirmed: true,
      });
      setFullExportResult(res);
      setFullExportPass('');
      setFullExportConfirmPass('');
      await saveExportFile(
        res.fileName,
        JSON.stringify(res.envelope, null, 2),
        setFullSaveNotice,
        setFullExportError
      );
    } catch (err) {
      setFullExportError(
        err instanceof Error ? err.message : 'Gagal mengekspor arsip migrasi penuh.'
      );
    } finally {
      setFullExporting(false);
    }
  };

  const handlePickNativeFullFile = async () => {
    setPickingFullFile(true);
    setFullImportError(null);
    try {
      const res = await pickNativeMigrationFile();
      if (res.cancelled) return;
      if (!res.ok || typeof res.contentText !== 'string') {
        const classified = classifyMigrationError({
          code: res.errorCode || 'FILE_READ_ERROR',
          message: res.errorMessage || 'Gagal membaca berkas migrasi penuh.',
        });
        setFullImportError({
          title: isId ? classified.titleId : classified.titleEn,
          message: classified.message,
        });
        return;
      }
      setFullFileName(res.fileName || 'backup.cuyara.full.enc');
      setFullFileSizeBytes(
        typeof res.sizeBytes === 'number' ? res.sizeBytes : res.contentText.length
      );
      setFullImportText(res.contentText);
      setFullPreviewReport(null);
      setFullRestoreResult(null);
    } finally {
      setPickingFullFile(false);
    }
  };

  const handleFullFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFullImportError(null);
    setFullPreviewReport(null);
    setFullRestoreResult(null);
    if (file.size === 0) {
      setFullImportError({
        title: isId ? 'Berkas Kosong' : 'Empty File',
        message: isId ? 'Berkas berukuran 0 byte.' : 'Selected file is empty (0 bytes).',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFullFileName(file.name);
        setFullFileSizeBytes(file.size);
        setFullImportText(reader.result);
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleFullPreview = async () => {
    setFullImportError(null);
    setFullRestoreResult(null);
    if (!fullImportConfirmed) {
      setFullImportError({
        title: isId ? 'Konfirmasi Diperlukan' : 'Confirmation Required',
        message: isId
          ? 'Centang pernyataan konfirmasi pemilik terlebih dahulu.'
          : 'Confirm owner acknowledgement first.',
      });
      return;
    }
    const { parsed, error, errorCode } = extractMigrationEnvelopeFromText(fullImportText);
    if (error || !parsed) {
      const classified = classifyMigrationError({ code: errorCode || 'CORRUPT_FILE', message: error });
      setFullImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
      return;
    }
    if (fullImportPass.length < 8) {
      setFullImportError({
        title: isId ? 'Passphrase Diperlukan' : 'Passphrase Required',
        message: isId ? 'Passphrase minimal 8 karakter.' : 'Passphrase must be at least 8 characters.',
      });
      return;
    }
    setFullPreviewing(true);
    try {
      const report = await controlApiClient.previewFullMigration({
        envelope: parsed,
        passphrase: fullImportPass,
        ownerConfirmed: true,
      });
      setFullPreviewReport(report);
    } catch (err) {
      const classified = classifyMigrationError(err);
      setFullImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
    } finally {
      setFullPreviewing(false);
    }
  };

  const handleFullImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFullImportError(null);
    if (!fullImportConfirmed) {
      setFullImportError({
        title: isId ? 'Konfirmasi Diperlukan' : 'Confirmation Required',
        message: isId
          ? 'Centang pernyataan konfirmasi pemilik terlebih dahulu.'
          : 'Confirm owner acknowledgement first.',
      });
      return;
    }
    const { parsed, error, errorCode } = extractMigrationEnvelopeFromText(fullImportText);
    if (error || !parsed) {
      const classified = classifyMigrationError({ code: errorCode || 'CORRUPT_FILE', message: error });
      setFullImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
      return;
    }
    if (fullImportPass.length < 8) {
      setFullImportError({
        title: isId ? 'Passphrase Diperlukan' : 'Passphrase Required',
        message: isId ? 'Passphrase minimal 8 karakter.' : 'Passphrase must be at least 8 characters.',
      });
      return;
    }
    setFullImporting(true);
    try {
      const res = await controlApiClient.importFullMigration({
        envelope: parsed,
        passphrase: fullImportPass,
        ownerConfirmed: true,
        autoReconnect: true,
      });
      setFullRestoreResult(res);
      setFullImportPass('');
      if (onSyncConfigState) {
        await onSyncConfigState();
      }
    } catch (err) {
      const classified = classifyMigrationError(err);
      setFullImportError({
        title: isId ? classified.titleId : classified.titleEn,
        message: classified.message,
      });
    } finally {
      setFullImporting(false);
    }
  };

  const previewSummary = useMemo(() => {
    if (!previewReport) return null;
    return summarizePreviewSelection(previewReport, selectedImportSections);
  }, [previewReport, selectedImportSections]);

  // Visual 4-step import tracker
  const importSteps = [
    {
      step: 1,
      label: isId ? '1. File Dibaca' : '1. File Read',
      done: Boolean(rawImportText.trim()),
      active: !rawImportText.trim(),
    },
    {
      step: 2,
      label: isId ? '2. Dekripsi' : '2. Decrypt',
      done: Boolean(previewReport),
      active: Boolean(rawImportText.trim()) && !previewReport,
    },
    {
      step: 3,
      label: isId ? '3. Preview Konflik' : '3. Preview',
      done: Boolean(previewReport),
      active: Boolean(previewReport) && !applySummary,
    },
    {
      step: 4,
      label: isId ? '4. Terapkan & Simpan' : '4. Apply & Save',
      done: Boolean(applySummary),
      active: applying,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Security & Isolation Guarantee */}
      <CoreCard>
        <CoreSectionHeader
          title={
            isId
              ? 'Migrasi Konfigurasi & Transfer Sesi (WA AGENT)'
              : 'Encrypted Migration & Session Transfer'
          }
          subtitle={
            isId
              ? 'Pindahkan pengaturan bot secara terpisah dari transfer sesi WhatsApp. Konfigurasi memakai enkripsi AES-256-GCM + scrypt dan mendukung format Core maupun impor satu arah dari Lite.'
              : 'Migrate bot settings separately from WhatsApp companion session transfer using AES-256-GCM + scrypt.'
          }
          action={
            <CoreStatusTag
              tone="emerald"
              icon={<Lock className="h-3.5 w-3.5 shrink-0" />}
              label="AES-256-GCM · Terpisah"
            />
          }
        />

        <div className="mt-4 rounded-xl border border-[var(--md-primary)]/30 bg-[var(--md-primary-container)]/8 p-3.5 text-xs text-[var(--md-on-surface)] flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-[var(--md-primary)]">
              {isId
                ? 'Pemisahan Tegas: Migrasi Konfigurasi ≠ Transfer Sesi WhatsApp'
                : 'Strict Separation: Config Migration ≠ WhatsApp Session Transfer'}
            </p>
            <p className="leading-relaxed text-[var(--md-on-surface-variant)]">
              {isId
                ? 'Bundel .cuyara.mig.enc TIDAK PERNAH berisi sesi WhatsApp (auth_info_baileys), token lokal, hash PIN Owner, atau API key. Untuk pindah HP tanpa pairing ulang (jika diizinkan protokol WhatsApp), gunakan tab khusus Transfer Sesi WhatsApp (.cuyara.session.enc) yang terenkripsi terpisah.'
                : '.cuyara.mig.enc bundles NEVER include WhatsApp auth sessions, local tokens, Owner PIN hashes, or API keys. Use the dedicated WhatsApp Session Transfer tab (.cuyara.session.enc) when explicitly moving phones.'}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 flex flex-wrap gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs w-fit">
          <button
            type="button"
            onClick={() => setSubMode('full')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'full'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Migrasi Penuh (Sesi + Konfig)' : 'Full Migration (Session + Config)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('export')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'export'
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Ekspor Konfigurasi' : 'Export Configuration'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('import')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'import'
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Impor Konfigurasi' : 'Import Configuration'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('session')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'session'
                ? 'bg-[#F59E0B] text-[#271502]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Transfer Sesi WhatsApp' : 'WhatsApp Session Transfer'}</span>
          </button>
        </div>
      </CoreCard>

      {/* FULL MIGRATION FLOW (MULTI-BOT CONFIG + WHATSAPP SESSIONS) */}
      {subMode === 'full' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CoreCard>
            <CoreSectionHeader
              title={isId ? 'Ekspor Penuh (.cuyara.full.enc)' : 'Full Export (.cuyara.full.enc)'}
              subtitle={
                isId
                  ? 'Ekspor konfigurasi global, seluruh bot, fitur masing-masing bot, dan sesi WhatsApp multi-device dalam satu arsip terenkripsi AES-256-GCM + gzip.'
                  : 'Export global config, all bots, per-bot features, and WhatsApp sessions in one encrypted archive.'
              }
            />
            <form onSubmit={handleFullExportSubmit} className="mt-4 space-y-4">
              <label className="flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={fullExportConfirmed}
                  onChange={(e) => setFullExportConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-black/[0.14] dark:border-white/[0.14]"
                />
                <span>
                  {isId
                    ? 'Saya pemilik akun dan memahami arsip ini berisi sesi WhatsApp aktif + konfigurasi penuh (tidak menyertakan cache, log, atau Android Keystore).'
                    : 'I am the owner and understand this archive includes active WhatsApp sessions and full configs.'}
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--md-on-surface)]">
                    {isId ? 'Passphrase Enkripsi' : 'Encryption Passphrase'}
                  </label>
                  <input
                    type="password"
                    value={fullExportPass}
                    onChange={(e) => setFullExportPass(e.target.value)}
                    placeholder={isId ? 'Minimal 8 karakter...' : 'At least 8 characters...'}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--md-on-surface)]">
                    {isId ? 'Konfirmasi Passphrase' : 'Confirm Passphrase'}
                  </label>
                  <input
                    type="password"
                    value={fullExportConfirmPass}
                    onChange={(e) => setFullExportConfirmPass(e.target.value)}
                    placeholder={isId ? 'Ulangi passphrase...' : 'Repeat passphrase...'}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                  />
                </div>
              </div>

              {fullExportError && (
                <CoreErrorBanner
                  title={isId ? 'Ekspor Penuh Gagal' : 'Full Export Failed'}
                  message={fullExportError}
                />
              )}
              {fullSaveNotice && (
                <div className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#065F46] dark:text-[#34D399]">
                  {fullSaveNotice}
                </div>
              )}
              {fullExportResult && (
                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface-variant)] space-y-1">
                  <p className="font-semibold text-[var(--md-on-surface)]">{fullExportResult.fileName}</p>
                  <p>
                    {isId
                      ? `${fullExportResult.botCount} bot · ${fullExportResult.sessionsIncludedCount} sesi WhatsApp termasuk`
                      : `${fullExportResult.botCount} bots · ${fullExportResult.sessionsIncludedCount} WhatsApp sessions included`}
                  </p>
                </div>
              )}

              <CoreActionButton
                type="submit"
                disabled={fullExporting}
                variant="primary"
                icon={<Download className="h-4 w-4" />}
              >
                {fullExporting
                  ? isId
                    ? 'Mengenkripsi & Menyimpan...'
                    : 'Encrypting & Saving...'
                  : isId
                    ? 'Ekspor & Simpan ke Perangkat'
                    : 'Export & Save to Device'}
              </CoreActionButton>
            </form>
          </CoreCard>

          <CoreCard>
            <CoreSectionHeader
              title={isId ? 'Impor Penuh & Pulihkan Sesi' : 'Full Import & Restore'}
              subtitle={
                isId
                  ? 'Validasi integritas, preview isi arsip, lalu pulihkan secara atomik (rollback otomatis jika gagal).'
                  : 'Verify integrity, preview archive, then restore atomically with automatic rollback.'
              }
            />
            <form onSubmit={handleFullImportSubmit} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {useNativePicker ? (
                  <CoreActionButton
                    type="button"
                    variant="secondary"
                    disabled={pickingFullFile}
                    onClick={handlePickNativeFullFile}
                    icon={<Upload className="h-4 w-4" />}
                  >
                    {pickingFullFile
                      ? isId
                        ? 'Membuka Pemilih Android...'
                        : 'Opening Android Picker...'
                      : isId
                        ? 'Pilih Berkas (.cuyara.full.enc)'
                        : 'Choose File (.cuyara.full.enc)'}
                  </CoreActionButton>
                ) : (
                  <input
                    type="file"
                    accept=".enc,.json,application/json,application/octet-stream"
                    onChange={handleFullFileSelected}
                    className="text-xs text-[var(--md-on-surface)]"
                  />
                )}
                {fullFileName && (
                  <span className="text-xs text-[var(--md-primary)] font-mono">
                    {fullFileName}
                    {fullFileSizeBytes != null ? ` (${formatBytesLabel(fullFileSizeBytes)})` : ''}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--md-on-surface)]">
                  {isId ? 'Passphrase Arsip' : 'Archive Passphrase'}
                </label>
                <input
                  type="password"
                  value={fullImportPass}
                  onChange={(e) => setFullImportPass(e.target.value)}
                  placeholder={isId ? 'Masukkan passphrase arsip...' : 'Enter archive passphrase...'}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={fullImportConfirmed}
                  onChange={(e) => setFullImportConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-black/[0.14] dark:border-white/[0.14]"
                />
                <span>
                  {isId
                    ? 'Saya menyetujui pemulihan penuh konfigurasi dan sesi WhatsApp secara atomik (sesi aktif saat ini tidak akan dirusak jika passphrase salah/berkas korup).'
                    : 'I approve atomic full restore of configuration and WhatsApp sessions.'}
                </span>
              </label>

              {fullImportError && (
                <CoreErrorBanner
                  title={fullImportError.title}
                  message={fullImportError.message}
                />
              )}

              {fullPreviewReport && (
                <div className="rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/8 p-3 text-xs text-[var(--md-on-surface)] space-y-1.5">
                  <p className="font-semibold text-[var(--md-primary)]">
                    {isId ? 'Pratinjau Arsip Tervalidasi' : 'Validated Archive Preview'} (v
                    {fullPreviewReport.schemaVersion})
                  </p>
                  <p>
                    App {fullPreviewReport.appVersion} · Baileys {fullPreviewReport.baileysVersion} ·{' '}
                    {fullPreviewReport.botCount} bot ({fullPreviewReport.sessionsIncludedCount} sesi WA)
                  </p>
                  <ul className="space-y-1 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    {fullPreviewReport.bots.map((b) => (
                      <li key={b.botId}>
                        • {b.botId} ({b.label}) —{' '}
                        {b.hasSession
                          ? `WA=${b.meIdMasked ?? 'masked'}, keys=${b.keyFilesCount}`
                          : 'tanpa sesi'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {fullRestoreResult && (
                <div className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-xs text-[#065F46] dark:text-[#34D399] space-y-1.5">
                  <p className="font-semibold">
                    {isId
                      ? `Restore Selesai: ${fullRestoreResult.restoredBotsCount} bot, ${fullRestoreResult.restoredSessionsCount} sesi dipulihkan`
                      : `Restore Complete: ${fullRestoreResult.restoredBotsCount} bots, ${fullRestoreResult.restoredSessionsCount} sessions`}
                  </p>
                  <ul className="space-y-1 font-mono text-[11px]">
                    {fullRestoreResult.botStatuses.map((st) => (
                      <li key={st.botId}>
                        • {st.botId}: status={st.connectionState}
                        {st.meIdMasked ? ` (${st.meIdMasked})` : ''}
                        {st.error ? ` · err=${st.error}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <CoreActionButton
                  type="button"
                  variant="secondary"
                  disabled={fullPreviewing || !fullImportText.trim()}
                  onClick={handleFullPreview}
                  icon={<FileCheck2 className="h-4 w-4" />}
                >
                  {fullPreviewing
                    ? isId
                      ? 'Memvalidasi...'
                      : 'Validating...'
                    : isId
                      ? 'Validasi & Pratinjau'
                      : 'Validate & Preview'}
                </CoreActionButton>
                <CoreActionButton
                  type="submit"
                  variant="primary"
                  disabled={fullImporting || !fullImportText.trim()}
                  icon={<ShieldCheck className="h-4 w-4" />}
                >
                  {fullImporting
                    ? isId
                      ? 'Memulihkan Atomik...'
                      : 'Restoring...'
                    : isId
                      ? 'Pulihkan & Sambungkan Ulang'
                      : 'Restore & Reconnect'}
                </CoreActionButton>
              </div>
            </form>
          </CoreCard>
        </div>
      )}

      {/* EXPORT FLOW */}
      {subMode === 'export' && (
        <CoreCard>
          <form onSubmit={(e) => void handleExportSubmit(e)} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {isId
                    ? '1. Pilih Bagian Konfigurasi Yang Akan Diekspor'
                    : '1. Select Sections to Export'}
                </h3>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {exportSections.length} / {MIGRATION_SECTION_CATALOG.length}{' '}
                  {isId ? 'bagian dipilih' : 'sections selected'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections(getEssentialMigrationSections())}
                >
                  {isId ? 'Konfigurasi Inti' : 'Essentials'}
                </CoreActionButton>
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections(getAllMigrationSections())}
                >
                  {isId ? 'Pilih Semua' : 'Select All'}
                </CoreActionButton>
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections([])}
                >
                  {isId ? 'Kosongkan' : 'Clear'}
                </CoreActionButton>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {MIGRATION_SECTION_CATALOG.map((item) => {
                const checked = exportSections.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                      checked
                        ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/8'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 hover:border-black/[0.14] dark:hover:border-white/[0.14]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExportSection(item.id)}
                      className="mt-0.5 accent-[var(--md-primary)]"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-xs font-semibold text-[var(--md-on-surface)]">
                        {isId ? item.labelId : item.labelEn}
                      </span>
                      <span className="block text-[11px] leading-snug text-[var(--md-on-surface-variant)]">
                        {isId ? item.descriptionId : item.descriptionEn}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {isId
                    ? '2. Tetapkan Passphrase Enkripsi (Minimal 8 Karakter)'
                    : '2. Set Encryption Passphrase (Min 8 Characters)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowExportPass((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  {showExportPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showExportPass ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cuyara-mig-export-pass"
                    className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                  >
                    Passphrase Enkripsi
                  </label>
                  <input
                    id="cuyara-mig-export-pass"
                    type={showExportPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={exportPassphrase}
                    onChange={(e) => setExportPassphrase(e.target.value)}
                    placeholder="Minimal 8 karakter unik"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cuyara-mig-export-confirm"
                    className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                  >
                    Ulangi Passphrase
                  </label>
                  <input
                    id="cuyara-mig-export-confirm"
                    type={showExportPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={exportConfirmPassphrase}
                    onChange={(e) => setExportConfirmPassphrase(e.target.value)}
                    placeholder="Ketik ulang passphrase"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
              </div>

              {exportError ? (
                <CoreErrorBanner
                  title={isId ? 'Ekspor Gagal Divalidasi' : 'Export Validation Error'}
                  message={exportError}
                />
              ) : null}

              {exportResult ? (
                <div className="rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--md-primary)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {isId
                          ? 'Bundel Terenkripsi Berhasil Dibuat:'
                          : 'Encrypted Bundle Created:'}{' '}
                        <span className="font-mono">{exportResult.fileName}</span>
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                      {exportResult.envelope.format}
                    </span>
                  </div>
                  {exportSaveNotice ? (
                    <p className="text-[11px] text-[var(--md-on-surface)]">{exportSaveNotice}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <CoreActionButton
                      size="sm"
                      variant="primary"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => handleDownloadJson(exportResult)}
                    >
                      {useNativeExporter
                        ? isId
                          ? 'Simpan Berkas via Android'
                          : 'Save via Android'
                        : isId
                          ? 'Unduh Ulang Berkas'
                          : 'Download Again'}
                    </CoreActionButton>
                    <CoreActionButton
                      size="sm"
                      variant="secondary"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() => void handleCopyExportedEnvelope()}
                    >
                      {copiedBundle ? 'Tersalin!' : isId ? 'Salin JSON Amplop' : 'Copy Envelope JSON'}
                    </CoreActionButton>
                    {canShareBundle ? (
                      <CoreActionButton
                        size="sm"
                        variant="telemetry"
                        icon={<Share2 className="h-3.5 w-3.5" />}
                        onClick={() => void handleShareExportedBundle()}
                      >
                        {isId ? 'Bagikan Berkas' : 'Share File'}
                      </CoreActionButton>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex justify-end">
                <CoreActionButton
                  type="submit"
                  variant="primary"
                  loading={exporting}
                  icon={<Download className="h-4 w-4" />}
                >
                  {isId
                    ? 'Ekspor & Simpan Bundel (.cuyara.mig.enc)'
                    : 'Export & Save Bundle (.cuyara.mig.enc)'}
                </CoreActionButton>
              </div>
            </div>
          </form>
        </CoreCard>
      )}

      {/* IMPORT & PREVIEW FLOW */}
      {subMode === 'import' && (
        <div className="space-y-5">
          {/* 4-Stage Pipeline Indicator */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {importSteps.map((step) => (
              <div
                key={step.step}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                  step.done
                    ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                    : step.active
                      ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 text-[var(--md-on-surface-muted)]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{step.label}</span>
              </div>
            ))}
          </div>

          <CoreCard>
            <form onSubmit={(e) => void handlePreviewSubmit(e)} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                    {isId
                      ? '1. Muat Berkas Migrasi (.cuyara.mig.enc / .cuyara.enc)'
                      : '1. Load Migration Bundle (.cuyara.mig.enc / .cuyara.enc)'}
                  </h3>
                  <p className="text-xs text-[var(--md-on-surface-variant)]">
                    {isId
                      ? 'Pilih berkas langsung melalui Android Storage Access Framework atau tempel konten JSON untuk diperiksa sebelum diterapkan.'
                      : 'Choose file via Android Storage Access Framework or paste JSON directly to inspect contents and conflicts before importing.'}
                  </p>
                </div>

                {useNativePicker ? (
                  <CoreActionButton
                    type="button"
                    variant="telemetry"
                    loading={pickingImportFile}
                    icon={<Upload className="h-3.5 w-3.5 shrink-0" />}
                    onClick={() => void handlePickNativeImportFile()}
                  >
                    {isId ? 'Pilih Berkas...' : 'Choose File...'}
                  </CoreActionButton>
                ) : (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 whitespace-nowrap">
                    <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isId ? 'Pilih Berkas...' : 'Choose File...'}</span>
                    <input
                      type="file"
                      accept=".enc,.mig.enc,.json,application/json,application/octet-stream,*/*"
                      onClick={(e) => {
                        e.currentTarget.value = '';
                      }}
                      onChange={handleImportFileSelected}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {uploadedFileName ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs">
                  <span className="font-mono text-[var(--md-primary)] truncate">
                    File terpilih: {uploadedFileName}
                  </span>
                  <span className="font-mono text-[var(--md-on-surface-variant)] shrink-0">
                    {formatBytesLabel(uploadedFileSizeBytes)}
                  </span>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="cuyara-mig-import-json"
                  className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                >
                  Konten Amplop Migrasi (JSON)
                </label>
                <textarea
                  id="cuyara-mig-import-json"
                  rows={5}
                  value={rawImportText}
                  onChange={(e) => {
                    setRawImportText(e.target.value);
                    setPreviewReport(null);
                    setApplySummary(null);
                    setImportErrorState(null);
                  }}
                  placeholder='{"format":"CUYARA_CORE_CONFIG_MIGRATION_V1",...}'
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[220px]">
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="cuyara-mig-import-pass"
                      className="text-xs font-medium text-[var(--md-on-surface-variant)]"
                    >
                      Passphrase Dekripsi
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowImportPass((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    >
                      {showImportPass ? (
                        <EyeOff className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                      <span>{showImportPass ? 'Tutup' : 'Lihat'}</span>
                    </button>
                  </div>
                  <input
                    id="cuyara-mig-import-pass"
                    type={showImportPass ? 'text' : 'password'}
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    placeholder="Masukkan passphrase berkas terenkripsi"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>

                <CoreActionButton
                  type="submit"
                  variant="telemetry"
                  loading={previewing}
                  icon={<FileCheck2 className="h-4 w-4" />}
                >
                  {isId ? 'Dekripsi & Preview Konflik' : 'Decrypt & Preview Conflicts'}
                </CoreActionButton>
              </div>

              {importErrorState ? (
                <CoreErrorBanner
                  title={importErrorState.title}
                  message={importErrorState.message}
                />
              ) : null}
            </form>
          </CoreCard>

          {/* PREVIEW REPORT & CONFLICT RESOLUTION */}
          {previewReport && previewSummary ? (
            <CoreCard elevated>
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                      {isId
                        ? '2. Hasil Dekripsi & Pratinjau Konflik'
                        : '2. Decryption Report & Conflict Preview'}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
                      Sumber: <strong className="text-[var(--md-on-surface)]">{previewReport.sourceProduct}</strong>{' '}
                      · Format: <span className="font-mono text-[var(--md-primary)]">{previewReport.sourceFormat}</span>{' '}
                      {previewReport.exportedAtMs
                        ? `· ${new Date(previewReport.exportedAtMs).toLocaleString()}`
                        : ''}
                    </p>
                  </div>
                  <CoreStatusTag
                    tone={previewReport.valid ? 'emerald' : 'error'}
                    label={previewReport.valid ? 'Terdekripsi & Valid' : 'Tidak Valid'}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <CoreStatTile
                    label={isId ? 'Bagian Tersedia' : 'Available Sections'}
                    value={previewReport.availableSections.length}
                    tone="cyan"
                  />
                  <CoreStatTile
                    label={isId ? 'Bagian Dipilih' : 'Selected Sections'}
                    value={previewSummary.selectedCount}
                    tone="emerald"
                  />
                  <CoreStatTile
                    label={isId ? 'Total Entri Masuk' : 'Incoming Entries'}
                    value={previewSummary.incomingItemsTotal}
                  />
                  <CoreStatTile
                    label={isId ? 'Konflik Terdeteksi' : 'Conflicts Detected'}
                    value={previewSummary.matchingConflictsCount}
                    tone={previewSummary.matchingConflictsCount > 0 ? 'warning' : 'emerald'}
                  />
                </div>

                {previewReport.warnings.length > 0 ? (
                  <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs space-y-1">
                    <p className="font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{isId ? 'Peringatan Pratinjau' : 'Preview Warnings'}</span>
                    </p>
                    <ul className="list-disc pl-5 text-[var(--md-on-surface)] space-y-0.5">
                      {previewReport.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* Sections Checkboxes */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                      {isId ? 'Pilih Bagian Untuk Diimpor:' : 'Select Sections to Import:'}
                    </p>
                    <div className="flex items-center gap-2">
                      <CoreActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSelectedImportSections(
                            previewReport.availableSections.map((s) => s.section)
                          )
                        }
                      >
                        Pilih Semua
                      </CoreActionButton>
                      <CoreActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedImportSections([])}
                      >
                        Kosongkan
                      </CoreActionButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {previewReport.availableSections.map((sec) => {
                      const active = selectedImportSections.includes(sec.section);
                      return (
                        <label
                          key={sec.section}
                          className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${
                            active
                              ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => toggleImportSection(sec.section)}
                              className="accent-[var(--md-primary)]"
                            />
                            <span className="text-xs font-medium text-[var(--md-on-surface)] truncate">
                              {sec.label}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)] shrink-0 tabular-nums">
                            +{sec.incomingCount} (saat ini {sec.currentCount}
                            {sec.conflictCount > 0 ? ` · ${sec.conflictCount} bentrok` : ''})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Conflicts Table */}
                {previewReport.conflicts.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      {isId
                        ? `Daftar Konflik (${previewReport.conflicts.length})`
                        : `Conflict Details (${previewReport.conflicts.length})`}
                    </p>
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                      {previewReport.conflicts.map((c, idx) => (
                        <div key={`${c.section}-${c.key}-${idx}`} className="p-3 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--md-on-surface)]">
                              {c.sectionLabel} · {c.label}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">{c.key}</span>
                          </div>
                          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-[11px]">
                            <p className="text-[var(--md-on-surface-variant)]">
                              Saat ini: <span className="text-[var(--md-on-surface)]">{c.currentSummary}</span>
                            </p>
                            <p className="text-[var(--md-primary)]">
                              Masuk: <span className="text-[var(--md-on-surface)]">{c.incomingSummary}</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Conflict Strategy Selector */}
                <div className="space-y-2.5 border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
                  <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                    {isId ? '3. Strategi Penanganan Konflik' : '3. Conflict Resolution Strategy'}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {MIGRATION_CONFLICT_STRATEGIES.map((strategy) => {
                      const selected = conflictStrategy === strategy.id;
                      return (
                        <label
                          key={strategy.id}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer ${
                            selected
                              ? strategy.caution
                                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10'
                                : 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/10'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70'
                          }`}
                        >
                          <input
                            type="radio"
                            name="cuyara-conflict-strategy"
                            checked={selected}
                            onChange={() => setConflictStrategy(strategy.id)}
                            className="mt-0.5 accent-[var(--md-primary)]"
                          />
                          <span className="space-y-0.5">
                            <span className="block text-xs font-semibold text-[var(--md-on-surface)]">
                              {isId ? strategy.labelId : strategy.labelEn}
                            </span>
                            <span className="block text-[11px] leading-snug text-[var(--md-on-surface-variant)]">
                              {isId ? strategy.summaryId : strategy.summaryEn}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
                  <CoreActionButton
                    variant="secondary"
                    onClick={() => {
                      setPreviewReport(null);
                      setApplySummary(null);
                    }}
                  >
                    {isId ? 'Bersihkan Pratinjau' : 'Reset Preview'}
                  </CoreActionButton>
                  <CoreActionButton
                    variant="primary"
                    disabled={selectedImportSections.length === 0 || applying}
                    onClick={() => setConfirmApplyOpen(true)}
                  >
                    {isId ? 'Terapkan Migrasi Sekarang' : 'Apply Migration Now'}
                  </CoreActionButton>
                </div>
              </div>
            </CoreCard>
          ) : null}

          {applySummary ? (
            <CoreCard className="border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--md-primary)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {isId
                        ? 'Migrasi Konfigurasi Berhasil Diterapkan & Disimpan'
                        : 'Configuration Migration Applied & Saved'}
                    </span>
                  </p>
                  <span className="font-mono text-xs text-[var(--md-on-surface-variant)]">
                    Strategi: {applySummary.strategy}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <CoreStatTile label="Ditambahkan" value={applySummary.addedCount} tone="emerald" />
                  <CoreStatTile label="Ditimpa" value={applySummary.overwrittenCount} tone="cyan" />
                  <CoreStatTile label="Dilewati" value={applySummary.skippedCount} />
                  <CoreStatTile label="Diganti Nama" value={applySummary.renamedCount} />
                  <CoreStatTile
                    label="Konflik Selesai"
                    value={applySummary.conflictsResolved}
                    tone="emerald"
                  />
                </div>
              </div>
            </CoreCard>
          ) : null}
        </div>
      )}

      {/* DEDICATED WHATSAPP SESSION TRANSFER FLOW */}
      {subMode === 'session' && (
        <div className="space-y-5">
          <CoreCard className="border-[#F59E0B]/35 bg-[#F59E0B]/5">
            <div className="flex items-start gap-3 text-xs">
              <ShieldAlert className="h-5 w-5 text-[#92400E] dark:text-[#FBBF24] shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-[var(--md-on-surface)]">
                <p className="text-sm font-semibold text-[#92400E] dark:text-[#FBBF24]">
                  {isId
                    ? 'Alur Khusus Transfer Sesi WhatsApp Terenkripsi (.cuyara.session.enc)'
                    : 'Dedicated Encrypted WhatsApp Session Transfer (.cuyara.session.enc)'}
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[var(--md-on-surface-variant)] leading-relaxed">
                  <li>
                    {isId
                      ? 'Hanya mengekspor kredensial sesi pendamping Baileys (creds.json & kunci Signal) untuk pindah HP atau instal ulang tanpa pairing ulang bila protokol mengizinkan.'
                      : 'Exports only Baileys companion session credentials (creds.json & Signal keys).'}
                  </li>
                  <li>
                    {isId
                      ? 'Kunci master Android Keystore bersifat hardware-bound dan TIDAK PERNAH disalin atau diekspor.'
                      : 'Android Keystore master keys stay hardware-bound and are NEVER exported.'}
                  </li>
                  <li>
                    {isId
                      ? 'Sesi di HP lama TIDAK dihapus otomatis. Matikan bot di HP lama agar tidak bentrok multi-perangkat.'
                      : 'Old device session is NOT deleted automatically. Stop the old bot before connecting here.'}
                  </li>
                  <li>
                    {isId
                      ? 'Server WhatsApp tetap dapat menolak sesi hasil transfer karena deteksi kloning perangkat. Jika ditolak (Logged Out / 401), lakukan pairing ulang via QR / Pairing Code.'
                      : 'WhatsApp servers may reject transferred companion sessions; fallback is QR / Pairing Code re-pairing.'}
                  </li>
                </ul>
              </div>
            </div>
          </CoreCard>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Export Session Card */}
            <CoreCard>
              <form onSubmit={(e) => void handleSessionExportSubmit(e)} className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[#92400E] dark:text-[#FBBF24]" />
                    <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                      {isId ? 'Ekspor Sesi Perangkat Ini' : 'Export This Device Session'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSessionExportPass((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                  >
                    {showSessionExportPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showSessionExportPass ? 'Tutup' : 'Lihat'}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="cuyara-session-export-pass"
                      className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                    >
                      Passphrase Transfer Sesi (Min. 8 karakter)
                    </label>
                    <input
                      id="cuyara-session-export-pass"
                      type={showSessionExportPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      value={sessionExportPass}
                      onChange={(e) => setSessionExportPass(e.target.value)}
                      placeholder="Gunakan passphrase berbeda dari konfigurasi"
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cuyara-session-export-confirm"
                      className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                    >
                      Ulangi Passphrase
                    </label>
                    <input
                      id="cuyara-session-export-confirm"
                      type={showSessionExportPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      value={sessionExportConfirmPass}
                      onChange={(e) => setSessionExportConfirmPass(e.target.value)}
                      placeholder="Ketik ulang passphrase sesi"
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-3 text-xs text-[var(--md-on-surface)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sessionExportConfirmed}
                      onChange={(e) => setSessionExportConfirmed(e.target.checked)}
                      className="mt-0.5 accent-[#F59E0B]"
                    />
                    <span>
                      {isId
                        ? 'Saya sebagai Owner menyetujui ekspor berkas sesi WhatsApp terenkripsi (.cuyara.session.enc) dan memahami berkas ini harus dijaga rahasia.'
                        : 'As Owner, I approve exporting the encrypted WhatsApp session bundle and will keep it secret.'}
                    </span>
                  </label>
                </div>

                {sessionExportError ? (
                  <CoreErrorBanner
                    title={isId ? 'Ekspor Sesi Gagal' : 'Session Export Failed'}
                    message={sessionExportError}
                  />
                ) : null}

                {sessionExportResult ? (
                  <div className="rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 p-3 text-xs space-y-2">
                    <p className="font-semibold text-[var(--md-primary)]">
                      Sesi diekspor: <span className="font-mono">{sessionExportResult.fileName}</span> (
                      {sessionExportResult.keyFilesCount} berkas kunci
                      {sessionExportResult.meIdMasked ? ` · ${sessionExportResult.meIdMasked}` : ''})
                    </p>
                    {sessionSaveNotice ? <p className="text-[var(--md-on-surface)]">{sessionSaveNotice}</p> : null}
                    <CoreActionButton
                      size="sm"
                      variant="secondary"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={() =>
                        void saveExportFile(
                          sessionExportResult.fileName,
                          JSON.stringify(sessionExportResult.envelope, null, 2),
                          setSessionSaveNotice,
                          setSessionExportError
                        )
                      }
                    >
                      {isId ? 'Simpan Ulang (.cuyara.session.enc)' : 'Save Again'}
                    </CoreActionButton>
                  </div>
                ) : null}

                <CoreActionButton
                  type="submit"
                  variant="primary"
                  loading={sessionExporting}
                  icon={<KeyRound className="h-4 w-4" />}
                >
                  {isId ? 'Ekspor Sesi Terenkripsi' : 'Export Encrypted Session'}
                </CoreActionButton>
              </form>
            </CoreCard>

            {/* Import Session Card */}
            <CoreCard>
              <form onSubmit={(e) => void handleSessionImportSubmit(e)} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                  <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                    {isId ? 'Impor Sesi Ke Perangkat Ini' : 'Import Session Into This Device'}
                  </h3>
                  {useNativePicker ? (
                    <CoreActionButton
                      size="sm"
                      type="button"
                      variant="telemetry"
                      loading={pickingSessionFile}
                      icon={<Upload className="h-3.5 w-3.5" />}
                      onClick={() => void handlePickNativeSessionFile()}
                    >
                      {isId ? 'Pilih .session.enc...' : 'Pick .session.enc...'}
                    </CoreActionButton>
                  ) : (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isId ? 'Pilih Berkas...' : 'Choose File...'}</span>
                      <input
                        type="file"
                        accept=".enc,.session.enc,.json,application/json,*/*"
                        onClick={(e) => {
                          e.currentTarget.value = '';
                        }}
                        onChange={handleSessionFileSelected}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                {sessionFileName ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-xs">
                    <span className="font-mono text-[#92400E] dark:text-[#FBBF24] truncate">{sessionFileName}</span>
                    <span className="font-mono text-[var(--md-on-surface-variant)] shrink-0">
                      {formatBytesLabel(sessionFileSizeBytes)}
                    </span>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="cuyara-session-import-json"
                    className="mb-1 block text-xs font-medium text-[var(--md-on-surface-variant)]"
                  >
                    Konten Amplop Sesi (.cuyara.session.enc)
                  </label>
                  <textarea
                    id="cuyara-session-import-json"
                    rows={4}
                    value={sessionImportText}
                    onChange={(e) => {
                      setSessionImportText(e.target.value);
                      setSessionImportResult(null);
                      setSessionImportError(null);
                    }}
                    placeholder='{"format":"CUYARA_CORE_WA_SESSION_TRANSFER_V1",...}'
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 font-mono text-xs text-[var(--md-on-surface)] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="cuyara-session-import-pass"
                      className="text-xs font-medium text-[var(--md-on-surface-variant)]"
                    >
                      Passphrase Dekripsi Sesi
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowSessionImportPass((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    >
                      {showSessionImportPass ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      <span>{showSessionImportPass ? 'Tutup' : 'Lihat'}</span>
                    </button>
                  </div>
                  <input
                    id="cuyara-session-import-pass"
                    type={showSessionImportPass ? 'text' : 'password'}
                    value={sessionImportPass}
                    onChange={(e) => setSessionImportPass(e.target.value)}
                    placeholder="Passphrase berkas .cuyara.session.enc"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/70 p-3 text-xs text-[var(--md-on-surface)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sessionImportConfirmed}
                    onChange={(e) => setSessionImportConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#F59E0B]"
                  />
                  <span>
                    {isId
                      ? 'Saya mengonfirmasi pemasangan sesi WhatsApp ini ke perangkat Core baru dan siap melakukan pairing ulang bila WhatsApp menolak sesi pindahan.'
                      : 'I confirm installing this transferred WhatsApp session and understand re-pairing may still be required.'}
                  </span>
                </label>

                {sessionImportError ? (
                  <CoreErrorBanner
                    title={sessionImportError.title}
                    message={sessionImportError.message}
                  />
                ) : null}

                {sessionImportResult ? (
                  <div className="rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 p-3 text-xs space-y-1.5">
                    <p className="font-semibold text-[var(--md-primary)]">
                      Sesi berhasil dipasang ({sessionImportResult.appliedFilesCount} berkas
                      {sessionImportResult.meIdMasked ? ` · ${sessionImportResult.meIdMasked}` : ''}).
                    </p>
                    <p className="text-[var(--md-on-surface)]">{sessionImportResult.oldSessionPreservedWarning}</p>
                    <p className="text-[#92400E] dark:text-[#FBBF24]">
                      {isId
                        ? 'Langkah selanjutnya: buka tab Status / Pairing lalu tekan Mulai / Reconnect Bot untuk menguji koneksi dengan server WhatsApp.'
                        : 'Next step: open Status / Pairing and tap Start / Reconnect Bot to test connection.'}
                    </p>
                  </div>
                ) : null}

                <CoreActionButton
                  type="submit"
                  variant="telemetry"
                  loading={sessionImporting}
                  icon={<Upload className="h-4 w-4" />}
                >
                  {isId ? 'Dekripsi & Pasang Sesi WhatsApp' : 'Decrypt & Install WhatsApp Session'}
                </CoreActionButton>
              </form>
            </CoreCard>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmApplyOpen}
        confirmTone="primary"
        busy={applying}
        title={isId ? 'Konfirmasi Terapkan Migrasi' : 'Confirm Apply Migration'}
        description={
          previewSummary
            ? `Anda akan menerapkan ${previewSummary.selectedCount} bagian (${previewSummary.incomingItemsTotal} entri, ${previewSummary.matchingConflictsCount} konflik) menggunakan strategi ${conflictStrategy}. Snapshot rollback otomatis dibuat sebelum perubahan dan sesi WhatsApp Core saat ini TIDAK diubah.`
            : 'Terapkan migrasi konfigurasi terpilih?'
        }
        confirmLabel={isId ? 'Ya, Terapkan Migrasi' : 'Yes, Apply Migration'}
        cancelLabel={isId ? 'Batal' : 'Cancel'}
        onCancel={() => setConfirmApplyOpen(false)}
        onConfirm={handleConfirmApply}
      />
    </div>
  );
};

