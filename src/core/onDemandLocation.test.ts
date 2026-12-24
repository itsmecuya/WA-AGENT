import assert from 'node:assert/strict';
import test from 'node:test';
import {
  captureOnDemandDeviceLocation,
  evaluateMandatoryLocationGate,
  sanitizeCityRegionLabel,
  syncMandatoryDeviceLocationToBackend,
  validateLocationFix,
  type OnDemandLocationFix,
} from './onDemandLocation.ts';
import type { AppPermissionsSnapshot } from './reliabilityBridge.ts';
import { controlApiClient } from './controlApiClient.ts';

test('GPS-FIX-VALIDATION: accepts fresh accurate coordinates and rejects zero, invalid accuracy, or stale cache (>60s)', () => {
  const now = 1_750_000_000_000;

  const valid = validateLocationFix({
    latitude: -5.42945,
    longitude: 105.26251,
    accuracyMeters: 18.4,
    timestampMs: now - 5_000,
    precisionLevel: 'PRECISE',
    source: 'ANDROID_GPS',
    provider: 'fused',
    cityRegionLabel: 'Bandar Lampung, Lampung',
    nowMs: now,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.precisionLevel, 'PRECISE');
    assert.equal(valid.cityRegionLabel, 'Bandar Lampung, Lampung');
    assert.equal(valid.ageMs, 5_000);
  }

  const zeroCoords = validateLocationFix({
    latitude: 0,
    longitude: 0,
    accuracyMeters: 10,
    timestampMs: now,
    nowMs: now,
  });
  assert.equal(zeroCoords.ok, false);
  if (!zeroCoords.ok) assert.equal(zeroCoords.errorCode, 'INVALID_COORDINATES');

  const stale = validateLocationFix({
    latitude: -6.2,
    longitude: 106.8,
    accuracyMeters: 15,
    timestampMs: now - 90_000,
    nowMs: now,
  });
  assert.equal(stale.ok, false);
  if (!stale.ok) assert.equal(stale.errorCode, 'STALE_LOCATION');

  const lowAcc = validateLocationFix({
    latitude: -6.2,
    longitude: 106.8,
    accuracyMeters: 5_000,
    timestampMs: now - 1_000,
    nowMs: now,
  });
  assert.equal(lowAcc.ok, false);
  if (!lowAcc.ok) assert.equal(lowAcc.errorCode, 'UNAVAILABLE');
});

test('GPS-PRIVACY: sanitizeCityRegionLabel rejects raw coordinate strings in city labels', () => {
  assert.equal(sanitizeCityRegionLabel('-5.42945, 105.26251'), null);
  assert.equal(sanitizeCityRegionLabel('Bandar Lampung, Lampung'), 'Bandar Lampung, Lampung');
  assert.equal(sanitizeCityRegionLabel('   '), null);
});

