import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasPersistedBotSession,
  isIntentionalBotStop,
  isStartBotButtonDisabled,
  resolveAuthSessionDisplay,
  shouldShowDisconnectAlertBanner,
  shouldDisplayBackendStatusBanner,
} from './authSessionViewModel.ts';
import { BackendReliabilityController } from './backendReliability.ts';

test('authSessionViewModel distinguishes checking, saved/valid, restoring, invalid, and missing states accurately', () => {
  // Unhydrated initial state must show checking rather than falsely claiming "Belum ada sesi"
  const unhydrated = resolveAuthSessionDisplay({
    info: {
      isMock: false,
      sessionExists: false,
      connectionState: 'DISCONNECTED',
    },
    hydrated: false,
    language: 'id',
  });
  assert.equal(unhydrated.state, 'CHECKING');
  assert.match(unhydrated.label, /Memeriksa status sesi/i);

  // Hydrated missing session shows sessionMissing
  const hydratedMissing = resolveAuthSessionDisplay({
    info: {
      isMock: false,
      sessionExists: false,
      authSessionStatus: 'AUTH_SESSION_MISSING',
      connectionState: 'DISCONNECTED',
    },
    hydrated: true,
    language: 'id',
  });
  assert.equal(hydratedMissing.state, 'MISSING');
  assert.equal(hydratedMissing.hasSavedSession, false);

  // Saved session via authSessionStatus / sessionPersisted / sessionRegistered resolves to saved even if sessionExists was stale
  const savedFromStatus = resolveAuthSessionDisplay({
    info: {
      isMock: false,
      sessionExists: false,
      sessionPersisted: true,
      authSessionStatus: 'AUTH_SESSION_VALID',
      connectionState: 'DISCONNECTED',
    },
    hydrated: true,
    language: 'id',
  });
  assert.equal(savedFromStatus.state, 'VALID');
  assert.equal(savedFromStatus.hasSavedSession, true);
  assert.equal(
    hasPersistedBotSession({
      sessionExists: false,
      authSessionStatus: 'AUTH_SESSION_VALID',
    }),
    true
  );

  // Restoring session resolves cleanly
  const restoring = resolveAuthSessionDisplay({
    info: {
      isMock: false,
      sessionExists: true,
      authSessionStatus: 'AUTH_SESSION_RESTORING',
      unifiedConnectionState: 'SESSION_RESTORING',
      connectionState: 'RECONNECTING',
    },
    hydrated: true,
    language: 'id',
  });
  assert.equal(restoring.state, 'RESTORING');
  assert.equal(restoring.hasSavedSession, true);

  // Logged out / invalid session overrides stale flags
  const loggedOut = resolveAuthSessionDisplay({
    info: {
      isMock: false,
      sessionExists: true,
      authSessionStatus: 'AUTH_SESSION_INVALID',
      connectionState: 'LOGGED_OUT',
    },
    hydrated: true,
    language: 'id',
  });
  assert.equal(loggedOut.state, 'INVALID');
  assert.equal(loggedOut.hasSavedSession, false);
});

test('BackendReliabilityController & banner visibility avoid false error flashes on normal startup while surfacing real failures', () => {
  const ctrl = new BackendReliabilityController();
  const bootMs = Date.now();
  ctrl.markStarting(bootMs);

  // Host reports transient STOPPED with no lastError immediately after reopen -> stays STARTING during initial warmup
  ctrl.handleLocalRuntimeStatusUpdate({
    state: 'STOPPED',
    port: 0,
    lastError: null,
    startedAtMs: bootMs,
  });
  assert.equal(ctrl.getSnapshot().lifecycleState, 'STARTING');
  assert.equal(ctrl.getSnapshot().reachable, true);

  // Banner suppressed during < 2500ms initial STARTING warmup
  assert.equal(
    shouldDisplayBackendStatusBanner({
      isMock: false,
      hydrated: false,
      backendReachable: true,
      reliabilitySnap: ctrl.getSnapshot(),
      nowMs: bootMs + 500,
    }),
    false
  );

  // Banner surfaces if STARTING exceeds 2.5s
  assert.equal(
    shouldDisplayBackendStatusBanner({
      isMock: false,
      hydrated: false,
      backendReachable: true,
      reliabilitySnap: ctrl.getSnapshot(),
      nowMs: bootMs + 3000,
    }),
    true
  );

  // Real ERROR surfaces immediately
  ctrl.handleLocalRuntimeStatusUpdate({
    state: 'ERROR',
    port: 0,
    lastError: 'Node process crashed with exit code 1',
  });
  assert.equal(ctrl.getSnapshot().lifecycleState, 'ERROR');
  assert.equal(
    shouldDisplayBackendStatusBanner({
      isMock: false,
      hydrated: false,
      backendReachable: false,
      reliabilitySnap: ctrl.getSnapshot(),
      nowMs: bootMs + 100,
    }),
    true
  );
});

