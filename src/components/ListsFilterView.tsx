import React, { useState } from 'react';
import type { AutoReadStoryConfig, SyncedContact } from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor, normalizePhoneNumberInput } from '../core/botBridge';
import { ShieldBan, ShieldCheck, Star, Plus, Trash2, Info, Users } from 'lucide-react';

interface ListsFilterViewProps {
  config: AutoReadStoryConfig;
  contacts: SyncedContact[];
  onUpdateConfig: (patch: Partial<AutoReadStoryConfig>) => Promise<void>;
}

export const ListsFilterView: React.FC<ListsFilterViewProps> = ({
  config,
  contacts,
  onUpdateConfig,
}) => {
  const lang = config.language;
  const [blackInput, setBlackInput] = useState('');
  const [whiteInput, setWhiteInput] = useState('');
  const [priorityInput, setPriorityInput] = useState('');
  const [blackError, setBlackError] = useState<string | null>(null);
  const [whiteError, setWhiteError] = useState<string | null>(null);
  const [priorityError, setPriorityError] = useState<string | null>(null);

  const priorityNumbers = config.priorityNumbers ?? [];

  const filterModeLabel =
    config.whiteList.length > 0
      ? lang === 'id'
        ? 'Mode Whitelist Aktif — Hanya nomor di Whitelist yang statusnya dibaca'
        : 'Whitelist Mode Active — Only numbers in Whitelist are processed'
      : config.blackList.length > 0
      ? lang === 'id'
        ? 'Mode Blacklist Aktif — Semua kontak dibaca kecuali yang ada di Blacklist'
        : 'Blacklist Mode Active — All contacts processed except those in Blacklist'
      : lang === 'id'
      ? 'Mode Semua Kontak — Blacklist & Whitelist kosong, semua kontak dibaca'
      : 'All Contacts Mode — Both lists empty, all contacts processed';

  const handleAddNumber = (
    target: 'blackList' | 'whiteList' | 'priorityNumbers',
    rawValue: string
  ) => {
    const normalized = normalizePhoneNumberInput(rawValue);
    const setErr =
      target === 'blackList'
        ? setBlackError
        : target === 'whiteList'
        ? setWhiteError
        : setPriorityError;
    if (normalized.length < 7) {
      setErr(
        lang === 'id'
          ? 'Masukkan nomor WhatsApp minimal 7 digit (mis. 6281234567890).'
          : 'Enter a valid phone number (min. 7 digits).'
      );
      return;
    }
    setErr(null);
    const current = config[target] ?? [];
    if (current.includes(normalized)) {
      setErr(lang === 'id' ? 'Nomor sudah terdaftar di daftar ini.' : 'Number already in list.');
      return;
    }
    void onUpdateConfig({ [target]: [...current, normalized] });
    if (target === 'blackList') setBlackInput('');
    else if (target === 'whiteList') setWhiteInput('');
    else setPriorityInput('');
  };

  const handleRemoveNumber = (
    target: 'blackList' | 'whiteList' | 'priorityNumbers',
    num: string
  ) => {
    const current = config[target] ?? [];
    void onUpdateConfig({ [target]: current.filter((item) => item !== num) });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 flex items-start gap-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
        <div className="space-y-1 text-xs">
          <p className="font-semibold text-[var(--md-on-surface)]">{filterModeLabel}</p>
          <p className="text-[var(--md-on-surface-variant)]">
            {lang === 'id'
              ? 'Sesuai perilaku WA AGENT: jika whiteList tidak kosong, hanya nomor whiteList yang dibaca. Nomor Prioritas (#prioritas) meneruskan otomatis chat personal, story, anti-delete, dan anti-edit ke tujuan aktif (#tujuan).'
              : 'Matches WA AGENT behavior: if whiteList is non-empty, only whiteList numbers are read. Priority numbers (#prioritas) automatically forward personal chats, stories, anti-delete, and anti-edit reports to the active target (#tujuan).'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Blacklist Card */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <ShieldBan className="h-4 w-4 text-[#9F1239] dark:text-[#FB7185]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                Blacklist ({config.blackList.length})
              </h2>
            </div>
            {config.blackList.length > 0 && (
              <button
                type="button"
                onClick={() => void onUpdateConfig({ blackList: [] })}
                className="text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline"
              >
                {lang === 'id' ? 'Kosongkan' : 'Clear'}
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddNumber('blackList', blackInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={blackInput}
              onChange={(e) => setBlackInput(e.target.value)}
              placeholder="6281234567890"
              aria-label="Add number to blacklist"
              className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
            </button>
          </form>

          {blackError && (
            <p role="alert" className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
              {blackError}
            </p>
          )}

          {config.blackList.length === 0 ? (
            <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id' ? 'Belum ada nomor di Blacklist.' : 'No numbers in Blacklist.'}
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {config.blackList.map((num) => (
                <li
                  key={num}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono text-[var(--md-on-surface)]">
                    {formatPhoneWithSensor(num, config.sensorNomor)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNumber('blackList', num)}
                    aria-label={`Remove ${num} from blacklist`}
                    className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Whitelist Card */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                Whitelist ({config.whiteList.length})
              </h2>
            </div>
            {config.whiteList.length > 0 && (
              <button
                type="button"
                onClick={() => void onUpdateConfig({ whiteList: [] })}
                className="text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline"
              >
                {lang === 'id' ? 'Kosongkan' : 'Clear'}
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddNumber('whiteList', whiteInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={whiteInput}
              onChange={(e) => setWhiteInput(e.target.value)}
              placeholder="6281234567890"
              aria-label="Add number to whitelist"
              className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
            </button>
          </form>

          {whiteError && (
            <p role="alert" className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
              {whiteError}
            </p>
          )}

          {config.whiteList.length === 0 ? (
            <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id' ? 'Belum ada nomor di Whitelist.' : 'No numbers in Whitelist.'}
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {config.whiteList.map((num) => (
                <li
                  key={num}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono text-[var(--md-on-surface)]">
                    {formatPhoneWithSensor(num, config.sensorNomor)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNumber('whiteList', num)}
                    aria-label={`Remove ${num} from whitelist`}
                    className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Priority Numbers (#prioritas) Card */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                {lang === 'id'
                  ? `Prioritas (${priorityNumbers.length})`
                  : `Priority (${priorityNumbers.length})`}
              </h2>
            </div>
            {priorityNumbers.length > 0 && (
              <button
                type="button"
                onClick={() => void onUpdateConfig({ priorityNumbers: [] })}
                className="text-xs text-[#9F1239] dark:text-[#FB7185] hover:underline"
              >
                {lang === 'id' ? 'Kosongkan' : 'Clear'}
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddNumber('priorityNumbers', priorityInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={priorityInput}
              onChange={(e) => setPriorityInput(e.target.value)}
              placeholder="6281234567890"
              aria-label="Add number to priority list"
              className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
            </button>
          </form>

          {priorityError && (
            <p role="alert" className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
              {priorityError}
            </p>
          )}

          {priorityNumbers.length === 0 ? (
            <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-6 text-center text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? 'Belum ada nomor Prioritas (#prioritas add nomor).'
                : 'No Priority numbers (#prioritas add number).'}
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {priorityNumbers.map((num) => (
                <li
                  key={num}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono text-[#92400E] dark:text-[#FBBF24]">
                    {formatPhoneWithSensor(num, config.sensorNomor)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNumber('priorityNumbers', num)}
                    aria-label={`Remove ${num} from priority list`}
                    className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick Pick from Synced Contacts */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <Users className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
              {lang === 'id'
                ? 'Pilih Cepat dari Kontak Tersinkron'
                : 'Quick Pick from Synced Contacts'}
            </h3>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? 'Tambahkan kontak langsung ke Blacklist, Whitelist, atau Nomor Prioritas.'
                : 'Add contacts directly to Blacklist, Whitelist, or Priority list.'}
            </p>
          </div>
        </div>

        <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
          {contacts.map((contact) => {
            const inBlack = config.blackList.includes(contact.phoneNumber);
            const inWhite = config.whiteList.includes(contact.phoneNumber);
            const inPriority = priorityNumbers.includes(contact.phoneNumber);
            return (
              <div
                key={contact.jid}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--md-on-surface)]">{contact.name}</p>
                  <p className="font-mono text-[var(--md-on-surface-variant)]">
                    {formatPhoneWithSensor(contact.phoneNumber, config.sensorNomor)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={inBlack}
                    onClick={() => handleAddNumber('blackList', contact.phoneNumber)}
                    className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[#9F1239] dark:text-[#FB7185] hover:border-[#FB7185]/60 disabled:opacity-40"
                  >
                    {inBlack ? 'In Blacklist' : '+ Blacklist'}
                  </button>
                  <button
                    type="button"
                    disabled={inWhite}
                    onClick={() => handleAddNumber('whiteList', contact.phoneNumber)}
                    className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60 disabled:opacity-40"
                  >
                    {inWhite ? 'In Whitelist' : '+ Whitelist'}
                  </button>
                  <button
                    type="button"
                    disabled={inPriority}
                    onClick={() => handleAddNumber('priorityNumbers', contact.phoneNumber)}
                    className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1 text-xs font-medium text-[#92400E] dark:text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-40"
                  >
                    {inPriority ? 'In Prioritas' : '+ Prioritas'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
