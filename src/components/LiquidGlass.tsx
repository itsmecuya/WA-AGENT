import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, RefreshCw, X } from 'lucide-react';
import { CORE_TONE_CLASSES, type CoreThemeTone } from '../core/designTokens';

/**
 * WA AGENT — Liquid Glass × Material You Design System Primitives
 *
 * Pairs dynamic Material 3 Expressive tonal palettes (--md-*) with optical
 * frosted glass surfaces, rounded pill actions, specular rims, and
 * graceful backdrop-filter fallbacks.
 */

export interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  subtle?: boolean;
  compact?: boolean;
  as?: 'section' | 'div' | 'article';
}

export function GlassCard({
  children,
  className = '',
  elevated = false,
  subtle = false,
  compact = false,
  as: Tag = 'section',
}: GlassCardProps) {
  const surfaceClass = subtle
    ? 'lg-surface-subtle'
    : elevated
      ? 'lg-surface-elevated'
      : 'lg-surface';
  return (
    <Tag
      className={`rounded-[24px] ${surfaceClass} ${compact ? 'p-4' : 'p-5 sm:p-6'} ${className}`}
    >
      {children}
    </Tag>
  );
}

export interface GlassPanelProps {
  children: React.ReactNode;
  className?: string;
}

export function GlassPanel({ children, className = '' }: GlassPanelProps) {
  return (
    <div className={`rounded-[18px] lg-surface-subtle p-4 ${className}`}>
      {children}
    </div>
  );
}

export interface GlassNavigationProps {
  children: React.ReactNode;
  ariaLabel: string;
  className?: string;
}

export function GlassNavigation({
  children,
  ariaLabel,
  className = '',
}: GlassNavigationProps) {
  return (
    <nav aria-label={ariaLabel} className={`lg-nav-glass ${className}`}>
      {children}
    </nav>
  );
}

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export function GlassButton({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: GlassButtonProps) {
  const variantCls =
    variant === 'primary'
      ? 'border-transparent bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold hover:brightness-105'
      : variant === 'danger'
        ? 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185] font-medium hover:bg-[#F43F5E]/25'
        : variant === 'outline'
          ? 'border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-medium hover:brightness-110'
          : variant === 'ghost'
            ? 'border-transparent bg-transparent text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)]'
            : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/85 text-[var(--md-on-surface)] font-medium hover:border-[var(--md-outline)] hover:bg-[var(--md-surface-container-highest)]';

  const sizeCls =
    size === 'sm'
      ? 'min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5'
      : size === 'lg'
        ? 'min-h-[44px] px-6 py-2.5 text-sm gap-2'
        : 'min-h-[40px] px-5 py-2 text-xs sm:text-sm gap-2';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`cuyara-btn-interactive inline-flex items-center justify-center rounded-full border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 disabled:opacity-45 ${variantCls} ${sizeCls} ${className}`}
      {...rest}
    >
      {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export interface GlassIconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
}

export function GlassIconButton({
  label,
  active = false,
  children,
  className = '',
  type = 'button',
  ...rest
}: GlassIconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={rest.title ?? label}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 disabled:opacity-45 ${
        active
          ? 'border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
          : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-on-surface)]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface FocusWrapInput {
  currentIndex: number;
  totalCount: number;
  shiftKey: boolean;
}

/**
 * Computes which focusable element index should receive focus when Tab / Shift+Tab
 * reaches the boundary of a modal or drawer focus trap. Returns null when the
 * browser can perform normal sequential tab movement inside the container.
 */
export function computeFocusTrapWrapIndex({
  currentIndex,
  totalCount,
  shiftKey,
}: FocusWrapInput): number | null {
  if (totalCount <= 0) return null;
  if (currentIndex < 0) return shiftKey ? totalCount - 1 : 0;
  if (shiftKey && currentIndex === 0) return totalCount - 1;
  if (!shiftKey && currentIndex === totalCount - 1) return 0;
  return null;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

let activeScrollLockCount = 0;
let savedBodyOverflow = '';

export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => undefined;
  }
  if (activeScrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeScrollLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeScrollLockCount = Math.max(0, activeScrollLockCount - 1);
    if (activeScrollLockCount === 0) {
      document.body.style.overflow = savedBodyOverflow;
      savedBodyOverflow = '';
    }
  };
}

export function getActiveBodyScrollLockCount(): number {
  return activeScrollLockCount;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true'
  );
}

export function useDialogAccessibility({
  open,
  onClose,
  containerRef,
  closeOnEscape = true,
  initialFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  containerRef: React.RefObject<HTMLElement | null>;
  closeOnEscape?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === 'undefined' || typeof document === 'undefined') return;

    const triggerEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const releaseScrollLock = acquireBodyScrollLock();

    const focusTimer = window.requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      if (initialFocusRef?.current && container.contains(initialFocusRef.current)) {
        initialFocusRef.current.focus();
        return;
      }
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && closeOnEscape) {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;
      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const currentIndex = focusables.indexOf(document.activeElement as HTMLElement);
      const wrapIndex = computeFocusTrapWrapIndex({
        currentIndex,
        totalCount: focusables.length,
        shiftKey: e.shiftKey,
      });
      if (wrapIndex !== null) {
        e.preventDefault();
        focusables[wrapIndex].focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      releaseScrollLock();
      if (triggerEl && triggerEl.isConnected) {
        triggerEl.focus();
      }
    };
  }, [open, closeOnEscape, containerRef, initialFocusRef]);
}

export interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
  closeOnBackdrop = true,
  closeOnEscape = true,
  initialFocusRef,
}: GlassModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const reactId = React.useId();
  const titleId = `${reactId}-modal-title`;
  const subtitleId = subtitle ? `${reactId}-modal-subtitle` : undefined;

  useDialogAccessibility({
    open,
    onClose,
    containerRef: panelRef,
    closeOnEscape,
    initialFocusRef,
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[6px]"
      role="presentation"
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitleId}
        tabIndex={-1}
        className={`flex max-h-[calc(100dvh-2rem)] w-full ${maxWidthClass} flex-col rounded-[28px] lg-modal-glass overflow-hidden focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-base font-bold text-[var(--md-on-surface)]">
              {title}
            </h2>
            {subtitle ? (
              <p id={subtitleId} className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <GlassIconButton label="Close dialog" onClick={onClose} className="h-9 w-9">
            <X className="h-4 w-4" aria-hidden="true" />
          </GlassIconButton>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export interface GlassDrawerProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  side?: 'left' | 'right';
  widthClass?: string;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}

export function GlassDrawer({
  open,
  onClose,
  ariaLabel,
  side = 'right',
  widthClass = 'max-w-xl',
  closeOnBackdrop = true,
  closeOnEscape = true,
  initialFocusRef,
  children,
}: GlassDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);

  useDialogAccessibility({
    open,
    onClose,
    containerRef: drawerRef,
    closeOnEscape,
    initialFocusRef,
  });

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex ${side === 'left' ? 'justify-start' : 'justify-end'} bg-black/65 backdrop-blur-[6px]`}
      role="presentation"
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`flex h-dvh max-h-dvh w-full ${widthClass} flex-col lg-modal-glass focus:outline-none ${
          side === 'left' ? 'rounded-r-[28px] border-r border-l-0' : 'rounded-l-[28px] border-l border-r-0'
        } border-[var(--md-outline-variant)]`}
      >
        {children}
      </aside>
    </div>
  );
}

export type GlassInputProps = React.InputHTMLAttributes<HTMLInputElement>;

export function GlassInput({ className = '', ...rest }: GlassInputProps) {
  return (
    <input
      className={`w-full min-h-[40px] rounded-[16px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] transition-colors focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/25 disabled:opacity-50 ${className}`}
      {...rest}
    />
  );
}

export type GlassSelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export function GlassSelect({ className = '', children, ...rest }: GlassSelectProps) {
  return (
    <select
      className={`min-h-[40px] rounded-[16px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2 text-sm text-[var(--md-on-surface)] transition-colors focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/25 disabled:opacity-50 ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

export interface GlassTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

export interface GlassTabsProps<T extends string> {
  items: GlassTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function GlassTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = '',
}: GlassTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/90 p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/65 ${
              active
                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface GlassStatusBadgeProps {
  label: string;
  tone?: CoreThemeTone;
  icon?: React.ReactNode;
  className?: string;
}

export function GlassStatusBadge({
  label,
  tone = 'neutral',
  icon,
  className = '',
}: GlassStatusBadgeProps) {
  const cls = CORE_TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${cls.surface} ${cls.border} ${cls.text} ${className}`}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
}

export interface GlassTooltipProps {
  content: string;
  children: React.ReactNode;
}

export function GlassTooltip({ content, children }: GlassTooltipProps) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-highest)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}

export interface GlassDropdownOption {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
}

export interface GlassDropdownProps {
  label: string;
  options: GlassDropdownOption[];
  icon?: React.ReactNode;
}

export function GlassDropdown({ label, options, icon }: GlassDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent | MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const pointerEventName = typeof window !== 'undefined' && 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
    window.addEventListener(pointerEventName, onPointerDown as EventListener);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(pointerEventName, onPointerDown as EventListener);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="cuyara-btn-interactive inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/85 px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] whitespace-nowrap shrink-0 hover:border-[var(--md-outline)] hover:bg-[var(--md-surface-container-highest)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75"
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 min-w-[180px] rounded-[20px] lg-modal-glass p-1.5"
        >
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                opt.onSelect();
              }}
              className="flex w-full items-center gap-2 rounded-full px-3 py-2 text-left text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)]"
            >
              {opt.icon}
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface GlassSectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function GlassSectionHeader({
  title,
  subtitle,
  action,
  className = '',
}: GlassSectionHeaderProps) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold tracking-tight text-[var(--md-on-surface)] sm:text-lg [text-wrap:balance]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)] sm:text-sm">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export interface GlassLoadingStateProps {
  label?: string;
  rows?: number;
  className?: string;
}

export function GlassLoadingState({
  label = 'Loading…',
  rows = 3,
  className = '',
}: GlassLoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-[24px] lg-surface p-6 space-y-3 ${className}`}
    >
      <div className="flex items-center gap-2.5 text-xs text-[var(--md-on-surface-variant)]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--md-primary)]/25 border-t-[var(--md-primary)]" />
        <span>{label}</span>
      </div>
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-3 rounded-full bg-black/[0.04] dark:bg-white/[0.06]"
            style={{ width: `${Math.max(45, 95 - idx * 14)}%` }}
          />
        ))}
      </div>
    </div>
  );
}