test('isStartBotButtonDisabled keeps Start Bot actionable during recovery, offline, and connecting states unless CONNECTED or busy', () => {
  assert.equal(isStartBotButtonDisabled({ connectionState: 'DISCONNECTED' }, false), false);
  assert.equal(isStartBotButtonDisabled({ connectionState: 'ERROR' }, false), false);
  assert.equal(isStartBotButtonDisabled({ connectionState: 'NETWORK_OFFLINE' }, false), false);
  assert.equal(
    isStartBotButtonDisabled(
      { connectionState: 'DISCONNECTED', unifiedConnectionState: 'SESSION_RESTORING' },
      false
    ),
    false
  );
  assert.equal(isStartBotButtonDisabled({ connectionState: 'CONNECTING' }, false), false);
  assert.equal(isStartBotButtonDisabled({ connectionState: 'RECONNECTING' }, false), false);
  assert.equal(isStartBotButtonDisabled({ connectionState: 'CONNECTED' }, false), true);
  assert.equal(isStartBotButtonDisabled({ connectionState: 'DISCONNECTED' }, true), true);
});

test('CORE-FINAL-BUGFIX-01: shouldShowDisconnectAlertBanner suppresses alert on intentional Stop Bot & rebooted STOPPED while preserving real error/disconnect alerts', () => {
  // Intentional Stop Bot with saved session -> NO top disconnect/error banner
  const stoppedInfo = {
    isMock: false,
    connectionState: 'DISCONNECTED' as const,
    unifiedConnectionState: 'STOPPED' as const,
    runtimeState: 'STOPPED' as const,
    desiredState: 'STOPPED' as const,
    stoppedByUser: true,
    sessionExists: true,
    authSessionStatus: 'AUTH_SESSION_VALID' as const,
    lastReconnectReason: 'Stopped by operator',
    lastError: null,
  };
  assert.equal(isIntentionalBotStop(stoppedInfo), true);
  assert.equal(
    shouldShowDisconnectAlertBanner({
      info: stoppedInfo,
      notifyDisconnect: true,
      hasSavedSession: true,
    }),
    false
  );

  // Unexpected disconnect when desiredState is STARTED (e.g. 440 connectionReplaced or unexpected drop) -> MUST still alert
  const unexpectedDisconnect = {
    isMock: false,
    connectionState: 'DISCONNECTED' as const,
    unifiedConnectionState: 'STOPPED' as const,
    runtimeState: 'STOPPED' as const,
    desiredState: 'STARTED' as const,
    stoppedByUser: false,
    sessionExists: true,
    lastError: 'Sesi WhatsApp digantikan oleh koneksi lain (440).',
  };
  assert.equal(isIntentionalBotStop(unexpectedDisconnect), false);
  assert.equal(
    shouldShowDisconnectAlertBanner({
      info: unexpectedDisconnect,
      notifyDisconnect: true,
      hasSavedSession: true,
    }),
    true
  );

  // Network offline / RECONNECTING / ERROR -> MUST still alert
  for (const connState of ['NETWORK_OFFLINE', 'RECONNECTING', 'ERROR'] as const) {
    assert.equal(
      shouldShowDisconnectAlertBanner({
        info: {
          isMock: false,
          connectionState: connState,
          desiredState: 'STARTED',
          stoppedByUser: false,
          sessionExists: true,
        },
        notifyDisconnect: true,
        hasSavedSession: true,
      }),
      true
    );
  }

  // LOGGED_OUT (401) is never treated as intentional stop
  assert.equal(
    isIntentionalBotStop({
      connectionState: 'LOGGED_OUT',
      stoppedByUser: true,
      desiredState: 'STOPPED',
      lastError: 'Sesi logged out (401)',
    }),
    false
  );
});

