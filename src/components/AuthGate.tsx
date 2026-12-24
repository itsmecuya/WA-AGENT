import React, { useEffect, useState } from 'react';
import {
  clearPendingRemotePairingCode,
  getPendingRemotePairingCode,
  getRemoteToken,
  isRemoteBrowserClient,
  setDashboardToken,
  setOwnerReauthToken,
  setOwnerToken,
  setRemoteToken,
  setSessionToken,
  type AuthStatusPayload,
  type AuthUserAccount,
  type LocalOwnerStatusPayload,
  type LocalRuntimeStatusPayload,
} from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import type { BackendReliabilitySnapshot } from '../core/backendReliability';
import { AppMark } from './AppMark';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Globe,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  Lock,
  LogIn,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Wifi,
} from 'lucide-react';

interface AuthGateProps {
  authStatus: AuthStatusPayload | null;
  ownerSecurity: LocalOwnerStatusPayload | null;
  lanTokenError?: string | null;
  remoteTokenError?: string | null;
  checking: boolean;
  backendOnline: boolean;
  reliabilitySnap?: BackendReliabilitySnapshot | null;
  localRuntimeStatus?: LocalRuntimeStatusPayload | null;
  onRestartLocalRuntime?: () => void;
  onRefreshStatus: () => Promise<void>;
  onAuthenticated: (user: AuthUserAccount, token: string, ownerToken?: string) => void;
  onOwnerUnlocked: () => void;
}

type AuthGateTab = 'login' | 'register' | 'forgot' | 'recovery';
type LoginMethod = 'password' | 'pin';
type RegisterFlavor = 'account' | 'pinOnly';
type ForgotVerifyMethod = 'code' | 'pin';