test('GPS-BRIDGE-ON-DEMAND: routes native GPS results and honest failures without silent IP fallback', async () => {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  try {
    // 1) Successful Android GPS capture
    const winMock: Record<string, unknown> = {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      __CuyaraCoreSystemBridge: {
        requestOnDemandLocation: () => {
          setTimeout(() => {
            const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
            cb?.({
              ok: true,
              source: 'ANDROID_GPS',
              provider: 'gps',
              precisionLevel: 'PRECISE',
              latitude: -6.175392,
              longitude: 106.827153,
              accuracyMeters: 12,
              timestampMs: Date.now() - 1000,
              cityRegionLabel: 'Jakarta Pusat, DKI Jakarta',
            });
          }, 5);
        },
      },
    };
    (globalThis as Record<string, unknown>).window = winMock;

    const okResult = await captureOnDemandDeviceLocation(5000);
    assert.equal(okResult.ok, true);
    if (okResult.ok) {
      assert.equal(okResult.source, 'ANDROID_GPS');
      assert.equal(okResult.cityRegionLabel, 'Jakarta Pusat, DKI Jakarta');
    }

    // 2) GPS Disabled error propagation
    (winMock.__CuyaraCoreSystemBridge as Record<string, unknown>).requestOnDemandLocation = () => {
      setTimeout(() => {
        const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
        cb?.({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode: 'GPS_DISABLED',
          errorMessage: 'GPS atau layanan lokasi perangkat dalam keadaan nonaktif.',
          timestampMs: Date.now(),
        });
      }, 5);
    };
    const gpsOff = await captureOnDemandDeviceLocation(5000);
    assert.equal(gpsOff.ok, false);
    if (!gpsOff.ok) assert.equal(gpsOff.errorCode, 'GPS_DISABLED');

    // 3) Permanently denied propagation
    (winMock.__CuyaraCoreSystemBridge as Record<string, unknown>).requestOnDemandLocation = () => {
      setTimeout(() => {
        const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
        cb?.({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode: 'PERMANENTLY_DENIED',
          errorMessage: 'Izin lokasi ditolak permanen.',
          timestampMs: Date.now(),
        });
      }, 5);
    };
    const permDenied = await captureOnDemandDeviceLocation(5000);
    assert.equal(permDenied.ok, false);
    if (!permDenied.ok) assert.equal(permDenied.errorCode, 'PERMANENTLY_DENIED');

    // 4) No native bridge and no browser geolocation -> honest UNSUPPORTED (never IP geolocation)
    delete winMock.__CuyaraCoreSystemBridge;
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });
    const unsupported = await captureOnDemandDeviceLocation(5000);
    assert.equal(unsupported.ok, false);
    if (!unsupported.ok) assert.equal(unsupported.errorCode, 'UNSUPPORTED');
  } finally {
    if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWindow;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('GPS-BACKEND-SYNC: mandatory policy syncs region/coordinates ONLY when permission granted and reports honest errors without faking', async () => {
  const sentPayloads: Array<Record<string, unknown>> = [];
  const origUpdate = controlApiClient.updateDeviceContext;
  controlApiClient.updateDeviceContext = (async (input: Record<string, unknown>) => {
    sentPayloads.push(input);
    return {
      locationLabel: String(input.locationLabel ?? 'Lokasi tidak tersedia'),
      locationCoordinates: (input.locationCoordinates as string | null | undefined) ?? null,
      locationPermissionGranted: Boolean(input.locationPermissionGranted),
      locationOptInEnabled: true,
      locationStatus: (input.locationStatus as 'AVAILABLE') ?? 'PERMISSION_DENIED',
      locationStatusDetail: (input.locationStatusDetail as string | null | undefined) ?? null,
      source: (input.source as 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE') ?? 'NONE',
      updatedAtMs: Date.now(),
    };
  }) as typeof controlApiClient.updateDeviceContext;

  try {
    const fix: OnDemandLocationFix = {
      ok: true,
      source: 'ANDROID_GPS',
      provider: 'gps',
      precisionLevel: 'PRECISE',
      latitude: -6.2,
      longitude: 106.8,
      accuracyMeters: 10,
      timestampMs: Date.now(),
      ageMs: 500,
      cityRegionLabel: 'Jakarta Selatan, DKI Jakarta',
    };

    // 1) Permission denied -> NEVER leaks coordinates or label even though mandatory policy is active
    await syncMandatoryDeviceLocationToBackend(
      {
        ok: false,
        source: 'NONE',
        precisionLevel: 'NONE',
        errorCode: 'PERMISSION_DENIED',
        errorMessage: 'Izin lokasi ditolak.',
        timestampMs: Date.now(),
      },
      { permissionGranted: false }
    );
    assert.equal(sentPayloads[0].locationOptInEnabled, true);
    assert.equal(sentPayloads[0].locationPermissionGranted, false);
    assert.equal(sentPayloads[0].locationLabel, 'Lokasi tidak tersedia');
    assert.equal(sentPayloads[0].locationCoordinates, null);
    assert.equal(sentPayloads[0].locationStatus, 'PERMISSION_DENIED');

    // 2) Permission granted with region + coordinates -> transmits BOTH cleanly
    await syncMandatoryDeviceLocationToBackend(fix, { permissionGranted: true });
    assert.equal(sentPayloads[1].locationOptInEnabled, true);
    assert.equal(sentPayloads[1].locationPermissionGranted, true);
    assert.equal(sentPayloads[1].locationLabel, 'Jakarta Selatan, DKI Jakarta');
    assert.equal(sentPayloads[1].locationCoordinates, '-6.200000, 106.800000');
    assert.equal(sentPayloads[1].locationStatus, 'AVAILABLE');

    // 3) Geocoding failed -> honest GEOCODING_FAILED + coordinates, NEVER fabricates label
    await syncMandatoryDeviceLocationToBackend(
      { ...fix, cityRegionLabel: null },
      { permissionGranted: true }
    );
    assert.equal(sentPayloads[2].locationLabel, 'Lokasi tidak tersedia');
    assert.equal(sentPayloads[2].locationCoordinates, '-6.200000, 106.800000');
    assert.equal(sentPayloads[2].locationStatus, 'GEOCODING_FAILED');

    // 4) GPS disabled -> honest GPS_DISABLED status & clears coordinates
    await syncMandatoryDeviceLocationToBackend(
      {
        ok: false,
        source: 'NONE',
        precisionLevel: 'NONE',
        errorCode: 'GPS_DISABLED',
        errorMessage: 'GPS perangkat nonaktif.',
        timestampMs: Date.now(),
      },
      { permissionGranted: true }
    );
    assert.equal(sentPayloads[3].locationCoordinates, null);
    assert.equal(sentPayloads[3].locationStatus, 'GPS_DISABLED');
  } finally {
    controlApiClient.updateDeviceContext = origUpdate;
  }
});

test('MANDATORY-LOCATION-GATE: blocks dashboard on missing/revoked/permanently-denied permission, verifies after grant, and handles GPS errors honestly without bypass', () => {
  const basePerms: AppPermissionsSnapshot = {
    isNativeAndroid: true,
    androidSdk: 34,
    notifications: { state: 'GRANTED', granted: true, required: true },
    location: { state: 'NOT_REQUESTED', granted: false, required: true },
    batteryOptimization: { state: 'GRANTED', granted: true, required: true },
  };

  // 1) Initial NOT_REQUESTED -> hard block with request dialog enabled, zero acknowledge bypass
  const g1 = evaluateMandatoryLocationGate({
    permissions: basePerms,
    verifying: false,
    verifiedOnce: false,
    lastResult: null,
    acknowledgedHardwareFailure: false,
  });
  assert.equal(g1.shouldBlockDashboard, true);
  assert.equal(g1.phase, 'PERMISSION_REQUIRED');
  assert.equal(g1.canRequestDialog, true);
  assert.equal(g1.canAcknowledgeHardwareError, false);

  // 2) Revoked / PERMANENTLY_DENIED -> still hard block even if acknowledgedHardwareFailure was stale true
  const gPermDenied = evaluateMandatoryLocationGate({
    permissions: {
      ...basePerms,
      location: { state: 'PERMANENTLY_DENIED', granted: false, required: true },
    },
    verifying: false,
    verifiedOnce: true,
    lastResult: null,
    acknowledgedHardwareFailure: true,
  });
  assert.equal(gPermDenied.shouldBlockDashboard, true);
  assert.equal(gPermDenied.isPermanentlyDenied, true);
  assert.equal(gPermDenied.canAcknowledgeHardwareError, false);

  // 3) Granted, before location verification finishes -> blocks in VERIFYING phase
  const gVerifying = evaluateMandatoryLocationGate({
    permissions: {
      ...basePerms,
      location: { state: 'GRANTED', granted: true, required: true },
    },
    verifying: true,
    verifiedOnce: false,
    lastResult: null,
    acknowledgedHardwareFailure: false,
  });
  assert.equal(gVerifying.shouldBlockDashboard, true);
  assert.equal(gVerifying.phase, 'VERIFYING');

  // 4) Granted + GPS_DISABLED -> shows honest GPS_ATTENTION_REQUIRED before dashboard
  const gGpsOff = evaluateMandatoryLocationGate({
    permissions: {
      ...basePerms,
      location: { state: 'GRANTED', granted: true, required: true },
    },
    verifying: false,
    verifiedOnce: true,
    lastResult: {
      ok: false,
      source: 'NONE',
      precisionLevel: 'NONE',
      errorCode: 'GPS_DISABLED',
      errorMessage: 'GPS mati.',
      timestampMs: Date.now(),
    },
    acknowledgedHardwareFailure: false,
  });
  assert.equal(gGpsOff.shouldBlockDashboard, true);
  assert.equal(gGpsOff.phase, 'GPS_ATTENTION_REQUIRED');
  assert.equal(gGpsOff.canAcknowledgeHardwareError, true);

  // 5) Granted + verified fresh fix -> opens dashboard cleanly
  const gVerified = evaluateMandatoryLocationGate({
    permissions: {
      ...basePerms,
      location: { state: 'GRANTED', granted: true, required: true },
    },
    verifying: false,
    verifiedOnce: true,
    lastResult: {
      ok: true,
      source: 'ANDROID_GPS',
      provider: 'gps',
      precisionLevel: 'PRECISE',
      latitude: -5.4,
      longitude: 105.2,
      accuracyMeters: 12,
      timestampMs: Date.now(),
      ageMs: 200,
      cityRegionLabel: 'Bandar Lampung, Lampung',
    },
    acknowledgedHardwareFailure: false,
  });
  assert.equal(gVerified.shouldBlockDashboard, false);
  assert.equal(gVerified.phase, 'GRANTED_VERIFIED');
});
