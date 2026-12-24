import React, { useCallback, useEffect, useState } from 'react';
import type { AuthPolicyPayload, AuthUserAccount } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { ShieldCheck, UserPlus, Users, X, Ban, CheckCircle2, KeyRound } from 'lucide-react';

interface AdminUsersModalProps {
  open: boolean;
  onClose: () => void;
}

export const AdminUsersModal: React.FC<AdminUsersModalProps> = ({ open, onClose }) => {
  const [users, setUsers] = useState<AuthUserAccount[]>([]);
  const [policy, setPolicy] = useState<AuthPolicyPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newMaxBots, setNewMaxBots] = useState(5);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await controlApiClient.listUsers();
      setUsers(res.users);
      setPolicy(res.policy);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadData();
    }
  }, [open, loadData]);

  if (!open) return null;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await controlApiClient.createUser({
        username: newUsername,
        displayName: newDisplayName || newUsername,
        password: newPassword,
        role: 'USER',
        maxBots: newMaxBots,
      });
      setUsers((prev) => [...prev, created]);
      setNewUsername('');
      setNewDisplayName('');
      setNewPassword('');
      setMsg(`Akun "${created.username}" berhasil dibuat (maks. ${created.maxBots} bot).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal membuat akun pengguna.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDisabled = async (u: AuthUserAccount) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const updated = await controlApiClient.updateUser(u.id, { disabled: !u.disabled });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setMsg(
        updated.disabled
          ? `Akun ${updated.username} dinonaktifkan.`
          : `Akun ${updated.username} diaktifkan kembali.`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui status akun.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (userId: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await controlApiClient.updateUser(userId, { newPassword: resetPasswordInput });
      setResetTargetId(null);
      setResetPasswordInput('');
      setMsg('Kata sandi akun diperbarui dan token sesi lama dicabut.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mereset kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSelfReg = async () => {
    if (!policy) return;
    setBusy(true);
    setErr(null);
    try {
      const next = await controlApiClient.updateAuthPolicy({
        allowSelfRegistration: !policy.allowSelfRegistration,
      });
      setPolicy(next);
      setMsg(
        next.allowSelfRegistration
          ? 'Pendaftaran mandiri dibuka (siapa saja yang punya URL bisa daftar).'
          : 'Mode undangan aktif (hanya Admin yang dapat menambah akun).'
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mengubah kebijakan pendaftaran.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 dark:bg-black/65 backdrop-blur-[6px] p-3 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 shadow-2xl space-y-5 my-2 sm:my-auto">
        <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[var(--md-primary)]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                Kelola Akun Pengguna & Kuota Bot
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Tambahkan teman agar mereka memakai workspace & sesi WhatsApp terisolasi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel pengguna"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {msg && (
          <div className="rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]">
            {err}
          </div>
        )}

        {policy && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[var(--md-on-surface)]">Kebijakan Pendaftaran Akun</p>
              <p className="text-[var(--md-on-surface-variant)]">
                {policy.allowSelfRegistration
                  ? 'Terbuka: Pengunjung bisa membuat akun USER baru dari halaman login.'
                  : 'Mode Undangan (Direkomendasikan): Hanya Admin yang bisa membuat akun baru.'}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleSelfReg()}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                policy.allowSelfRegistration
                  ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                  : 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
              }`}
            >
              {policy.allowSelfRegistration ? 'Tutup Pendaftaran Mandiri' : 'Izinkan Daftar Mandiri'}
            </button>
          </div>
        )}

        {/* Create User Form */}
        <form
          onSubmit={(e) => void handleCreateUser(e)}
          className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs"
        >
          <p className="font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[var(--md-primary)]" />
            <span>Buat Akun Teman Baru</span>
          </p>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="username (huruf kecil)"
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <input
              type="text"
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="Nama Tampilan"
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi (min 8)"
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={25}
                value={newMaxBots}
                onChange={(e) => setNewMaxBots(Math.max(1, Number(e.target.value) || 5))}
                title="Maksimal bot WhatsApp"
                className="w-16 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-2 text-center font-mono text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
              >
                Tambah
              </button>
            </div>
          </div>
        </form>

        {/* Users List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
          {loading ? (
            <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Memuat daftar akun...</p>
          ) : users.length === 0 ? (
            <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada akun pengguna.</p>
          ) : (
            users.map((u) => (
              <div key={u.id} className="p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--md-on-surface)]">{u.displayName}</span>
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">@{u.username}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${
                          u.role === 'ADMIN'
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.disabled && (
                        <span className="rounded border border-[#F43F5E]/45 bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                          NONAKTIF
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                      ID: {u.id} · Kuota Maks: {u.maxBots} bot
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(resetTargetId === u.id ? null : u.id);
                        setResetPasswordInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Reset Sandi</span>
                    </button>
                    {u.id !== 'admin' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleDisabled(u)}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                          u.disabled
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                        }`}
                      >
                        {u.disabled ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Aktifkan</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-3 w-3" />
                            <span>Nonaktifkan</span>
                          </>
                        )}
                      </button>
                    )}
                    {u.id === 'admin' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--md-primary)]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Owner</span>
                      </span>
                    )}
                  </div>
                </div>

                {resetTargetId === u.id && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="password"
                      minLength={8}
                      value={resetPasswordInput}
                      onChange={(e) => setResetPasswordInput(e.target.value)}
                      placeholder="Kata sandi baru (min. 8 karakter)"
                      className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-xs text-[var(--md-on-surface)]"
                    />
                    <button
                      type="button"
                      disabled={busy || resetPasswordInput.length < 8}
                      onClick={() => void handleResetPassword(u.id)}
                      className="rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                    >
                      Simpan
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
