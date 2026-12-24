import React, { useCallback, useEffect, useState } from 'react';
import {
  CANONICAL_REMOTE_PROXY_ORIGIN,
  clearOwnerSecurityTokens,
  isRemoteBrowserClient,
  setOwnerReauthToken,
  setOwnerToken,
  type LanDashboardStatusPayload,
  type LocalOwnerStatusPayload,
} from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import type {
  LanPermissionScope,
  RemoteControlStatusSnapshot,
  RemotePermissionScope,
  RemoteTransportMode,
} from '../core/autoReadStoryTypes';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Globe,
  KeyRound,
  Lock,
  Power,
  QrCode,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';

interface LocalSecurityLanPanelProps {
  onOwnerStatusChanged?: () => Promise<void> | void;
  onLocked?: () => void;
}

function getTunnelTroubleshootingHint(lastError: string | null | undefined): string | null {
  if (!lastError) return null;
  const lower = lastError.toLowerCase();
  if (
    lower.includes('/api/relay/provision') ||
    lower.includes('valid hostid required') ||
    lower.includes('relay_provision_endpoint_unavailable') ||
    lower.includes('worker masih versi lama')
  ) {
    return 'Akar Masalah Terdeteksi: Worker Relay di Cloudflare belum menjalankan endpoint provisioning v2 (/api/relay/provision). Deploy ulang script terbaru dari docs/remote-relay/cloudflare-worker-relay.mjs ke Cloudflare Worker, lalu tekan "Reconnect Tunnel".';
  }
  if (lower.includes('keystore') || lower.includes('secretcrypto') || lower.includes('mendekripsi')) {
    return 'Pemulihan: Android Keystore gagal membuka kredensial terenkripsi host. Periksa kunci layar/biometrik perangkat atau status keamanan Android Keystore terlebih dahulu.';
  }
  if (lower.includes('already_claimed') || lower.includes('terikat')) {
    return 'Pemulihan: Host ID sudah terikat ke instalasi lain. Ubah Host ID atau klik Rotasi Kredensial Host untuk pemulihan.';
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('secret_mismatch')) {
    return 'Pemulihan: Token sesi/autentikasi host ditolak. Klik "Rotasi Kredensial Host" lalu "Reconnect Tunnel" untuk menerbitkan token sesi baru.';
  }
  if (lower.includes('host_id') || lower.includes('host id') || lower.includes('4003')) {
    return 'Pemulihan: Pastikan Host ID (4–48 karakter huruf kecil/angka/-, tanpa /remote/ atau :hostId) valid dan tidak bentrok dengan perangkat lain.';
  }
  if (lower.includes('offline') || lower.includes('dijeda')) {
    return 'Info: Koneksi internet HP host sedang terputus. Tunnel akan otomatis menyambung kembali begitu Wi-Fi atau data seluler aktif.';
  }
  if (lower.includes('register_ack') || lower.includes('handshake')) {
    return 'Pemulihan: Handshake ke Relay Worker lambat/terhenti. Tekan "Reconnect Tunnel" atau periksa koneksi internet HP Host.';
  }
  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('timeout') ||
    lower.includes('1006')
  ) {
    return 'Pemulihan: Gagal menghubungi endpoint Relay. Pastikan jaringan HP host memiliki akses internet keluar lalu tekan "Reconnect Tunnel".';
  }
  return null;
}

function formatRemotePairingStatusLabel(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'Menunggu pindai / klaim';
    case 'CLAIMED':
      return 'Berhasil diklaim';
    case 'REVOKED':
      return 'Dicabut';
    case 'EXPIRED':
      return 'Kedaluwarsa';
    default:
      return status;
  }
}

