import React, { lazy } from 'react';

export interface RetryableLazyOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export class LazyChunkLoadError extends Error {
  readonly exportName: string;
  readonly attempts: number;

  constructor(message: string, exportName: string, attempts: number, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'LazyChunkLoadError';
    this.exportName = exportName;
    this.attempts = attempts;
  }
}

export async function loadNamedModuleWithRetry<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(
  loader: () => Promise<TModule>,
  exportName: TKey,
  options?: RetryableLazyOptions
): Promise<{ default: TModule[TKey] }> {
  const maxRetries = Math.max(0, Math.floor(options?.maxRetries ?? 2));
  const retryDelayMs = Math.max(0, Math.floor(options?.retryDelayMs ?? 180));
  const timeoutMs = Math.max(250, Math.floor(options?.timeoutMs ?? 12_000));

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    try {
      const mod = await new Promise<TModule>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(
            new Error(
              `Batas waktu pemuatan modul "${String(exportName)}" habis (${timeoutMs}ms).`
            )
          );
        }, timeoutMs);

        Promise.resolve()
          .then(() => loader())
          .then(
            (loaded) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolve(loaded);
            },
            (err) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              reject(err);
            }
          );
      });

      const exported = mod?.[exportName];
      if (!exported) {
        throw new Error(`Ekspor komponen "${String(exportName)}" tidak ditemukan di modul.`);
      }
      return { default: exported };
    } catch (err) {
      lastError = err;
      if (attempt <= maxRetries && retryDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
      }
    }
  }

  const baseMessage =
    lastError instanceof Error && lastError.message
      ? lastError.message
      : `Gagal memuat modul "${String(exportName)}".`;
  throw new LazyChunkLoadError(baseMessage, String(exportName), maxRetries + 1, lastError);
}

/**
 * Creates a React.lazy wrapper that automatically retries transient dynamic import failures
 * and clears its internal lazy cache on terminal failure so subsequent ErrorBoundary resets
 * or menu switches can recover cleanly instead of getting stuck on a cached rejection.
 */
export function createRetryableLazyComponent<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(
  loader: () => Promise<TModule>,
  exportName: TKey,
  options?: RetryableLazyOptions
): React.ComponentType<
  React.ComponentProps<
    TModule[TKey] extends React.ComponentType<infer P> ? React.ComponentType<P> : never
  >
> {
  type CompProps = React.ComponentProps<
    TModule[TKey] extends React.ComponentType<infer P> ? React.ComponentType<P> : never
  >;

  let cachedLazy: React.LazyExoticComponent<React.ComponentType<CompProps>> | null = null;

  const ensureLazy = (): React.LazyExoticComponent<React.ComponentType<CompProps>> => {
    if (!cachedLazy) {
      cachedLazy = lazy(async () => {
        try {
          const loaded = await loadNamedModuleWithRetry(loader, exportName, options);
          return {
            default: loaded.default as unknown as React.ComponentType<CompProps>,
          };
        } catch (err) {
          // Critical: clear cached React.lazy instance so retry / menu switch does not stay stuck
          cachedLazy = null;
          throw err;
        }
      });
    }
    return cachedLazy;
  };

  function RetryableLazyBoundaryWrapper(props: CompProps): React.ReactElement {
    const LazyComp = ensureLazy();
    return React.createElement(
      LazyComp as unknown as React.ComponentType<Record<string, unknown>>,
      (props ?? {}) as Record<string, unknown>
    );
  }
  RetryableLazyBoundaryWrapper.displayName = `RetryableLazy(${String(exportName)})`;
  return RetryableLazyBoundaryWrapper;
}

export interface NavigationTransitionInput<TSection extends string = string> {
  currentSection: TSection;
  targetSection: TSection;
  currentEpoch: number;
  currentQrInitialTab?: 'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai';
  nextQrInitialTab?: 'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai';
}

export interface NavigationTransitionOutput<TSection extends string = string> {
  activeSection: TSection;
  navEpoch: number;
  mobileNavOpen: boolean;
  clearPendingRiskyAction: boolean;
  qrToolsInitialTab?: 'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai';
}

export function computeNextNavigationState<TSection extends string = string>(
  input: NavigationTransitionInput<TSection>
): NavigationTransitionOutput<TSection> {
  const nextTab =
    input.nextQrInitialTab !== undefined
      ? input.nextQrInitialTab
      : input.targetSection === 'qr-pdf-tools'
        ? input.currentQrInitialTab
        : undefined;

  return {
    activeSection: input.targetSection,
    navEpoch: input.currentEpoch + 1,
    mobileNavOpen: false,
    clearPendingRiskyAction: true,
    qrToolsInitialTab: nextTab,
  };
}
