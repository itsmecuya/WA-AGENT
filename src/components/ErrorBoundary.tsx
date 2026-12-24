import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  retryLabel?: string;
  backToDashboardLabel?: string;
  resetKey?: string | number;
  fullScreen?: boolean;
  onReset?: () => void;
  onBackToDashboard?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw =
      error instanceof Error && typeof error.message === 'string' && error.message.trim()
        ? error.message.trim()
        : 'Terjadi kesalahan saat menampilkan halaman.';
    return {
      hasError: true,
      errorMessage: raw.slice(0, 220),
    };
  }

  componentDidCatch(error: unknown): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[CUYARA ErrorBoundary]', error instanceof Error ? error.message : String(error));
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.title ?? 'Tampilan gagal dimuat';
    const description =
      this.props.description ??
      'Terjadi kendala saat merender komponen. Data WhatsApp dan sesi Anda tetap aman.';
    const retryLabel = this.props.retryLabel ?? 'Muat Ulang';

    const card = (
      <div
        role="alert"
        className="w-full max-w-lg rounded-2xl lg-modal-glass p-6 text-left"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h2 className="font-display text-base font-semibold text-[var(--md-on-surface)]">{title}</h2>
            <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">{description}</p>
            {this.state.errorMessage && (
              <p className="mt-2 truncate rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                {this.state.errorMessage}
              </p>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {this.props.onBackToDashboard && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                this.props.onBackToDashboard?.();
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50"
            >
              <span>{this.props.backToDashboardLabel ?? 'Kembali ke Dashboard'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{retryLabel}</span>
          </button>
        </div>
      </div>
    );

    if (this.props.fullScreen) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[var(--md-surface-dim)] p-6 text-[var(--md-on-surface)]">
          {card}
        </div>
      );
    }

    return <div className="flex min-h-[260px] w-full items-center justify-center p-4">{card}</div>;
  }
}