export const LocalSecurityLanPanel: React.FC<LocalSecurityLanPanelProps> = ({
  onOwnerStatusChanged,
  onLocked,
}) => {
  const [ownerStatus, setOwnerStatus] = useState<LocalOwnerStatusPayload | null>(null);
  const [lanStatus, setLanStatus] = useState<LanDashboardStatusPayload | null>(null);
  const [remoteStatus, setRemoteStatus] = useState<RemoteControlStatusSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Setup PIN (when not yet configured on host)
  const [setupName, setSetupName] = useState('Owner CUYARA');
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirmPin, setSetupConfirmPin] = useState('');

  // Change PIN
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');

  // Regenerate recovery codes
  const [regenPin, setRegenPin] = useState('');
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[] | null>(null);

  // Issue LAN dashboard token + device pairing
  const [tokenLabel, setTokenLabel] = useState('Perangkat Wi-Fi');
  const [ttlMinutes, setTtlMinutes] = useState<number>(120);
  const [tokenScope, setTokenScope] = useState<LanPermissionScope>('OPERATOR');
  const [pairingLabel, setPairingLabel] = useState('Laptop / Tablet LAN');
  const [pairingScope, setPairingScope] = useState<LanPermissionScope>('OPERATOR');
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
  const [issuedExpiresAt, setIssuedExpiresAt] = useState<number | null>(null);

  // Remote Control Internet configuration & pairing state
  const [remoteMode, setRemoteMode] = useState<RemoteTransportMode>('RELAY_TUNNEL');
  const [remoteEnabled, setRemoteEnabled] = useState(false);
  const [relayUrl, setRelayUrl] = useState('');
  const [publicOriginUrl, setPublicOriginUrl] = useState('');
  const [hostIdInput, setHostIdInput] = useState('');
  const [hostLabelInput, setHostLabelInput] = useState('WA AGENT Host');
  const [autoReconnectRelay, setAutoReconnectRelay] = useState(true);
  const [allowLocalRelay, setAllowLocalRelay] = useState(false);
  const [showAdvancedRemote, setShowAdvancedRemote] = useState(false);
  const [remotePairingLabel, setRemotePairingLabel] = useState('HP Remote / Laptop');
  const [remotePairingScope, setRemotePairingScope] = useState<RemotePermissionScope>('OPERATOR');
  const [remotePairingTtlMinutes, setRemotePairingTtlMinutes] = useState<number>(10);
  const [rotatedTokenPreview, setRotatedTokenPreview] = useState<string | null>(null);
  const [showRelayGuide, setShowRelayGuide] = useState(false);

  const syncRemoteFormFromStatus = useCallback((remote: RemoteControlStatusSnapshot | null) => {
    if (!remote) return;
    setRemoteMode(remote.config.mode === 'DISABLED' ? 'RELAY_TUNNEL' : remote.config.mode);
    setRemoteEnabled(remote.config.enabled);
    setRelayUrl(remote.config.relayUrl || '');
    setPublicOriginUrl(remote.config.publicOriginUrl || CANONICAL_REMOTE_PROXY_ORIGIN);
    setHostIdInput(remote.config.hostId || '');
    setHostLabelInput(remote.config.hostLabel || 'WA AGENT Host');
    setAutoReconnectRelay(remote.config.autoReconnect);
    setAllowLocalRelay(Boolean(remote.config.allowLocalRelay));
  }, []);

  const loadPanels = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [owner, lan, remote] = await Promise.all([
        controlApiClient.getOwnerSecurityStatus(),
        controlApiClient.getLanDashboardStatus().catch(() => null),
        controlApiClient.getRemoteControlStatus().catch(() => null),
      ]);
      setOwnerStatus(owner);
      setLanStatus(lan);
      setRemoteStatus(remote);
      syncRemoteFormFromStatus(remote);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat status keamanan lokal.');
    }
  }, [syncRemoteFormFromStatus]);

  useEffect(() => {
    void loadPanels();
  }, [loadPanels]);

  // Bounded auto-refresh while tunnel is actively connecting or backing off to reconnect
  const tunnelStateNow = remoteStatus?.tunnel?.state;
  useEffect(() => {
    if (tunnelStateNow !== 'CONNECTING' && tunnelStateNow !== 'RECONNECTING') {
      return;
    }
    const timer = window.setInterval(() => {
      void controlApiClient
        .getRemoteControlStatus()
        .then((next) => setRemoteStatus(next))
        .catch(() => {});
    }, 4000);
    return () => window.clearInterval(timer);
  }, [tunnelStateNow]);

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNoticeMsg(`${label} disalin ke clipboard.`);
    } catch {
      setErrorMsg(`Gagal menyalin ${label}. Salin secara manual.`);
    }
  };

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (setupPin.trim().length < 6) {
      setErrorMsg('PIN / kata sandi Owner minimal 6 karakter.');
      return;
    }
    if (setupPin !== setupConfirmPin) {
      setErrorMsg('Konfirmasi PIN tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.setupLocalOwner({
        displayName: setupName.trim() || 'Owner CUYARA',
        pin: setupPin,
      });
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setNewRecoveryCodes(res.recoveryCodes);
      setSetupPin('');
      setSetupConfirmPin('');
      setNoticeMsg('PIN Owner lokal aktif. Simpan 6 kode pemulihan di bawah ini!');
      await loadPanels();
      await onOwnerStatusChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat PIN Owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (newPin.trim().length < 6) {
      setErrorMsg('PIN baru minimal 6 karakter.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setErrorMsg('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.changeLocalOwnerPin({
        currentPin,
        newPin,
      });
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setNoticeMsg('PIN Owner berhasil diperbarui. Sesi lama telah dicabut.');
      await loadPanels();
      await onOwnerStatusChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengganti PIN Owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await controlApiClient.regenerateRecoveryCodes(regenPin);
      setNewRecoveryCodes(res.recoveryCodes);
      setRegenPin('');
      setNoticeMsg('6 kode pemulihan baru dibuat. Kode lama tidak lagi berlaku.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat ulang kode pemulihan.');
    } finally {
      setBusy(false);
    }
  };

  const handleLockApp = async () => {
    setBusy(true);
    try {
      await controlApiClient.lockLocalOwner();
    } catch {
      // Ignore network hiccup during lock
    } finally {
      clearOwnerSecurityTokens();
      setBusy(false);
      onLocked?.();
    }
  };

  const handleToggleLan = async (start: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = start
        ? await controlApiClient.startLanDashboard()
        : await controlApiClient.stopLanDashboard();
      setLanStatus(next);
      setNoticeMsg(
        start
          ? `Local Web Dashboard aktif di port ${next.port} (khusus jaringan Wi-Fi/LAN privat).`
          : 'Local Web Dashboard LAN dihentikan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status dashboard LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueLanToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.issueLanDashboardToken({
        label: tokenLabel.trim() || 'Perangkat Wi-Fi',
        ttlMinutes,
        scope: tokenScope,
        autoStart: true,
      });
      setIssuedUrl(res.url);
      setIssuedExpiresAt(res.expiresAtMs);
      setNoticeMsg(`Token dashboard LAN (${tokenScope}) diterbitkan. Tautan hanya ditampilkan sekali.`);
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerbitkan token dashboard LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePairing = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.createLanPairing({
        deviceLabel: pairingLabel.trim() || 'Perangkat LAN Baru',
        scope: pairingScope,
        ttlMinutes: 10,
        autoStart: true,
      });
      setLanStatus(res.status);
      setNoticeMsg(
        `Kode pairing 6 karakter (${res.pairing.pairingCode}) siap diklaim dari jaringan Wi-Fi selama 10 menit.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat pairing challenge LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokePairing = async (pairingId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await controlApiClient.revokeLanPairing(pairingId);
      setNoticeMsg('Pairing LAN dicabut beserta token turunannya.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut pairing LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await controlApiClient.revokeLanDashboardToken(id);
      setNoticeMsg('Token dashboard dicabut.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut token.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.revokeAllLanDashboardTokens();
      setIssuedUrl(null);
      setNoticeMsg(`${res.revokedCount} token dashboard LAN dicabut.`);
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut semua token.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRemoteRelay = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const effectiveMode: RemoteTransportMode = remoteEnabled
        ? remoteMode === 'DISABLED'
          ? 'RELAY_TUNNEL'
          : remoteMode
        : 'DISABLED';
      const trimmedHostId = hostIdInput.trim();
      if (!trimmedHostId) {
        setErrorMsg('Host ID unik tidak boleh kosong.');
        setBusy(false);
        return;
      }
      if (
        /[/\\:?#@&{}()\[\]\s]/.test(trimmedHostId) ||
        trimmedHostId.includes('..') ||
        !/^[a-z0-9](?:[a-z0-9-]{2,46}[a-z0-9])?$/i.test(trimmedHostId)
      ) {
        setErrorMsg(
          'Host ID tidak valid: gunakan 4–48 karakter huruf/angka/tanda hubung "-" (tanpa path /remote/ atau :hostId).'
        );
        setBusy(false);
        return;
      }
      const res = await controlApiClient.updateRemoteRelayConfig({
        mode: effectiveMode,
        enabled: remoteEnabled,
        relayUrl: allowLocalRelay && relayUrl.trim() ? relayUrl.trim() : undefined,
        publicOriginUrl: allowLocalRelay && publicOriginUrl.trim() ? publicOriginUrl.trim() : undefined,
        hostId: trimmedHostId,
        hostLabel: hostLabelInput.trim() || 'WA AGENT Host',
        autoReconnect: autoReconnectRelay,
        allowLocalRelay,
      });
      setRemoteStatus(res.status);
      syncRemoteFormFromStatus(res.status);
      setNoticeMsg(
        res.status.config.enabled
          ? 'Remote Control diaktifkan dengan autentikasi per-instalasi & endpoint kanonis terkunci.'
          : 'Remote Control dinonaktifkan.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi Remote Control.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRotateHostCredentials = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.rotateRemoteHostCredentials();
      setRemoteStatus(res.status);
      syncRemoteFormFromStatus(res.status);
      setNoticeMsg(res.message);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal merotasi kredensial autentikasi host.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReconnectRemoteTunnel = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.reconnectRemoteTunnel();
      setRemoteStatus((prev) => (prev ? { ...prev, tunnel: res.tunnel } : prev));
      setNoticeMsg(
        res.tunnel.connected
          ? 'Tunnel relay remote terhubung ulang.'
          : `Status tunnel saat ini: ${res.tunnel.state}${res.tunnel.lastError ? ` (${res.tunnel.lastError})` : ''}`
      );
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memicu reconnect tunnel remote.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRemotePairing = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.createRemotePairing({
        deviceLabel: remotePairingLabel.trim() || 'Perangkat Remote',
        scope: remotePairingScope,
        ttlMinutes: remotePairingTtlMinutes,
      });
      setRemoteStatus(res.status);
      setNoticeMsg(
        `Kode pairing remote ${res.pairing.pairingCode} (${res.pairing.scope}) aktif selama ${remotePairingTtlMinutes} menit.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat pairing QR remote.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeRemotePairing = async (pairingId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await controlApiClient.revokeRemotePairing(pairingId);
      setNoticeMsg('Pairing challenge remote dibatalkan.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membatalkan pairing remote.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotateRemoteDeviceToken = async (deviceId: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.rotateRemoteToken(deviceId);
      setRotatedTokenPreview(res.token);
      setNoticeMsg(
        `Token untuk "${res.device.deviceName}" diputar (v${res.device.tokenVersion}). Sesi WS lama langsung diputus.`
      );
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memutar token perangkat remote.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeRemoteDevice = async (deviceId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await controlApiClient.revokeRemoteDevice(deviceId);
      setNoticeMsg('Akses perangkat remote dicabut & sesi WebSocket diputus.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut perangkat remote.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAllRemoteDevices = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.revokeAllRemoteDevices();
      setRotatedTokenPreview(null);
      setNoticeMsg(`${res.revokedCount} perangkat remote dicabut permanen.`);
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut semua perangkat remote.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {(errorMsg || noticeMsg) && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
            errorMsg
              ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
              : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
          }`}
        >
          {errorMsg ? (
            <XCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{errorMsg || noticeMsg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Local Owner Security Card */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--md-primary)]" />
              <div>
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Keamanan Owner Lokal
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  {ownerStatus?.storageMode === 'KEYSTORE_FAILED' || ownerStatus?.keystoreAvailable === false
                    ? 'Android Keystore gagal — penyimpanan rahasia diblokir secara aman'
                    : ownerStatus?.keystoreBacked
                      ? 'Terenkripsi Android Keystore (AES-256-GCM)'
                      : ownerStatus?.storageMode === 'LOCAL_KEY_FILE'
                        ? 'Peringatan: Menggunakan master key file lokal (tanpa hardware Keystore)'
                        : 'Terenkripsi AES-256-GCM lokal · Validasi di runtime'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {ownerStatus?.configured && !ownerStatus?.isLanClient && !ownerStatus?.isRemoteClient && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLockApp()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FBBF24]/20"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kunci Aplikasi</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadPanels()}
                aria-label="Segarkan keamanan lokal"
                className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1.5 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {ownerStatus &&
            (ownerStatus.storageMode === 'KEYSTORE_FAILED' || ownerStatus.keystoreAvailable === false) && (
              <div className="rounded-xl border border-[#F43F5E]/50 bg-[#F43F5E]/10 p-3 text-xs space-y-1">
                <p className="font-semibold text-[#9F1239] dark:text-[#FB7185] flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    Kegagalan Android Keystore
                    {ownerStatus.keystoreErrorCode && ownerStatus.keystoreErrorCode !== 'NONE'
                      ? ` (${ownerStatus.keystoreErrorCode})`
                      : ''}
                  </span>
                </p>
                <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                  {ownerStatus.keystoreWarning ||
                    'Android Keystore gagal membuka master key. Sistem menolak fallback ke file plaintext dan memblokir perubahan rahasia.'}
                </p>
              </div>
            )}

          {ownerStatus &&
            ownerStatus.storageMode === 'LOCAL_KEY_FILE' &&
            ownerStatus.keystoreWarning && (
              <div className="rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1">
                <p className="font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Mode Master Key File Lokal</span>
                </p>
                <p className="text-[var(--md-on-surface-variant)] leading-relaxed">{ownerStatus.keystoreWarning}</p>
              </div>
            )}

          {ownerStatus && (
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Status PIN</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    ownerStatus.configured ? 'text-[var(--md-primary)]' : 'text-[#92400E] dark:text-[#FBBF24]'
                  }`}
                >
                  {ownerStatus.configured ? 'AKTIF' : 'BELUM DIATUR'}
                </p>
              </div>
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Kode Pemulihan</p>
                <p className="mt-0.5 font-mono font-semibold text-[var(--md-on-surface)]">
                  {ownerStatus.remainingRecoveryCodes} tersisa
                </p>
              </div>
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Izin Sensitif</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    ownerStatus.reauthValid ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  {ownerStatus.reauthValid ? 'TERVERIFIKASI' : 'PERLU PIN'}
                </p>
              </div>
            </div>
          )}

          {newRecoveryCodes && (
            <div className="rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--md-primary)]">
                  Simpan 6 Kode Pemulihan (Sekali Tampil)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      newRecoveryCodes.map((c, i) => `${i + 1}. ${c}`).join('\n'),
                      'Kode pemulihan'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)]"
                >
                  <Copy className="h-3 w-3" />
                  <span>Salin</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[var(--md-on-surface)]">
                {newRecoveryCodes.map((code) => (
                  <div
                    key={code}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-center"
                  >
                    {code}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setNewRecoveryCodes(null)}
                className="text-[11px] text-[var(--md-on-surface-variant)] underline hover:text-[var(--md-on-surface)]"
              >
                Tutup (saya sudah menyimpannya)
              </button>
            </div>
          )}

          {!ownerStatus?.configured ? (
            ownerStatus?.isLanClient || ownerStatus?.isRemoteClient ? (
              <div className="rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24]">
                Setup awal PIN Owner hanya dapat dilakukan langsung di HP host (127.0.0.1).
              </div>
            ) : (
              <form onSubmit={(e) => void handleSetupPin(e)} className="space-y-2.5 text-xs">
                <p className="text-[var(--md-on-surface-variant)]">
                  Atur PIN atau kata sandi Owner lokal agar pengaturan sensitif dan akses dashboard terlindungi.
                </p>
                <input
                  type="text"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Nama Owner"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupPin}
                    onChange={(e) => setSetupPin(e.target.value)}
                    placeholder="PIN / Sandi (min. 6)"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupConfirmPin}
                    onChange={(e) => setSetupConfirmPin(e.target.value)}
                    placeholder="Ulangi PIN / Sandi"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                >
                  Aktifkan PIN Owner Lokal
                </button>
              </form>
            )
          ) : (
            <div className="space-y-4 text-xs">
              <form
                onSubmit={(e) => void handleChangePin(e)}
                className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3"
              >
                <p className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  <span>Ganti PIN / Kata Sandi Owner</span>
                </p>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  placeholder="PIN / Sandi saat ini"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="PIN baru (min. 6)"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value)}
                    placeholder="Ulangi PIN baru"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                >
                  Simpan PIN Baru
                </button>
              </form>

              <form
                onSubmit={(e) => void handleRegenerateCodes(e)}
                className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3"
              >
                <p className="font-semibold text-[var(--md-on-surface)]">Buat Ulang 6 Kode Pemulihan</p>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Jika lupa PIN, Anda juga bisa mengirim <code className="font-mono text-[var(--md-primary)]">#pinreset</code> dari WhatsApp Owner (OTP 5 menit, hanya berlaku di HP host).
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    required
                    value={regenPin}
                    onChange={(e) => setRegenPin(e.target.value)}
                    placeholder="Konfirmasi PIN Owner"
                    className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]"
                  >
                    Regenerate
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>

        {/* Local Web Dashboard (#DASBOR) LAN Card */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              {lanStatus?.running ? (
                <Wifi className="h-5 w-5 text-[var(--md-primary)]" />
              ) : (
                <WifiOff className="h-5 w-5 text-[var(--md-on-surface-variant)]" />
              )}
              <div>
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Local Web Dashboard (<code className="font-mono text-[var(--md-primary)]">#DASBOR</code>)
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Khusus Wi-Fi / LAN privat · Internet publik diblokir otomatis
                </p>
              </div>
            </div>
            {lanStatus && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleLan(!lanStatus.running)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  lanStatus.running
                    ? 'border border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                    : 'bg-[var(--md-primary-container)] text-[var(--md-surface-dim)]'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{lanStatus.running ? 'Matikan LAN' : 'Nyalakan LAN'}</span>
              </button>
            )}
          </div>

          {!lanStatus ? (
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Status Local Web Dashboard tidak tersedia pada mode ini.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                  <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Status Listener</p>
                  <p
                    className={`mt-0.5 font-mono font-semibold ${
                      lanStatus.running ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    {lanStatus.running ? `ONLINE :${lanStatus.port}` : 'NONAKTIF'}
                  </p>
                </div>
                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                  <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">IP LAN Terdeteksi</p>
                  <p className="mt-0.5 font-mono text-[var(--md-on-surface)] truncate">
                    {lanStatus.lanIps.length > 0 ? lanStatus.lanIps.join(', ') : '127.0.0.1'}
                  </p>
                </div>
              </div>

              {issuedUrl && (
                <div className="rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--md-on-surface)]">
                      URL Akses LAN (Sekali Tampil)
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText(issuedUrl, 'URL dashboard LAN')}
                      className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/50 bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)]"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Salin URL</span>
                    </button>
                  </div>
                  <p className="break-all rounded bg-[var(--md-surface-dim)] p-2 font-mono text-[11px] text-[var(--md-primary)]">
                    {issuedUrl}
                  </p>
                  {issuedExpiresAt && (
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                      Berlaku hingga: {formatIndonesianDateTime(issuedExpiresAt)}
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleIssueLanToken(e)} className="space-y-2">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  Terbitkan Token Akses LAN Baru (atau ketik{' '}
                  <code className="font-mono text-[var(--md-primary)]">#DASBOR</code> di WA)
                </p>
                <div className="grid gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={tokenLabel}
                    onChange={(e) => setTokenLabel(e.target.value)}
                    placeholder="Label (mis. Laptop Rumah)"
                    className="sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <select
                    value={tokenScope}
                    onChange={(e) => setTokenScope(e.target.value as LanPermissionScope)}
                    className="sm:col-span-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 font-mono text-[11px] text-[var(--md-primary)]"
                  >
                    <option value="READ_ONLY">READ_ONLY</option>
                    <option value="OPERATOR">OPERATOR</option>
                    <option value="ADMIN_LAN">ADMIN_LAN</option>
                  </select>
                  <select
                    value={ttlMinutes}
                    onChange={(e) => setTtlMinutes(Number(e.target.value))}
                    className="sm:col-span-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 text-[var(--md-on-surface)]"
                  >
                    <option value={15}>15m</option>
                    <option value={60}>1j</option>
                    <option value={120}>2j</option>
                    <option value={480}>8j</option>
                    <option value={1440}>24j</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="sm:col-span-2 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                  >
                    Buat URL
                  </button>
                </div>
              </form>

              <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--md-on-surface)]">
                    Token Aktif ({lanStatus.activeTokenCount})
                  </span>
                  {lanStatus.activeTokenCount > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRevokeAll()}
                      className="text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] hover:underline"
                    >
                      Cabut Semua
                    </button>
                  )}
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                  {lanStatus.tokens.length === 0 ? (
                    <p className="p-3 text-[var(--md-on-surface-variant)]">Belum ada token dashboard LAN.</p>
                  ) : (
                    lanStatus.tokens.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 p-2.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-[var(--md-on-surface)] truncate">{t.label}</p>
                            <span className="rounded bg-[var(--md-surface-container-high)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                              {t.scope ?? 'OPERATOR'}
                            </span>
                            <span className="font-mono text-[var(--md-on-surface-variant)]">({t.tokenPreview})</span>
                          </div>
                          <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                            {t.active
                              ? `Aktif s/d ${formatIndonesianTimeOnly(t.expiresAtMs)}`
                              : t.revoked
                                ? 'Dicabut'
                                : 'Kedaluwarsa'}
                            {t.lastIp ? ` · IP terakhir: ${t.lastIp}` : ''}
                          </p>
                        </div>
                        {t.active && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRevokeToken(t.id)}
                            title="Cabut token ini"
                            className="inline-flex items-center gap-1 rounded border border-[#FB7185]/40 px-2 py-1 text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Cabut</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Device Pairing Challenge Generator */}
              <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  Device Pairing Challenge (Kode 6 Karakter · TTL 10 Menit)
                </p>
                <div className="grid gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={pairingLabel}
                    onChange={(e) => setPairingLabel(e.target.value)}
                    placeholder="Nama perangkat LAN"
                    className="sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-[var(--md-on-surface)]"
                  />
                  <select
                    value={pairingScope}
                    onChange={(e) => setPairingScope(e.target.value as LanPermissionScope)}
                    className="sm:col-span-4 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-primary)]"
                  >
                    <option value="READ_ONLY">READ_ONLY</option>
                    <option value="OPERATOR">OPERATOR</option>
                    <option value="ADMIN_LAN">ADMIN_LAN</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreatePairing()}
                    className="sm:col-span-3 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-3 py-1.5 font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25"
                  >
                    Buat Kode Pair
                  </button>
                </div>
                {(lanStatus.pairings?.length ?? 0) > 0 && (
                  <div className="max-h-36 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                    {(lanStatus.pairings ?? []).slice(0, 8).map((p) => (
                      <div key={p.pairingId} className="flex items-center justify-between gap-2 p-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold tracking-wider text-[var(--md-primary)]">
                              {p.pairingCode}
                            </span>
                            <span className="truncate text-[var(--md-on-surface)]">{p.deviceLabel}</span>
                            <span className="rounded bg-[var(--md-surface-container-high)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                              {p.scope}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                            Status: {p.status}
                            {p.clientIp ? ` · IP: ${p.clientIp}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {p.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => void copyText(p.pairingCode, 'Kode pairing LAN')}
                              className="rounded border border-black/[0.08] dark:border-white/[0.08] px-2 py-0.5 text-[11px] text-[var(--md-primary)]"
                            >
                              Salin
                            </button>
                          )}
                          {p.status !== 'REVOKED' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRevokePairing(p.pairingId)}
                              className="rounded border border-[#FB7185]/40 px-2 py-0.5 text-[11px] text-[#9F1239] dark:text-[#FB7185]"
                            >
                              Cabut
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Remote LAN Audit Log */}
              <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
                <span className="font-semibold text-[var(--md-on-surface)]">
                  Audit Log Perintah Remote LAN ({lanStatus.auditLogs?.length ?? 0})
                </span>
                <div className="max-h-36 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                  {!lanStatus.auditLogs || lanStatus.auditLogs.length === 0 ? (
                    <p className="p-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                      Belum ada aktivitas remote LAN tercatat pada sesi ini.
                    </p>
                  ) : (
                    lanStatus.auditLogs.slice(0, 20).map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-2 p-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="font-mono text-[var(--md-on-surface)] truncate">
                            [{a.method}] {a.path}
                          </p>
                          <p className="text-[var(--md-on-surface-variant)] truncate">
                            {a.tokenLabel} ({a.scope}) · {a.clientIp} · {a.detail}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ${
                            a.allowed
                              ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                              : 'bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]'
                          }`}
                        >
                          {a.statusCode}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Remote Control Cross-Network Internet Panel */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-12 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/12 text-[var(--md-primary)]">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Remote Control Internet (Lintas Jaringan · Rp0 Tunnel)
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Kendalikan HP host dari jaringan seluler/PC eksternal tanpa port-forwarding atau IP statis
                </p>
              </div>
            </div>
            {remoteStatus && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                    remoteStatus.tunnel.connected && remoteStatus.tunnel.state === 'CONNECTED'
                      ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 text-[var(--md-primary)]'
                      : remoteStatus.tunnel.state === 'ERROR' || remoteStatus.config.authStatus === 'ERROR'
                        ? 'border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#9F1239] dark:text-[#FB7185]'
                        : remoteStatus.config.enabled
                          ? 'border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#92400E] dark:text-[#FBBF24]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  <span>
                    {remoteStatus.config.mode} · {remoteStatus.tunnel.state}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy || !remoteStatus.config.enabled || remoteStatus.config.mode !== 'RELAY_TUNNEL'}
                  onClick={() => void handleReconnectRemoteTunnel()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 disabled:opacity-45"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Reconnect Tunnel</span>
                </button>
              </div>
            )}
          </div>

          {!remoteStatus ? (
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs text-[var(--md-on-surface-variant)]">
              Panel manajemen Remote Control hanya dapat diakses dari sesi admin / host yang memiliki izin <code className="font-mono text-[var(--md-primary)]">REMOTE_ADMIN</code>.
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12 text-xs">
              {/* Left Column: Relay & Tunnel Config */}
              <div className="lg:col-span-6 space-y-4">
                {/* Access Layer Separation: Lokal vs LAN vs Remote */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] font-semibold text-[var(--md-primary)]">LOKAL HOST</p>
                    <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                      Kontrol penuh HP utama (API Key &amp; PIN)
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] font-semibold text-[var(--md-primary)]">LAN #DASBOR</p>
                    <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                      {lanStatus?.running ? `Aktif · Port ${lanStatus.port}` : 'Nonaktif (Wi-Fi lokal)'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]">REMOTE INTERNET</p>
                    <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)] truncate">
                      {remoteStatus.config.enabled
                        ? `${remoteStatus.config.hostId} (${remoteStatus.config.mode})`
                        : 'Nonaktif'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Relay URL</p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-[var(--md-primary)]">
                      {remoteStatus.config.relayUrlMode === 'LOCAL_STAGING_OVERRIDE'
                        ? 'staging-lokal'
                        : 'otomatis / terkunci'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-muted)] truncate">
                      {isRemoteBrowserClient()
                        ? 'Dikelola Host Android'
                        : remoteStatus.config.relayUrlMode === 'LOCAL_STAGING_OVERRIDE'
                          ? remoteStatus.config.relayUrl
                          : 'Worker Outbound Kanonis'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Browser Proxy</p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-[var(--md-primary)]">
                      otomatis / terkunci
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--md-on-surface-muted)] truncate">
                      {remoteStatus.config.publicOriginUrl || CANONICAL_REMOTE_PROXY_ORIGIN}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Authentication</p>
                    <p
                      className={`mt-0.5 font-mono text-[11px] font-semibold ${
                        remoteStatus.config.authStatus === 'SECURE'
                          ? 'text-[var(--md-primary)]'
                          : remoteStatus.config.authStatus === 'ERROR'
                            ? 'text-[#9F1239] dark:text-[#FB7185]'
                            : 'text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {remoteStatus.config.authStatus === 'SECURE'
                        ? 'secure'
                        : remoteStatus.config.authStatus === 'ERROR'
                          ? 'error'
                          : 'provisioning required'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--md-on-surface-muted)] truncate">
                      {remoteStatus.config.credentialFingerprint
                        ? `v${remoteStatus.config.credentialVersion ?? 1} · ${remoteStatus.config.credentialFingerprint.slice(0, 12)}`
                        : 'ECDSA Per-Instalasi'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Host Tunnel</p>
                    <p
                      className={`mt-0.5 font-mono font-semibold ${
                        remoteStatus.tunnel.connected
                          ? 'text-[var(--md-primary)]'
                          : remoteStatus.tunnel.state === 'ERROR'
                            ? 'text-[#9F1239] dark:text-[#FB7185]'
                            : 'text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {remoteStatus.tunnel.connected ? 'connected' : 'disconnected'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                      {remoteStatus.tunnel.state}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Last Connection</p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-[var(--md-on-surface)] truncate">
                      {remoteStatus.tunnel.lastConnectedAtMs
                        ? formatIndonesianDateTime(remoteStatus.tunnel.lastConnectedAtMs)
                        : 'Belum terhubung'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                    <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Latensi &amp; Perangkat</p>
                    <p className="mt-0.5 font-mono font-semibold text-[var(--md-primary)]">
                      {remoteStatus.tunnel.latencyMs !== null ? `${remoteStatus.tunnel.latencyMs} ms` : '—'} ·{' '}
                      {remoteStatus.onlineDeviceCount}/{remoteStatus.activeDeviceCount}
                    </p>
                  </div>
                </div>

                {/* Secret-free Connection Diagnostics */}
                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-[11px] text-[var(--md-on-surface-variant)] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Diagnostik Koneksi:{' '}
                      <strong className="text-[var(--md-on-surface)]">{remoteStatus.config.hostLabel}</strong>{' '}
                      (<code className="font-mono text-[var(--md-primary)]">{remoteStatus.config.hostId}</code>)
                    </span>
                    <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                      Tanpa Secret Manual · Keystore ECDSA
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                    <span>
                      Reconnect:{' '}
                      <strong className="text-[var(--md-on-surface)]">{remoteStatus.tunnel.reconnectCount}x</strong>
                    </span>
                    <span>
                      Ping terakhir:{' '}
                      <strong className="text-[var(--md-on-surface)]">
                        {remoteStatus.tunnel.lastPingMs
                          ? formatIndonesianTimeOnly(remoteStatus.tunnel.lastPingMs)
                          : '—'}
                      </strong>
                    </span>
                    {remoteStatus.config.tokenExpiresAtMs && (
                      <span>
                        Token sesi berlaku s/d:{' '}
                        <strong className="text-[var(--md-primary)]">
                          {formatIndonesianTimeOnly(remoteStatus.config.tokenExpiresAtMs)}
                        </strong>
                      </span>
                    )}
                    {remoteStatus.tunnel.lastDisconnectedAtMs && !remoteStatus.tunnel.connected && (
                      <span>
                        Terputus:{' '}
                        <strong className="text-[#FCA5A5]">
                          {formatIndonesianTimeOnly(remoteStatus.tunnel.lastDisconnectedAtMs)}
                        </strong>
                      </span>
                    )}
                  </div>
                  {remoteStatus.config.authStatusReason && (
                    <p
                      className={`text-[11px] ${
                        remoteStatus.config.authStatus === 'ERROR'
                          ? 'text-[#FCA5A5]'
                          : 'text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {remoteStatus.config.authStatusReason}
                    </p>
                  )}
                  {remoteStatus.tunnel.state === 'RECONNECTING' &&
                    remoteStatus.tunnel.nextRetryDelayMs !== null && (
                      <p className="text-[11px] text-[#92400E] dark:text-[#FBBF24] font-medium">
                        Menjadwalkan reconnect otomatis dalam ~
                        {Math.max(1, Math.round(remoteStatus.tunnel.nextRetryDelayMs / 1000))} detik…
                      </p>
                    )}
                </div>

                {remoteStatus.tunnel.remoteDashboardUrl && (
                  <div className="rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--md-primary)]">
                        URL Dashboard Remote (Browser via Proxy Vercel)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            remoteStatus.tunnel.remoteDashboardUrl || '',
                            'URL Dashboard Remote'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/45 bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)]"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Salin URL</span>
                      </button>
                    </div>
                    <p className="break-all font-mono text-[11px] text-[var(--md-on-surface)]">
                      {remoteStatus.tunnel.remoteDashboardUrl}
                    </p>
                  </div>
                )}

                {remoteStatus.tunnel.lastError && (
                  <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-2.5 text-[11px] text-[#9F1239] dark:text-[#FB7185] space-y-1">
                    <p>Diagnostik gangguan terakhir: {remoteStatus.tunnel.lastError}</p>
                    {getTunnelTroubleshootingHint(remoteStatus.tunnel.lastError) && (
                      <p className="text-[11px] text-[#FCA5A5]">
                        {getTunnelTroubleshootingHint(remoteStatus.tunnel.lastError)}
                      </p>
                    )}
                  </div>
                )}

                <form onSubmit={(e) => void handleSaveRemoteRelay(e)} className="space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--md-on-surface)]">Aktivasi Remote Control Otomatis</span>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--md-on-surface)]">
                      <input
                        type="checkbox"
                        checked={remoteEnabled}
                        onChange={(e) => setRemoteEnabled(e.target.checked)}
                        className="accent-[var(--md-primary)]"
                      />
                      <span>Aktifkan Remote Control</span>
                    </label>
                  </div>

                  <p className="text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed">
                    Cukup aktifkan sakelar di atas lalu simpan. Relay Cloudflare &amp; Browser Proxy Vercel sudah terkonfigurasi otomatis dengan identitas kriptografis per instalasi (tanpa input Relay Secret manual).
                  </p>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)] mb-1">Nama Perangkat Host</label>
                      <input
                        type="text"
                        value={hostLabelInput}
                        onChange={(e) => setHostLabelInput(e.target.value)}
                        placeholder="HP Server CUYARA"
                        className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)] mb-1">Host ID Unik</label>
                      <input
                        type="text"
                        value={hostIdInput}
                        onChange={(e) => setHostIdInput(e.target.value)}
                        placeholder="cuyara-..."
                        className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoReconnectRelay}
                        onChange={(e) => setAutoReconnectRelay(e.target.checked)}
                        className="accent-[var(--md-primary)]"
                      />
                      <span>Auto-Reconnect Backoff</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedRemote((v) => !v)}
                      className="text-[11px] text-[var(--md-primary)] hover:underline"
                    >
                      {showAdvancedRemote ? 'Tutup Opsi Developer' : 'Opsi Developer / Staging Lokal'}
                    </button>
                  </div>

                  {showAdvancedRemote && (
                    <div className="space-y-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 text-[11px]">
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-[var(--md-on-surface-variant)] mb-1">Mode Transport</label>
                          <select
                            value={remoteMode}
                            onChange={(e) => setRemoteMode(e.target.value as RemoteTransportMode)}
                            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[var(--md-primary)]"
                          >
                            <option value="RELAY_TUNNEL">RELAY_TUNNEL (Kanonis Worker)</option>
                            <option value="DIRECT_ORIGIN">DIRECT_ORIGIN (Domain Sendiri)</option>
                          </select>
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--md-on-surface-variant)]">
                            <input
                              type="checkbox"
                              checked={allowLocalRelay}
                              onChange={(e) => setAllowLocalRelay(e.target.checked)}
                              className="accent-[var(--md-primary)]"
                            />
                            <span>Mode Relay Lokal / Staging</span>
                          </label>
                        </div>
                      </div>
                      {allowLocalRelay && !isRemoteBrowserClient() && (
                        <div>
                          <label className="block text-[var(--md-on-surface-variant)] mb-1">Override URL Relay Staging (Lokal)</label>
                          <input
                            type="url"
                            value={relayUrl}
                            onChange={(e) => setRelayUrl(e.target.value)}
                            placeholder="http://127.0.0.1:8787"
                            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
                          />
                        </div>
                      )}
                      {remoteMode === 'DIRECT_ORIGIN' && (
                        <div>
                          <label className="block text-[var(--md-on-surface-variant)] mb-1">Domain HTTPS Sendiri (DIRECT_ORIGIN)</label>
                          <input
                            type="url"
                            value={publicOriginUrl}
                            onChange={(e) => setPublicOriginUrl(e.target.value)}
                            placeholder="https://bot.domainanda.com"
                            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[var(--md-on-surface)]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                    >
                      Simpan &amp; Terapkan
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRotateHostCredentials()}
                      className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/50 disabled:opacity-45"
                    >
                      Rotasi Kredensial Host
                    </button>
                  </div>
                </form>

                {/* Collapsible How It Works Guide */}
                <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowRelayGuide((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]/50"
                  >
                    <span>Alur Otomatis Remote Control (4 Langkah Mudah)</span>
                    {showRelayGuide ? (
                      <ChevronUp className="h-4 w-4 text-[var(--md-on-surface-variant)]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--md-on-surface-variant)]" />
                    )}
                  </button>
                  {showRelayGuide && (
                    <div className="border-t border-black/[0.08] dark:border-white/[0.08] p-4 space-y-2 text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed">
                      <p>1. Buka tab <strong className="text-[var(--md-on-surface)]">Remote Control</strong> dan centang <strong className="text-[var(--md-on-surface)]">Aktifkan Remote Control</strong>, lalu tekan <strong className="text-[var(--md-on-surface)]">Simpan &amp; Terapkan</strong>.</p>
                      <p>2. Perangkat HP Host otomatis memprovisikan kredensial ECDSA per-instalasi &amp; token sesi berumur pendek ke Relay Worker tanpa input secret manual.</p>
                      <p>3. Buat kode/QR di panel <strong className="text-[var(--md-on-surface)]">Pairing Perangkat Remote</strong> di kanan.</p>
                      <p>
                        4. Buka URL Dashboard via Proxy Vercel <code className="font-mono text-[var(--md-primary)]">{CANONICAL_REMOTE_PROXY_ORIGIN}/remote/&#123;hostId&#125;/</code> di perangkat lain dan klaim kode pairing.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Pairing QR & Trusted Devices */}
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                      <QrCode className="h-4 w-4 text-[var(--md-primary)]" />
                      <span>Pairing Perangkat Remote (QR + Kode 8 Karakter)</span>
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      value={remotePairingLabel}
                      onChange={(e) => setRemotePairingLabel(e.target.value)}
                      placeholder="Label perangkat (HP B / PC)"
                      className="sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]"
                    />
                    <select
                      value={remotePairingScope}
                      onChange={(e) => setRemotePairingScope(e.target.value as RemotePermissionScope)}
                      className="sm:col-span-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-2 font-mono text-[11px] text-[var(--md-primary)]"
                    >
                      <option value="VIEW_ONLY">VIEW_ONLY</option>
                      <option value="OPERATOR">OPERATOR</option>
                      <option value="REMOTE_ADMIN">REMOTE_ADMIN</option>
                    </select>
                    <select
                      value={remotePairingTtlMinutes}
                      onChange={(e) => setRemotePairingTtlMinutes(Number(e.target.value))}
                      className="sm:col-span-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-2 text-[var(--md-on-surface)]"
                    >
                      <option value={5}>5m</option>
                      <option value={10}>10m</option>
                      <option value={15}>15m</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCreateRemotePairing()}
                      className="sm:col-span-2 rounded-lg bg-[var(--md-primary-container)] px-2.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                    >
                      Buat QR
                    </button>
                  </div>

                  {remoteStatus.pairings.length > 0 && (
                    <div className="max-h-60 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]">
                      {remoteStatus.pairings.slice(0, 6).map((p) => (
                        <div key={p.pairingId} className="flex flex-wrap items-center justify-between gap-3 p-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {p.qrDataUrl && p.status === 'PENDING' && (
                              <img
                                src={p.qrDataUrl}
                                alt={`QR pairing ${p.pairingCode}`}
                                className="h-16 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white p-0.5 shrink-0"
                              />
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-[var(--md-primary)] tracking-wider">
                                  {p.pairingCode}
                                </span>
                                <span className="truncate font-semibold text-[var(--md-on-surface)]">{p.deviceLabel}</span>
                                <span className="rounded bg-[var(--md-surface-container-high)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                                  {p.scope}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                                Status: {formatRemotePairingStatusLabel(p.status)} · Berakhir {formatIndonesianTimeOnly(p.expiresAtMs)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {p.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyText(
                                    p.claimUrl || p.pairingCode,
                                    p.claimUrl ? 'Tautan pairing remote' : 'Kode pairing remote'
                                  )
                                }
                                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)]"
                              >
                                Salin Link
                              </button>
                            )}
                            {p.status !== 'REVOKED' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRevokeRemotePairing(p.pairingId)}
                                className="rounded border border-[#FB7185]/40 px-2 py-1 text-[11px] text-[#9F1239] dark:text-[#FB7185]"
                              >
                                Cabut
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {rotatedTokenPreview && (
                  <div className="rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--md-primary)]">Token Baru Hasil Rotasi (Sekali Tampil)</span>
                      <button
                        type="button"
                        onClick={() => void copyText(rotatedTokenPreview, 'Token remote baru')}
                        className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/50 bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)]"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Salin Token</span>
                      </button>
                    </div>
                    <p className="break-all font-mono text-[11px] text-[var(--md-on-surface)]">{rotatedTokenPreview}</p>
                  </div>
                )}

                {/* Trusted Devices Registry */}
                <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                      <Smartphone className="h-4 w-4 text-[var(--md-primary)]" />
                      <span>Perangkat Remote Terpercaya ({remoteStatus.activeDeviceCount} aktif)</span>
                    </span>
                    {remoteStatus.activeDeviceCount > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRevokeAllRemoteDevices()}
                        className="text-[11px] font-semibold text-[#9F1239] dark:text-[#FB7185] hover:underline"
                      >
                        Cabut Semua
                      </button>
                    )}
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]">
                    {remoteStatus.devices.length === 0 ? (
                      <p className="p-3 text-[var(--md-on-surface-variant)]">Belum ada perangkat remote terhubung.</p>
                    ) : (
                      remoteStatus.devices.map((d) => (
                        <div key={d.deviceId} className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-[11px]">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[var(--md-on-surface)] truncate">{d.deviceName}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                                  d.online
                                    ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                                    : d.active
                                      ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                                      : 'bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]'
                                }`}
                              >
                                {d.online ? `ONLINE (${d.activeWsCount} WS)` : d.active ? 'TERDAFTAR' : d.revoked ? 'DICABUT' : 'KEDALUWARSA'}
                              </span>
                              <span className="rounded bg-[var(--md-surface-container-high)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                                {d.scope}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--md-on-surface-variant)] truncate">
                              {d.platform} · {d.browserHint} · {d.tokenPreview} v{d.tokenVersion}
                              {d.lastIpHint ? ` · ${d.lastIpHint}` : ''}
                            </p>
                            <p className="text-[11px] text-[var(--md-on-surface-muted)] truncate">
                              Terlihat: {d.lastSeenAtMs ? formatIndonesianDateTime(d.lastSeenAtMs) : '—'} · Kedaluwarsa:{' '}
                              {formatIndonesianDateTime(d.expiresAtMs)}
                            </p>
                          </div>
                          {d.active && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRotateRemoteDeviceToken(d.deviceId)}
                                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-primary)] hover:border-[var(--md-primary)]/50"
                              >
                                Putar Token
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRevokeRemoteDevice(d.deviceId)}
                                className="rounded border border-[#FB7185]/40 px-2 py-1 text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10"
                              >
                                Cabut
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Remote Audit Log */}
                <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2">
                  <span className="font-semibold text-[var(--md-on-surface)]">
                    Audit Log Akses Remote ({remoteStatus.auditLogs.length})
                  </span>
                  <div className="max-h-36 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]">
                    {remoteStatus.auditLogs.length === 0 ? (
                      <p className="p-2.5 text-[11px] text-[var(--md-on-surface-variant)]">Belum ada aktivitas remote internet tercatat.</p>
                    ) : (
                      remoteStatus.auditLogs.slice(0, 20).map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 p-2 text-[11px]">
                          <div className="min-w-0">
                            <p className="font-mono text-[var(--md-on-surface)] truncate">
                              [{a.method}] {a.path}
                            </p>
                            <p className="text-[var(--md-on-surface-variant)] truncate">
                              {a.deviceName} ({a.scope} · {a.transport}) · {a.detail}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ${
                              a.allowed
                                ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                                : 'bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]'
                            }`}
                          >
                            {a.statusCode}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
