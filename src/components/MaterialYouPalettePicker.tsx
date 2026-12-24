import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { MATERIAL_YOU_SEEDS, type MaterialYouSeedId } from '../core/designTokens';

export interface MaterialYouPalettePickerProps {
  value: MaterialYouSeedId;
  language: 'id' | 'en';
  onChange: (next: MaterialYouSeedId) => void;
}

export function MaterialYouPalettePicker({
  value,
  language,
  onChange,
}: MaterialYouPalettePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const isId = language === 'id';
  const activeSeed =
    MATERIAL_YOU_SEEDS.find((seed) => seed.id === value) ?? MATERIAL_YOU_SEEDS[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent | MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const pointerEventName = typeof window !== 'undefined' && 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
    window.addEventListener(pointerEventName, handlePointerDown as EventListener);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener(pointerEventName, handlePointerDown as EventListener);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={isId ? 'Pilih palet warna Material You' : 'Choose Material You palette'}
        title={`${isId ? 'Tema' : 'Theme'}: ${isId ? activeSeed.labelId : activeSeed.labelEn}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        className={`inline-flex h-9 w-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1.5 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
          open
            ? 'border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
            : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-on-surface)]'
        }`}
      >
        <Palette className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
        <span
          className="hidden sm:inline-block h-2.5 w-2.5 rounded-full ring-1 ring-black/15 dark:ring-white/25"
          style={{ backgroundColor: activeSeed.primarySwatch }}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={isId ? 'Palet Liquid Glass × Material You' : 'Liquid Glass × Material You Palettes'}
          className="absolute right-0 z-40 mt-2 w-60 rounded-[24px] lg-modal-glass p-2.5"
        >
          <div className="px-2.5 pt-1 pb-2 border-b border-[var(--md-outline-variant)]">
            <p className="font-display text-xs font-bold text-[var(--md-on-surface)]">
              {isId ? 'Material You × Glass' : 'Material You × Glass'}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
              {isId ? 'Warna tonal dinamis' : 'Dynamic tonal accent seed'}
            </p>
          </div>
          <div className="mt-1.5 space-y-1">
            {MATERIAL_YOU_SEEDS.map((seed) => {
              const active = seed.id === value;
              return (
                <button
                  key={seed.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onChange(seed.id);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-3 rounded-full px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${
                    active
                      ? 'm3-active-pill font-semibold'
                      : 'text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent'
                  }`}
                >
                  <span
                    className="relative flex h-6 w-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15 dark:ring-white/20"
                    aria-hidden="true"
                  >
                    <span
                      className="h-full w-1/2"
                      style={{ backgroundColor: seed.primarySwatch }}
                    />
                    <span
                      className="h-full w-1/2"
                      style={{ backgroundColor: seed.containerSwatch }}
                    />
                  </span>
                  <span className="flex-1 truncate">{isId ? seed.labelId : seed.labelEn}</span>
                  {active && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
