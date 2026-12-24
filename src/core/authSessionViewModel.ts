import type {
  AuthSessionStatus,
  BotLanguage,
  BotRuntimeInfo,
} from './autoReadStoryTypes';
import type { BackendReliabilitySnapshot } from './backendReliability';
import type { LocalRuntimeStatusPayload } from './apiBase';
import { UI_COPY } from './i18n';

export type ResolvedUiAuthSessionState =
  | 'CHECKING'
  | 'MISSING'
  | 'PRESENT'
  | 'VALID'
  | 'INVALID'
  | 'RESTORING';

export interface AuthSessionDisplayModel {
  state: ResolvedUiAuthSessionState;
  hasSavedSession: boolean;
  label: string;
  toneClass: string;
}

export function hasPersistedBotSession(info?: Partial<BotRuntimeInfo> | null): boolean {
  if (!info) return false;
  if (
    info.authSessionStatus === 'AUTH_SESSION_INVALID' ||
    info.connectionState === 'LOGGED_OUT' ||
    info.unifiedConnectionState === 'SESSION_INVALID'
  ) {
    return false;
  }
  return Boolean(
    info.sessionExists ||
      info.sessionPersisted ||
      info.sessionRegistered ||
      info.authSessionStatus === 'AUTH_SESSION_VALID' ||
      info.authSessionStatus === 'AUTH_SESSION_PRESENT' ||
      info.authSessionStatus === 'AUTH_SESSION_RESTORING'
  );
}

export function resolveAuthSessionDisplay(options: {
  info?: Partial<BotRuntimeInfo> | null;
  hydrated: boolean;
  language: BotLanguage;
}): AuthSessionDisplayModel {
  const { info, hydrated, language } = options;
  const copy = UI_COPY[language];
  const explicitStatus: AuthSessionStatus | undefined = info?.authSessionStatus;
  const hasSaved = hasPersistedBotSession(info);

  if (
    explicitStatus === 'AUTH_SESSION_INVALID' ||
    info?.connectionState === 'LOGGED_OUT' ||
    info?.unifiedConnectionState === 'SESSION_INVALID'
  ) {
    return {
      state: 'INVALID',
      hasSavedSession: false,
      label:
        language === 'id'
          ? 'Sesi keluar / perlu pairing ulang'
          : 'Session logged out (re-pair required)',
      toneClass: 'font-medium text-[var(--lg-error-text)]',
    };
  }

  if (
    explicitStatus === 'AUTH_SESSION_RESTORING' ||
    info?.unifiedConnectionState === 'SESSION_RESTORING'
  ) {
    return {
      state: 'RESTORING',
      hasSavedSession: true,
      label:
        language === 'id'
          ? 'Tersimpan · Memulihkan sesi…'
          : 'Saved · Restoring session…',
      toneClass: 'font-medium text-[var(--lg-info-text)]',
    };
  }

  if (hasSaved || explicitStatus === 'AUTH_SESSION_VALID' || explicitStatus === 'AUTH_SESSION_PRESENT') {
    return {
      state: explicitStatus === 'AUTH_SESSION_PRESENT' ? 'PRESENT' : 'VALID',
      hasSavedSession: true,
      label:
        explicitStatus === 'AUTH_SESSION_PRESENT'
          ? language === 'id'
            ? 'Tersimpan (verifikasi sesi)'
            : 'Saved (verifying session)'
          : copy.dashboard.sessionPresent,
      toneClass: 'font-medium text-[var(--lg-success-text)]',
    };
  }

  if (!hydrated && !info?.isMock) {
    return {
      state: 'CHECKING',
      hasSavedSession: false,
      label:
        language === 'id' ? 'Memeriksa status sesi…' : 'Checking auth session…',
      toneClass: 'font-medium text-[var(--md-on-surface-variant)]',
    };
  }

  return {
    state: 'MISSING',
    hasSavedSession: false,
    label: copy.dashboard.sessionMissing,
    toneClass: 'text-[var(--lg-warning-text)]',
  };
}

export function shouldDisplayBackendStatusBanner(params: {
  isMock: boolean;
  hydrated: boolean;
  backendReachable: boolean;
  reliabilitySnap: BackendReliabilitySnapshot;
  localRuntimeStatus?: LocalRuntimeStatusPayload | null;
  nowMs?: number;
}): boolean {
  if (params.isMock) return false;
  const state = params.reliabilitySnap.lifecycleState;
  const hostState = String(params.localRuntimeStatus?.state ?? '').toUpperCase();
  if (state === 'ERROR' || hostState === 'ERROR') {
    return true;
  }
  if (state === 'UNAVAILABLE' || !params.backendReachable) {
    return true;
  }
  if (state === 'RESTARTING') {
    return true;
  }
  if (state === 'STARTING') {
    const bootStarted = params.reliabilitySnap.bootStartedAtMs ?? 0;
    const elapsed = bootStarted > 0 ? (params.nowMs ?? Date.now()) - bootStarted : 0;
    // Avoid flashing a noisy banner during normal sub-2.5s reopen warmup.
    return elapsed > 2_500;
  }
  return false;
}

export function isIntentionalBotStop(info?: Partial<BotRuntimeInfo> | null): boolean {
  if (!info) return false;
  if (
    info.connectionState === 'LOGGED_OUT' ||
    info.unifiedConnectionState === 'SESSION_INVALID' ||
    info.authSessionStatus === 'AUTH_SESSION_INVALID'
  ) {
    return false;
  }
  if (info.stoppedByUser === true) return true;
  if (info.desiredState === 'STOPPED') return true;
  if (
    info.desiredState === undefined &&
    info.stoppedByUser === undefined &&
    (info.runtimeState === 'STOPPED' || info.unifiedConnectionState === 'STOPPED') &&
    !info.lastError
  ) {
    return true;
  }
  return false;
}

export function shouldShowDisconnectAlertBanner(options: {
  info?: Partial<BotRuntimeInfo> | null;
  notifyDisconnect: boolean;
  hasSavedSession: boolean;
}): boolean {
  const { info, notifyDisconnect, hasSavedSession } = options;
  if (!notifyDisconnect || !info || info.isMock || !hasSavedSession) {
    return false;
  }
  if (info.connectionState === 'DISCONNECTED' && isIntentionalBotStop(info)) {
    return false;
  }
  return (
    info.connectionState === 'DISCONNECTED' ||
    info.connectionState === 'ERROR' ||
    info.connectionState === 'RECONNECTING' ||
    info.connectionState === 'NETWORK_OFFLINE'
  );
}

export function isStartBotButtonDisabled(
  info?: Partial<BotRuntimeInfo> | null,
  busy = false
): boolean {
  return Boolean(busy || info?.connectionState === 'CONNECTED');
}