export const AuthGate: React.FC<AuthGateProps> = ({
  authStatus,
  ownerSecurity,
  lanTokenError,
  remoteTokenError,
  checking,
  backendOnline,
  reliabilitySnap,
  localRuntimeStatus,
  onRestartLocalRuntime,
  onRefreshStatus,
  onAuthenticated,
  onOwnerUnlocked,
}) => {
  const hasExistingAccount = Boolean(authStatus?.hasUsers);
  const hasLocalPin = Boolean(ownerSecurity?.configured || authStatus?.localOwnerConfigured);
  const lockFileUnreadable = Boolean(ownerSecurity?.lockFileUnreadable);
  const keystoreFailed =
    ownerSecurity?.storageMode === 'KEYSTORE_FAILED' ||
    ownerSecurity?.keystoreAvailable === false;
  const keystoreLocalFileWarning =
    !keystoreFailed &&
    ownerSecurity?.storageMode === 'LOCAL_KEY_FILE' &&
    Boolean(ownerSecurity?.keystoreWarning);
  const hasAnyCredential = hasExistingAccount || hasLocalPin || lockFileUnreadable;
  const canSelfRegister = Boolean(
    authStatus?.authEnforced && authStatus.hasUsers && authStatus.allowSelfRegistration
  );
  const pendingRemoteCode = getPendingRemotePairingCode();
  const hasRemoteToken = Boolean(getRemoteToken());
  const isLanTokenGate = Boolean(lanTokenError);
  const isRemoteTokenGate =
    !isLanTokenGate &&
    (Boolean(remoteTokenError) ||
      Boolean(pendingRemoteCode && !hasRemoteToken) ||
      (isRemoteBrowserClient() && !hasRemoteToken && !ownerSecurity?.isRemoteClient));
  const isLanClient = Boolean(ownerSecurity?.isLanClient);
  const isRemoteClient = Boolean(ownerSecurity?.isRemoteClient);

  const [activeTab, setActiveTab] = useState<AuthGateTab>(() =>
    hasAnyCredential ? 'login' : 'register'
  );
  const [loginMethod, setLoginMethod] = useState<LoginMethod>(() =>
    (isRemoteClient && hasLocalPin) || !hasExistingAccount ? 'pin' : 'password'
  );
  const [loginMethodTouched, setLoginMethodTouched] = useState(false);
  const [registerFlavor, setRegisterFlavor] = useState<RegisterFlavor>('account');
  const [forgotVerifyMethod, setForgotVerifyMethod] = useState<ForgotVerifyMethod>('code');

  // Keep landing tab deterministic when async authStatus/ownerSecurity resolves:
  // If account or PIN already exists (or lock file exists/unreadable), never trap owner on registration.
  useEffect(() => {
    if (checking) return;
    if (hasAnyCredential && activeTab === 'register' && !canSelfRegister) {
      setActiveTab('login');
    } else if (!hasAnyCredential && activeTab === 'login') {
      setActiveTab('register');
    }
    if (!loginMethodTouched) {
      if (!hasExistingAccount && hasLocalPin) {
        setLoginMethod('pin');
      } else if (hasExistingAccount && !hasLocalPin) {
        setLoginMethod('password');
      } else if (
        ownerSecurity?.unlocked &&
        authStatus?.authEnforced &&
        !authStatus?.user &&
        hasExistingAccount
      ) {
        setLoginMethod('password');
      } else if (isRemoteClient && hasLocalPin && !ownerSecurity?.unlocked) {
        setLoginMethod('pin');
      }
    }
  }, [
    authStatus?.authEnforced,
    authStatus?.user,
    checking,
    hasAnyCredential,
    hasExistingAccount,
    hasLocalPin,
    canSelfRegister,
    isRemoteClient,
    loginMethodTouched,
    ownerSecurity?.unlocked,
  ]);

  // Account login / registration state
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [optionalPin, setOptionalPin] = useState('');
  const [confirmOptionalPin, setConfirmOptionalPin] = useState('');

  // Local Owner PIN state
  const [ownerName, setOwnerName] = useState(ownerSecurity?.displayName || 'Owner CUYARA');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  // Recovery / Forgot Password state
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [verifyPinInput, setVerifyPinInput] = useState('');
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');
  const [confirmNewRecoveryPassword, setConfirmNewRecoveryPassword] = useState('');
  const [newRecoveryPin, setNewRecoveryPin] = useState('');
  const [confirmRecoveryPin, setConfirmRecoveryPin] = useState('');

  // Post-setup one-time recovery codes confirmation
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null);
  const [pendingAuthAfterCodes, setPendingAuthAfterCodes] = useState<{
    user: AuthUserAccount;
    token: string;
    ownerToken?: string;
  } | null>(null);
  const [savedCodesConfirmed, setSavedCodesConfirmed] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // LAN token manual paste & 6-char pairing claim fallback
  const [lanGateMode, setLanGateMode] = useState<'token' | 'pairing'>('token');
  const [manualLanToken, setManualLanToken] = useState('');
  const [lanPairingCode, setLanPairingCode] = useState('');
  const [lanDeviceLabel, setLanDeviceLabel] = useState('Perangkat LAN');

  // Remote internet pairing & token fallback
  const [remoteGateMode, setRemoteGateMode] = useState<'pairing' | 'token'>('pairing');
  const [remotePairingCode, setRemotePairingCode] = useState(() => pendingRemoteCode || '');
  const [remoteDeviceName, setRemoteDeviceName] = useState('Browser Remote');
  const [manualRemoteToken, setManualRemoteToken] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchTab = (next: AuthGateTab) => {
    setActiveTab(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleCopyRecoveryCodes = async () => {
    if (!generatedCodes) return;
    const text = [
      'WA AGENT — Kode Pemulihan Owner (Sekali Pakai)',
      'Simpan di tempat aman (offline). Jangan bagikan ke orang lain.',
      '',
      ...generatedCodes.map((c, idx) => `${idx + 1}. ${c}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCodes(true);
      window.setTimeout(() => setCopiedCodes(false), 2500);
    } catch {
      setErrorMsg('Gagal menyalin otomatis. Catat 6 kode pemulihan secara manual.');
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await controlApiClient.loginAccount({
        username: username.trim(),
        password,
      });
      setSessionToken(res.token);
      if (res.ownerToken) {
        setOwnerToken(res.ownerToken);
      }
      setPassword('');
      onAuthenticated(res.user, res.token, res.ownerToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Username atau kata sandi salah.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await controlApiClient.loginWithPin(pin);
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setPin('');
      if (res.user && res.token) {
        setSessionToken(res.token);
        onAuthenticated(res.user, res.token, res.ownerToken);
      } else {
        onOwnerUnlocked();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PIN Owner lokal salah.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!hasExistingAccount && registerFlavor === 'pinOnly' && !hasLocalPin) {
      if (pin.trim().length < 6) {
        setErrorMsg('PIN / kata sandi Owner minimal 6 karakter.');
        return;
      }
      if (pin !== confirmPin) {
        setErrorMsg('Konfirmasi PIN / kata sandi tidak cocok.');
        return;
      }
      setBusy(true);
      try {
        const res = await controlApiClient.setupLocalOwner({
          displayName: ownerName.trim() || 'Owner CUYARA',
          pin,
        });
        setOwnerToken(res.ownerToken);
        setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
        setGeneratedCodes(res.recoveryCodes);
        setSavedCodesConfirmed(false);
        setPin('');
        setConfirmPin('');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat PIN Owner lokal.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Kata sandi akun minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    const trimmedOptionalPin = optionalPin.trim();
    if (!hasExistingAccount && !hasLocalPin && trimmedOptionalPin.length > 0) {
      if (trimmedOptionalPin.length < 6) {
        setErrorMsg('PIN Owner lokal minimal 6 karakter.');
        return;
      }
      if (trimmedOptionalPin !== confirmOptionalPin.trim()) {
        setErrorMsg('Konfirmasi PIN Owner lokal tidak cocok.');
        return;
      }
    }

    setBusy(true);
    try {
      if (!hasExistingAccount) {
        const res = await controlApiClient.bootstrapAdmin({
          username: username.trim(),
          displayName: displayName.trim() || 'Owner CUYARA',
          password,
          pin: trimmedOptionalPin || undefined,
        });
        setSessionToken(res.token);
        if (res.ownerToken) {
          setOwnerToken(res.ownerToken);
        }
        if (res.reauthToken) {
          setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
        }
        setPassword('');
        setConfirmPassword('');
        setOptionalPin('');
        setConfirmOptionalPin('');
        if (res.recoveryCodes && res.recoveryCodes.length > 0) {
          setPendingAuthAfterCodes({
            user: res.user,
            token: res.token,
            ownerToken: res.ownerToken,
          });
          setGeneratedCodes(res.recoveryCodes);
          setSavedCodesConfirmed(false);
        } else {
          onAuthenticated(res.user, res.token, res.ownerToken);
        }
        return;
      }

      if (canSelfRegister) {
        const res = await controlApiClient.registerAccount({
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          password,
        });
        setSessionToken(res.token);
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (newRecoveryPassword.length < 8) {
      setErrorMsg('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newRecoveryPassword !== confirmNewRecoveryPassword) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    const trimmedNewPin = newRecoveryPin.trim();
    if (forgotVerifyMethod === 'code' && trimmedNewPin.length > 0) {
      if (trimmedNewPin.length < 6) {
        setErrorMsg('PIN baru minimal 6 karakter.');
        return;
      }
      if (trimmedNewPin !== confirmRecoveryPin.trim()) {
        setErrorMsg('Konfirmasi PIN baru tidak cocok.');
        return;
      }
    }
    setBusy(true);
    try {
      const res = await controlApiClient.recoverOwnerPassword({
        recoveryCode: forgotVerifyMethod === 'code' ? recoveryCodeInput.trim() : undefined,
        currentPin: forgotVerifyMethod === 'pin' ? verifyPinInput : undefined,
        newPassword: newRecoveryPassword,
        newPin: forgotVerifyMethod === 'code' && trimmedNewPin ? trimmedNewPin : undefined,
      });
      setSessionToken(res.token);
      if (res.ownerToken) setOwnerToken(res.ownerToken);
      if (res.reauthToken) setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setRecoveryCodeInput('');
      setVerifyPinInput('');
      setNewRecoveryPassword('');
      setConfirmNewRecoveryPassword('');
      setNewRecoveryPin('');
      setConfirmRecoveryPin('');
      setInfoMsg('Kata sandi akun Owner berhasil diperbarui.');
      onAuthenticated(res.user, res.token, res.ownerToken);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset kata sandi Owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (newRecoveryPin.trim().length < 6) {
      setErrorMsg('PIN / kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newRecoveryPin !== confirmRecoveryPin) {
      setErrorMsg('Konfirmasi PIN / kata sandi baru tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.recoverLocalOwnerPin({
        recoveryCode: recoveryCodeInput.trim(),
        newPin: newRecoveryPin,
      });
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setRecoveryCodeInput('');
      setNewRecoveryPin('');
      setConfirmRecoveryPin('');
      setInfoMsg(
        res.usedMethod === 'WHATSAPP_OWNER_OTP'
          ? 'PIN Owner berhasil direset menggunakan OTP WhatsApp (#pinreset).'
          : `PIN Owner berhasil direset. Sisa kode pemulihan: ${res.remainingRecoveryCodes}.`
      );
      if (!hasExistingAccount) {
        onOwnerUnlocked();
      } else {
        await onRefreshStatus();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pemulihan PIN Owner gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyLanToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = manualLanToken.trim();
    if (!cleaned) {
      setErrorMsg('Masukkan token dashboard dari balasan #DASBOR di WhatsApp.');
      return;
    }
    let extracted = cleaned;
    try {
      if (/^https?:\/\//i.test(cleaned)) {
        const u = new URL(cleaned);
        const dt = u.searchParams.get('dt');
        if (dt) extracted = dt.trim();
      }
    } catch {
      // treat as raw token
    }
    setDashboardToken(extracted);
    setManualLanToken('');
    await onRefreshStatus();
  };

  const handleClaimLanPairing = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanCode = lanPairingCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg('Kode pairing LAN harus terdiri dari 6 karakter.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.claimLanPairing({
        pairingCode: cleanCode,
        deviceLabel: lanDeviceLabel.trim() || 'Perangkat LAN',
      });
      setDashboardToken(res.token);
      setLanPairingCode('');
      await onRefreshStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kode pairing LAN tidak valid atau kedaluwarsa.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimRemotePairing = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanCode = remotePairingCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 8) {
      setErrorMsg('Kode pairing remote harus terdiri dari 8 karakter (contoh: ABCD-EFGH).');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.claimRemotePairing({
        pairingCode: cleanCode,
        deviceName: remoteDeviceName.trim() || 'Browser Remote',
      });
      setRemoteToken(res.token);
      clearPendingRemotePairingCode();
      setRemotePairingCode('');
      setInfoMsg(`Perangkat "${res.device.deviceName}" berhasil dipasangkan (${res.device.scope}).`);
      await onRefreshStatus();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Kode pairing remote tidak valid, sudah dipakai, atau kedaluwarsa.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApplyRemoteToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = manualRemoteToken.trim();
    if (!cleaned) {
      setErrorMsg('Masukkan token remote (cyr_...) atau tempel URL pairing.');
      return;
    }
    try {
      if (/^https?:\/\//i.test(cleaned)) {
        const u = new URL(cleaned);
        const rt = u.searchParams.get('rt');
        const rtPair = u.searchParams.get('rt_pair');
        if (rt) {
          setRemoteToken(rt.trim());
          clearPendingRemotePairingCode();
          setManualRemoteToken('');
          await onRefreshStatus();
          return;
        }
        if (rtPair) {
          setRemotePairingCode(rtPair.trim().toUpperCase());
          setRemoteGateMode('pairing');
          setManualRemoteToken('');
          setInfoMsg('Kode pairing diekstrak dari URL. Klik Verifikasi Kode Pairing.');
          return;
        }
      }
    } catch {
      // treat as raw token
    }
    setRemoteToken(cleaned);
    clearPendingRemotePairingCode();
    setManualRemoteToken('');
    await onRefreshStatus();
  };

  const subtitle = isRemoteTokenGate
    ? 'Akses Remote Control Lintas Jaringan · Pairing & Verifikasi Perangkat'
    : isLanTokenGate
      ? 'Akses Local Web Dashboard (#DASBOR) · Wi-Fi / LAN Privat'
      : generatedCodes
        ? 'Simpan Kode Pemulihan Owner (Sekali Tampil)'
        : lockFileUnreadable
          ? 'Kunci Enkripsi Perangkat Perlu Pemeriksaan'
          : hasAnyCredential
            ? 'Masuk ke Akun Owner · Runtime Lokal Mandiri'
            : 'Setup Awal Akun & Keamanan Owner Lokal';

  return (
    <div className="min-h-screen bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid gap-6 lg:grid-cols-12">
        {/* Left Auth Card */}
        <section className="lg:col-span-7 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
            <div className="flex items-center gap-3">
              <AppMark
                size={34}
                pulseActive={backendOnline}
                pulseTone={backendOnline ? 'success' : 'warning'}
              />
              <div>
                <h1 className="font-display text-xl font-extrabold tracking-tight">
                  WA <span className="text-[var(--md-primary)]">AGENT</span>
                </h1>
                <p className="text-xs text-[var(--md-on-surface-variant)]">{subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onRefreshStatus()}
              title="Periksa ulang status runtime lokal"
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[var(--md-primary)] ${checking ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>

          {!backendOnline && !isLanTokenGate && (() => {
            const lcState =
              localRuntimeStatus?.state === 'ERROR' || reliabilitySnap?.lifecycleState === 'ERROR'
                ? 'ERROR'
                : localRuntimeStatus?.state === 'RESTARTING' ||
                    reliabilitySnap?.lifecycleState === 'RESTARTING'
                  ? 'RESTARTING'
                  : localRuntimeStatus?.state === 'STARTING' ||
                      localRuntimeStatus?.state === 'EXTRACTING' ||
                      reliabilitySnap?.lifecycleState === 'STARTING'
                    ? 'STARTING'
                    : 'UNAVAILABLE';
            const isTransitional = lcState === 'STARTING' || lcState === 'RESTARTING';
            const diag = reliabilitySnap?.lastError;
            return (
              <div
                className={`rounded-xl border p-4 text-xs space-y-2.5 ${
                  lcState === 'ERROR' || lcState === 'UNAVAILABLE'
                    ? 'border-[#FB7185]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                    : 'border-[#FBBF24]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {lcState === 'ERROR'
                        ? 'Runtime Node.js Lokal Mengalami Error'
                        : lcState === 'RESTARTING'
                          ? 'Memulihkan Koneksi Runtime Node.js...'
                          : lcState === 'STARTING'
                            ? 'Menyiapkan Runtime Lokal di Perangkat...'
                            : 'Backend Node.js Lokal Belum Merespons'}
                    </span>
                  </div>
                  <span className="rounded border border-current/30 px-1.5 py-0.5 font-mono text-[11px] uppercase">
                    {localRuntimeStatus?.state || reliabilitySnap?.lifecycleState || lcState}
                  </span>
                </div>
                {localRuntimeStatus?.lastError || diag?.message ? (
                  <div className="rounded-lg border border-current/25 bg-[var(--md-surface-dim)]/70 px-3 py-2 space-y-1 font-mono text-[11px] text-[var(--md-on-surface)] break-words">
                    <p>{localRuntimeStatus?.lastError || diag?.message}</p>
                    {diag && (
                      <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                        [{diag.localTime}] {diag.category}
                        {diag.endpoint ? ` · ${diag.endpoint}` : ''}
                        {diag.correlationId ? ` · id:${diag.correlationId}` : ''}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                    {isTransitional
                      ? 'WA AGENT berjalan mandiri langsung di HP Anda melalui 127.0.0.1 tanpa VPS. Layanan sedang disiapkan dan akan terhubung otomatis dalam beberapa detik.'
                      : 'Pemeriksaan kesiapan backend belum menerima respons. Ketuk Coba Lagi atau Restart Runtime Lokal di bawah ini.'}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void onRefreshStatus()}
                    disabled={checking}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-current/45 bg-[var(--md-surface-dim)]/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 text-[var(--md-primary)] ${checking ? 'animate-spin' : ''}`} />
                    <span>Coba Lagi</span>
                  </button>
                  {onRestartLocalRuntime && (
                    <button
                      type="button"
                      onClick={onRestartLocalRuntime}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-current/45 bg-[var(--md-surface-dim)]/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]"
                    >
                      <RefreshCw className="h-3 w-3 text-[var(--md-primary)]" />
                      <span>Restart Runtime Lokal</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {checking ? (
            <div className="py-10 text-center text-xs text-[var(--md-on-surface-variant)]">
              Memeriksa kesiapan backend lokal, akun, dan keamanan runtime...
            </div>
          ) : isLanTokenGate ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-4 space-y-1.5">
                <p className="font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2">
                  <Wifi className="h-4 w-4 shrink-0" />
                  <span>Token Local Web Dashboard Diperlukan / Kedaluwarsa</span>
                </p>
                <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                  {lanTokenError ||
                    'Buka tautan lengkap yang dikirim bot saat Owner mengetik #DASBOR di WhatsApp, tempel token akses, atau klaim kode pairing 6 karakter dari HP host.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setLanGateMode('token');
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    lanGateMode === 'token'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  Token / URL #DASBOR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanGateMode('pairing');
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    lanGateMode === 'pairing'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  Kode Pairing 6 Karakter
                </button>
              </div>
              {errorMsg && (
                <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]">
                  {errorMsg}
                </div>
              )}
              {lanGateMode === 'token' ? (
                <form onSubmit={(e) => void handleApplyLanToken(e)} className="space-y-3">
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">
                      Token atau URL <code className="font-mono text-[var(--md-primary)]">#DASBOR</code>
                    </label>
                    <input
                      type="password"
                      value={manualLanToken}
                      onChange={(e) => setManualLanToken(e.target.value)}
                      placeholder="cyd_... atau tempel URL http://192.168.x.x:port/?dt=..."
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Masuk ke Dashboard LAN</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleClaimLanPairing(e)} className="space-y-3">
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">Kode Pairing LAN (6 Karakter)</label>
                    <input
                      type="text"
                      value={lanPairingCode}
                      onChange={(e) => setLanPairingCode(e.target.value.toUpperCase())}
                      placeholder="Misal: A7K9M2"
                      maxLength={8}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono tracking-widest uppercase text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">Label Perangkat (Opsional)</label>
                    <input
                      type="text"
                      value={lanDeviceLabel}
                      onChange={(e) => setLanDeviceLabel(e.target.value)}
                      placeholder="Laptop / Tablet Kasir"
                      maxLength={60}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                  >
                    <Wifi className="h-4 w-4" />
                    <span>{busy ? 'Memverifikasi Kode...' : 'Klaim Kode & Masuk Dashboard LAN'}</span>
                  </button>
                </form>
              )}
            </div>
          ) : isRemoteTokenGate ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 space-y-1.5">
                <p className="font-semibold text-[var(--md-primary)] flex items-center gap-2">
                  <Globe className="h-4 w-4 shrink-0" />
                  <span>Verifikasi Perangkat Remote Internet Diperlukan</span>
                </p>
                <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                  {remoteTokenError ||
                    'Pindai QR atau masukkan Kode Pairing 8 karakter yang dibuat dari HP server WA AGENT untuk mengakses dashboard dari jaringan berbeda.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRemoteGateMode('pairing');
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    remoteGateMode === 'pairing'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  Kode Pairing (8 Karakter)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRemoteGateMode('token');
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    remoteGateMode === 'token'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  Token Manual (cyr_...)
                </button>
              </div>
              {errorMsg && (
                <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]">
                  {infoMsg}
                </div>
              )}
              {remoteGateMode === 'pairing' ? (
                <form onSubmit={(e) => void handleClaimRemotePairing(e)} className="space-y-3">
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">
                      Kode Pairing Remote (8 Karakter)
                    </label>
                    <input
                      type="text"
                      value={remotePairingCode}
                      onChange={(e) => setRemotePairingCode(e.target.value.toUpperCase())}
                      placeholder="ABCD-EFGH"
                      maxLength={12}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono tracking-widest uppercase text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">
                      Identitas Perangkat Ini
                    </label>
                    <input
                      type="text"
                      value={remoteDeviceName}
                      onChange={(e) => setRemoteDeviceName(e.target.value)}
                      placeholder="Misal: HP B Seluler / Laptop Kerja"
                      maxLength={60}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !backendOnline}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                  >
                    <Globe className="h-4 w-4" />
                    <span>{busy ? 'Memverifikasi Pairing...' : 'Verifikasi & Hubungkan Remote'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleApplyRemoteToken(e)} className="space-y-3">
                  <div>
                    <label className="block text-[var(--md-on-surface-variant)] mb-1">
                      Token Perangkat Remote (<code className="font-mono text-[var(--md-primary)]">cyr_...</code>)
                    </label>
                    <input
                      type="password"
                      value={manualRemoteToken}
                      onChange={(e) => setManualRemoteToken(e.target.value)}
                      placeholder="cyr_... atau tempel URL pairing"
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Masuk dengan Token Remote</span>
                  </button>
                </form>
              )}
            </div>
          ) : generatedCodes ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 space-y-1.5">
                <p className="font-semibold text-[var(--md-primary)] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>PIN Owner Lokal & Kode Pemulihan Siap</span>
                </p>
                <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                  Simpan 6 kode pemulihan sekali pakai di bawah ini di tempat aman (offline). Kode
                  ini digunakan untuk pemulihan PIN Owner dan reset kata sandi akun lokal jika Anda
                  lupa.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-sm text-[var(--md-on-surface)]">
                {generatedCodes.map((code) => (
                  <div
                    key={code}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-center tracking-wider"
                  >
                    {code}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleCopyRecoveryCodes()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
              >
                <Copy className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                <span>{copiedCodes ? 'Tersalin ke Clipboard!' : 'Salin Semua Kode Pemulihan'}</span>
              </button>

              <label className="flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={savedCodesConfirmed}
                  onChange={(e) => setSavedCodesConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[var(--md-primary)]"
                />
                <span className="text-[var(--md-on-surface-variant)]">
                  Saya sudah mencatat / menyimpan kode pemulihan ini dengan aman dan paham bahwa saya
                  juga bisa mengetik <code className="font-mono text-[var(--md-primary)]">#pinreset</code> dari
                  WhatsApp Owner di HP host.
                </span>
              </label>

              <button
                type="button"
                disabled={!savedCodesConfirmed}
                onClick={() => {
                  const pending = pendingAuthAfterCodes;
                  setGeneratedCodes(null);
                  setPendingAuthAfterCodes(null);
                  if (pending) {
                    onAuthenticated(pending.user, pending.token, pending.ownerToken);
                  } else {
                    onOwnerUnlocked();
                  }
                }}
                className="w-full rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
              >
                Lanjut ke WA AGENT
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {keystoreFailed && (
                <div className="rounded-xl border border-[#F43F5E]/55 bg-[#F43F5E]/12 p-3.5 text-xs space-y-1.5">
                  <p className="font-semibold text-[#9F1239] dark:text-[#FB7185] flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>
                      Android Keystore Tidak Tersedia / Gagal
                      {ownerSecurity?.keystoreErrorCode && ownerSecurity.keystoreErrorCode !== 'NONE'
                        ? ` (${ownerSecurity.keystoreErrorCode})`
                        : ''}
                    </span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                    {ownerSecurity?.keystoreWarning ||
                      'Master key hardware Keystore tidak dapat dibuka. Operasi sensitif dan penyimpanan rahasia diblokir secara aman tanpa fallback plaintext.'}
                  </p>
                </div>
              )}

              {keystoreLocalFileWarning && (
                <div className="rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Mode Kunci File Lokal (Non-Keystore)</span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">{ownerSecurity?.keystoreWarning}</p>
                </div>
              )}

              {isLanClient && hasLocalPin && (
                <div className="rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-primary)]/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-[var(--md-primary)] flex items-center gap-2">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>Verifikasi PIN Owner Diperlukan untuk Sesi LAN (#DASBOR)</span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                    Token LAN telah tervalidasi, tetapi akses dashboard tetap memerlukan verifikasi PIN Owner lokal.
                  </p>
                </div>
              )}

              {isRemoteClient && hasLocalPin && (
                <div className="rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-[var(--md-primary)] flex items-center gap-2">
                    <Globe className="h-4 w-4 shrink-0" />
                    <span>Verifikasi PIN Owner Diperlukan untuk Sesi Remote Internet</span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                    Perangkat remote <strong className="text-[var(--md-on-surface)]">{ownerSecurity?.remoteDeviceName || 'Terpercaya'}</strong> terhubung ({ownerSecurity?.remoteScope || 'OPERATOR'}). Masukkan PIN Owner untuk membuka kontrol dashboard.
                  </p>
                </div>
              )}

              {ownerSecurity?.unlocked &&
                authStatus?.authEnforced &&
                !authStatus?.user &&
                hasExistingAccount && (
                  <div className="rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1">
                    <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      PIN Owner Terverifikasi — Sesi Akun Diperlukan
                    </p>
                    <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                      Cookie sesi akun tidak terbaca pada permintaan berikutnya (periksa apakah
                      proxy mengizinkan cookie HttpOnly), atau silakan masuk menggunakan{' '}
                      <strong>Username &amp; Sandi</strong> akun Owner.
                    </p>
                  </div>
                )}

              {lockFileUnreadable && (
                <div className="rounded-xl border border-[#F43F5E]/45 bg-[#F43F5E]/10 p-3.5 text-xs space-y-1.5">
                  <p className="font-semibold text-[#9F1239] dark:text-[#FB7185] flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>File PIN Terenkripsi Tidak Dapat Dibuka (Data Tetap Disimpan)</span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                    {ownerSecurity?.lockFileError ||
                      'Kunci dekripsi PIN Owner gagal dibaca. WA AGENT TIDAK menghapus akun atau sesi WhatsApp Anda.'}
                  </p>
                </div>
              )}

              {/* Primary Navigation Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    activeTab === 'login'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span>Masuk</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    activeTab === 'register'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Daftar Akun</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('forgot')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    activeTab === 'forgot'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Lupa Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('recovery')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    activeTab === 'recovery'
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <LifeBuoy className="h-3.5 w-3.5 shrink-0" />
                  <span>Pemulihan Akun</span>
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]">
                  {infoMsg}
                </div>
              )}

              {/* TAB 1: MASUK KE AKUN OWNER */}
              {activeTab === 'login' && (
                <div className="space-y-4 text-xs">
                  {!hasExistingAccount && !hasLocalPin ? (
                    <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-4 space-y-2.5">
                      <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">Belum Ada Akun atau PIN Owner</p>
                      <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                        Perangkat ini belum memiliki akun Owner atau PIN lokal. Silakan buat akun
                        Owner terlebih dahulu lewat menu <strong>Daftar Akun</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchTab('register')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Buka Daftar Akun Baru</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {hasExistingAccount && hasLocalPin && (
                        <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setLoginMethodTouched(true);
                              setLoginMethod('password');
                              setErrorMsg(null);
                            }}
                            className={`rounded-md px-3 py-1.5 font-semibold ${
                              loginMethod === 'password'
                                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                                : 'text-[var(--md-on-surface-variant)]'
                            }`}
                          >
                            Username & Sandi
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLoginMethodTouched(true);
                              setLoginMethod('pin');
                              setErrorMsg(null);
                            }}
                            className={`rounded-md px-3 py-1.5 font-semibold ${
                              loginMethod === 'pin'
                                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                                : 'text-[var(--md-on-surface-variant)]'
                            }`}
                          >
                            PIN Owner Lokal
                          </button>
                        </div>
                      )}

                      {hasExistingAccount && (loginMethod === 'password' || !hasLocalPin) ? (
                        <form onSubmit={(e) => void handlePasswordLogin(e)} className="space-y-3.5">
                          {authStatus?.primaryOwnerDisplayName && (
                            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 flex items-center justify-between">
                              <div>
                                <p className="text-[11px] text-[var(--md-on-surface-variant)]">Akun Terdaftar</p>
                                <p className="font-semibold text-sm text-[var(--md-on-surface)]">
                                  {authStatus.primaryOwnerDisplayName}
                                </p>
                              </div>
                              <Lock className="h-4 w-4 text-[var(--md-primary)]" />
                            </div>
                          )}
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Username</label>
                            <input
                              type="text"
                              required
                              autoComplete="username"
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              placeholder="username akun owner"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Kata Sandi</label>
                            <input
                              type="password"
                              required
                              autoComplete="current-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Masukkan kata sandi akun"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy || !backendOnline}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 transition-all"
                          >
                            <KeyRound className="h-4 w-4" />
                            <span>{busy ? 'Memverifikasi...' : 'Masuk ke Akun Owner'}</span>
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={(e) => void handlePinLogin(e)} className="space-y-3.5">
                          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 flex items-center justify-between">
                            <div>
                              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Owner Lokal Terdaftar</p>
                              <p className="font-semibold text-sm text-[var(--md-on-surface)]">
                                {ownerSecurity?.displayName ||
                                  authStatus?.primaryOwnerDisplayName ||
                                  'Owner CUYARA'}
                              </p>
                            </div>
                            <Lock className="h-5 w-5 text-[var(--md-primary)]" />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">
                              PIN / Kata Sandi Owner Lokal
                            </label>
                            <input
                              type="password"
                              required
                              autoFocus
                              autoComplete="current-password"
                              value={pin}
                              onChange={(e) => setPin(e.target.value)}
                              placeholder="Masukkan PIN Owner lokal Anda"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy || !backendOnline}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                          >
                            <KeyRound className="h-4 w-4" />
                            <span>{busy ? 'Memverifikasi PIN...' : 'Masuk dengan PIN Owner'}</span>
                          </button>
                        </form>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--md-on-surface-variant)]">
                        <button
                          type="button"
                          onClick={() => switchTab('forgot')}
                          className="text-[var(--md-primary)] hover:underline"
                        >
                          Lupa password?
                        </button>
                        <button
                          type="button"
                          onClick={() => switchTab('recovery')}
                          className="text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:underline"
                        >
                          Pemulihan akun & #pinreset
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 2: DAFTAR AKUN BARU (OPT-IN / FIRST-RUN ONLY) */}
              {activeTab === 'register' && (
                <div className="space-y-4 text-xs">
                  {hasExistingAccount && !canSelfRegister ? (
                    <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
                      <p className="font-semibold text-[var(--md-on-surface)]">
                        Akun Owner Sudah Terdaftar ({authStatus?.primaryOwnerDisplayName || 'Owner'})
                      </p>
                      <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                        Pendaftaran akun baru otomatis ditutup karena akun Owner sudah ada di
                        perangkat ini dan pendaftaran publik dinonaktifkan. WA AGENT menjaga
                        akun dan sesi WhatsApp Anda agar tidak tertimpa saat restart.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => switchTab('login')}
                          className="rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                        >
                          Masuk ke Akun Owner
                        </button>
                        <button
                          type="button"
                          onClick={() => switchTab('forgot')}
                          className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                        >
                          Lupa Password
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {!hasExistingAccount && !hasLocalPin && (
                        <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setRegisterFlavor('account');
                              setErrorMsg(null);
                            }}
                            className={`rounded-md px-3 py-1.5 font-semibold ${
                              registerFlavor === 'account'
                                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                                : 'text-[var(--md-on-surface-variant)]'
                            }`}
                          >
                            Akun Owner + PIN
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRegisterFlavor('pinOnly');
                              setErrorMsg(null);
                            }}
                            className={`rounded-md px-3 py-1.5 font-semibold ${
                              registerFlavor === 'pinOnly'
                                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                                : 'text-[var(--md-on-surface-variant)]'
                            }`}
                          >
                            PIN Owner Lokal Saja
                          </button>
                        </div>
                      )}

                      {!hasExistingAccount && registerFlavor === 'pinOnly' && !hasLocalPin ? (
                        <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
                          <div className="rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3.5 space-y-1">
                            <p className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                              <ShieldCheck className="h-4 w-4 text-[var(--md-primary)]" />
                              <span>Buat PIN Owner Lokal (Tanpa Akun Username)</span>
                            </p>
                            <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                              PIN disimpan terenkripsi di perangkat ini{' '}
                              {ownerSecurity?.keystoreBacked
                                ? '(dilindungi Android Keystore)'
                                : '(AES-256-GCM lokal)'}
                              .
                            </p>
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Nama Owner</label>
                            <input
                              type="text"
                              value={ownerName}
                              onChange={(e) => setOwnerName(e.target.value)}
                              placeholder="Owner CUYARA"
                              maxLength={48}
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">
                              PIN / Kata Sandi Lokal (min. 6 karakter)
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              maxLength={64}
                              autoComplete="new-password"
                              value={pin}
                              onChange={(e) => setPin(e.target.value)}
                              placeholder="Minimal 6 digit/karakter"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">
                              Konfirmasi PIN / Kata Sandi
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              maxLength={64}
                              autoComplete="new-password"
                              value={confirmPin}
                              onChange={(e) => setConfirmPin(e.target.value)}
                              placeholder="Ulangi PIN / kata sandi"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy || !backendOnline}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            <span>
                              {busy ? 'Menyimpan Enkripsi...' : 'Simpan PIN Owner & Buat Kode Pemulihan'}
                            </span>
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
                          <div className="rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3.5 space-y-1">
                            <p className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                              <UserPlus className="h-4 w-4 text-[var(--md-primary)]" />
                              <span>
                                {!hasExistingAccount
                                  ? 'Buat Akun Owner Utama'
                                  : 'Daftar Akun Pengguna Baru'}
                              </span>
                            </p>
                            <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                              {!hasExistingAccount
                                ? 'Setelah akun dibuat, aplikasi akan selalu meminta login dan tidak akan memaksa daftar ulang saat restart.'
                                : 'Akun baru akan masuk sebagai user standar.'}
                            </p>
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Username</label>
                            <input
                              type="text"
                              required
                              autoComplete="username"
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              placeholder={!hasExistingAccount ? 'owner.cuya' : 'username baru'}
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Nama Tampilan</label>
                            <input
                              type="text"
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              placeholder="Owner CUYARA"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">
                              Kata Sandi Akun (min. 8 karakter)
                            </label>
                            <input
                              type="password"
                              required
                              minLength={8}
                              autoComplete="new-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Minimal 8 karakter"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--md-on-surface-variant)] mb-1">Ulangi Kata Sandi</label>
                            <input
                              type="password"
                              required
                              minLength={8}
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Ulangi kata sandi"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>

                          {!hasExistingAccount && !hasLocalPin && !isLanClient && (
                            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2.5">
                              <p className="font-semibold text-[var(--md-on-surface)]">
                                PIN Owner Lokal (Opsional, Disarankan untuk Login Cepat & Pemulihan)
                              </p>
                              <div className="grid sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[var(--md-on-surface-variant)] mb-1">
                                    PIN Lokal (min. 6 karakter)
                                  </label>
                                  <input
                                    type="password"
                                    minLength={6}
                                    maxLength={64}
                                    autoComplete="new-password"
                                    value={optionalPin}
                                    onChange={(e) => setOptionalPin(e.target.value)}
                                    placeholder="Opsional (mis. 6 digit)"
                                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[var(--md-on-surface-variant)] mb-1">Ulangi PIN</label>
                                  <input
                                    type="password"
                                    minLength={6}
                                    maxLength={64}
                                    autoComplete="new-password"
                                    value={confirmOptionalPin}
                                    onChange={(e) => setConfirmOptionalPin(e.target.value)}
                                    placeholder="Ulangi PIN jika diisi"
                                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={busy || !backendOnline}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 transition-all"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            <span>
                              {busy
                                ? 'Menyimpan Akun...'
                                : !hasExistingAccount
                                  ? 'Buat Akun Owner & Masuk'
                                  : 'Daftar & Masuk'}
                            </span>
                          </button>
                        </form>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 3: LUPA PASSWORD */}
              {activeTab === 'forgot' && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-[var(--md-on-surface-variant)] leading-relaxed space-y-1">
                    <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      Reset Kata Sandi Offline / Lokal (Tanpa Email Server)
                    </p>
                    <p>
                      WA AGENT berjalan mandiri 100% lokal di HP Anda tanpa server email
                      eksternal. Reset kata sandi hanya dapat dilakukan dari HP host (
                      <code className="font-mono text-[var(--md-on-surface)]">127.0.0.1</code>) dengan bukti
                      kepemilikan: <strong>Kode Pemulihan (CYR-XXXX-XXXX)</strong>,{' '}
                      <strong>OTP WhatsApp (#pinreset)</strong>, atau <strong>PIN Owner Lokal</strong>.
                    </p>
                  </div>

                  {!hasExistingAccount ? (
                    <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
                      <p className="font-semibold text-[var(--md-on-surface)]">
                        Belum Ada Akun Username / Password yang Terdaftar
                      </p>
                      <p className="text-[var(--md-on-surface-variant)]">
                        Jika Anda hanya memakai PIN Owner Lokal dan lupa PIN, gunakan tab{' '}
                        <strong>Pemulihan Akun</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchTab(hasLocalPin ? 'recovery' : 'register')}
                        className="rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                      >
                        {hasLocalPin ? 'Buka Pemulihan PIN Owner' : 'Buat Akun Owner'}
                      </button>
                    </div>
                  ) : !hasLocalPin ? (
                    <div className="rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 space-y-2">
                      <p className="font-semibold text-[#9F1239] dark:text-[#FB7185]">
                        Metode Pemulihan Lokal Belum Aktif
                      </p>
                      <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
                        Akun ini dibuat tanpa mengaktifkan PIN Owner Lokal & Kode Pemulihan. Karena
                        tidak ada email reset pada runtime offline, sistem tidak mengizinkan reset
                        kata sandi tanpa verifikasi kepemilikan. Silakan masuk dengan kata sandi
                        saat ini lalu aktifkan PIN Owner Lokal di panel Keamanan.
                      </p>
                    </div>
                  ) : isLanClient ? (
                    <div className="rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 text-[var(--md-on-surface-variant)]">
                      Demi keamanan, reset kata sandi hanya dapat dijalankan langsung dari aplikasi
                      WA AGENT di HP host (<code className="font-mono text-[var(--md-on-surface)]">127.0.0.1</code>
                      ), bukan melalui browser LAN.
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleForgotPasswordSubmit(e)} className="space-y-3.5">
                      <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotVerifyMethod('code');
                            setErrorMsg(null);
                          }}
                          className={`rounded-md px-3 py-1.5 font-semibold ${
                            forgotVerifyMethod === 'code'
                              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                              : 'text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          Kode Pemulihan / #pinreset
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotVerifyMethod('pin');
                            setErrorMsg(null);
                          }}
                          className={`rounded-md px-3 py-1.5 font-semibold ${
                            forgotVerifyMethod === 'pin'
                              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                              : 'text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          Verifikasi PIN Owner
                        </button>
                      </div>

                      {forgotVerifyMethod === 'code' ? (
                        <div>
                          <label className="block text-[var(--md-on-surface-variant)] mb-1">
                            Kode Pemulihan (CYR-XXXX-XXXX) atau OTP #pinreset
                          </label>
                          <input
                            type="text"
                            required
                            value={recoveryCodeInput}
                            onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                            placeholder="CYR-XXXX-XXXX"
                            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[var(--md-on-surface-variant)] mb-1">
                            PIN Owner Lokal Saat Ini
                          </label>
                          <input
                            type="password"
                            required
                            value={verifyPinInput}
                            onChange={(e) => setVerifyPinInput(e.target.value)}
                            placeholder="Masukkan PIN Owner lokal Anda"
                            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[var(--md-on-surface-variant)] mb-1">
                          Kata Sandi Baru (min. 8 karakter)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={newRecoveryPassword}
                          onChange={(e) => setNewRecoveryPassword(e.target.value)}
                          placeholder="Masukkan kata sandi baru"
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--md-on-surface-variant)] mb-1">
                          Konfirmasi Kata Sandi Baru
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={confirmNewRecoveryPassword}
                          onChange={(e) => setConfirmNewRecoveryPassword(e.target.value)}
                          placeholder="Ulangi kata sandi baru"
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                        />
                      </div>

                      {forgotVerifyMethod === 'code' && (
                        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 space-y-2">
                          <p className="text-[var(--md-on-surface-variant)]">
                            Opsional: isi jika sekalian ingin mengganti PIN Owner Lokal
                          </p>
                          <div className="grid sm:grid-cols-2 gap-2">
                            <input
                              type="password"
                              minLength={6}
                              maxLength={64}
                              value={newRecoveryPin}
                              onChange={(e) => setNewRecoveryPin(e.target.value)}
                              placeholder="PIN baru (opsional)"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                            <input
                              type="password"
                              minLength={6}
                              maxLength={64}
                              value={confirmRecoveryPin}
                              onChange={(e) => setConfirmRecoveryPin(e.target.value)}
                              placeholder="Ulangi PIN baru"
                              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy || !backendOnline}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{busy ? 'Memverifikasi & Mereset...' : 'Reset Kata Sandi & Masuk'}</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 4: PEMULIHAN AKUN & #PINRESET */}
              {activeTab === 'recovery' && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2">
                    <p className="font-semibold text-[var(--md-on-surface)]">Status Keamanan Lokal</p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                      <div>
                        Akun Owner:{' '}
                        <strong className="text-[var(--md-on-surface)]">
                          {hasExistingAccount ? 'Terdaftar' : 'Belum ada'}
                        </strong>
                      </div>
                      <div>
                        PIN Lokal:{' '}
                        <strong className="text-[var(--md-on-surface)]">
                          {hasLocalPin ? 'Aktif' : 'Belum aktif'}
                        </strong>
                      </div>
                      <div>
                        Kode Pemulihan:{' '}
                        <strong className="text-[var(--md-on-surface)]">
                          {ownerSecurity?.remainingRecoveryCodes ?? 0} tersisa
                        </strong>
                      </div>
                      <div>
                        Enkripsi:{' '}
                        <strong className="text-[var(--md-on-surface)]">
                          {ownerSecurity?.keystoreBacked ? 'Android Keystore' : 'AES-256-GCM'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-[var(--md-on-surface-variant)] leading-relaxed space-y-1.5">
                    <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">Cara Pemulihan Resmi (Offline / Host)</p>
                    <p>
                      1. Masukkan salah satu <strong className="text-[var(--md-on-surface)]">Kode Pemulihan</strong>{' '}
                      (<code className="font-mono text-[var(--md-primary)]">CYR-XXXX-XXXX</code>), atau
                    </p>
                    <p>
                      2. Kirim perintah <code className="font-mono text-[var(--md-primary)]">#pinreset</code>{' '}
                      dari nomor WhatsApp Owner (hanya Owner yang diizinkan) untuk mendapat OTP 5
                      menit.{' '}
                      {ownerSecurity?.whatsappRecoveryPending && (
                        <span className="text-[var(--md-primary)] font-semibold">
                          OTP WhatsApp aktif terdeteksi!
                        </span>
                      )}
                    </p>
                    <p>
                      Pemulihan hanya diterima dari HP host (<code className="font-mono text-[var(--md-on-surface)]">127.0.0.1</code>
                      ) dan tidak pernah menghapus session WhatsApp maupun konfigurasi bot.
                    </p>
                  </div>

                  {hasLocalPin ? (
                    <form onSubmit={(e) => void handleRecoverPinSubmit(e)} className="space-y-3">
                      <div>
                        <label className="block text-[var(--md-on-surface-variant)] mb-1">
                          Kode Pemulihan / OTP #pinreset
                        </label>
                        <input
                          type="text"
                          required
                          value={recoveryCodeInput}
                          onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                          placeholder="CYR-XXXX-XXXX"
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--md-on-surface-variant)] mb-1">
                          PIN Owner Baru (min. 6 karakter)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          maxLength={64}
                          value={newRecoveryPin}
                          onChange={(e) => setNewRecoveryPin(e.target.value)}
                          placeholder="Masukkan PIN baru"
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--md-on-surface-variant)] mb-1">Ulangi PIN Owner Baru</label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          maxLength={64}
                          value={confirmRecoveryPin}
                          onChange={(e) => setConfirmRecoveryPin(e.target.value)}
                          placeholder="Ulangi PIN baru"
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy || !backendOnline}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{busy ? 'Memulihkan PIN...' : 'Reset PIN Owner'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-[var(--md-on-surface-variant)]">
                      PIN Owner Lokal belum diaktifkan pada perangkat ini. Jika Anda sudah punya akun
                      username/password, masuk lewat tab <strong>Masuk</strong> lalu aktifkan PIN
                      Owner di menu Keamanan agar kode pemulihan &{' '}
                      <code className="font-mono text-[var(--md-primary)]">#pinreset</code> tersedia.
                    </div>
                  )}

                  {hasExistingAccount && hasLocalPin && (
                    <button
                      type="button"
                      onClick={() => switchTab('forgot')}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]"
                    >
                      Butuh reset kata sandi akun? Buka Lupa Password →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Quick Guide */}
        <aside className="lg:col-span-5 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/90 p-6 space-y-4 text-xs">
          <h2 className="font-display text-base font-bold text-[var(--md-on-surface)] flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[var(--md-primary)]" />
            <span>Runtime Lokal Mandiri</span>
          </h2>
          <ol className="space-y-3 text-[var(--md-on-surface-variant)]">
            <li className="flex gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--md-on-surface)]">1. Tanpa VPS & Server Eksternal:</strong> Setiap
                HP menjalankan Node.js & Baileys secara lokal lewat{' '}
                <code className="font-mono text-[var(--md-on-surface)]">127.0.0.1</code> dengan token internal
                runtime.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--md-on-surface)]">2. Persistensi Akun & PIN:</strong> Akun Owner
                dan PIN lokal disimpan persisten. Restart aplikasi akan selalu mengarahkan ke halaman{' '}
                <strong>Masuk</strong>, bukan pendaftaran ulang.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--md-on-surface)]">3. Local Web Dashboard (#DASBOR):</strong> Ketik{' '}
                <code className="font-mono text-[var(--md-primary)]">#DASBOR</code> di WhatsApp Owner untuk
                membuka dashboard di Wi-Fi yang sama dengan token bertempo.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--md-on-surface)]">4. Pemulihan Aman (Offline):</strong> Simpan 6
                kode pemulihan atau ketik <code className="font-mono text-[var(--md-primary)]">#pinreset</code>{' '}
                dari WhatsApp Owner (hanya berlaku di HP host).
              </span>
            </li>
          </ol>
        </aside>
      </div>
    </div>
  );
};
