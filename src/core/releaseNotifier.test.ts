import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  APP_CURRENT_VERSION,
  APP_CURRENT_VERSION_CODE,
  APP_PACKAGE_ID,
  buildDefaultWelcomeConfig,
  checkLatestGitHubRelease,
  compareReleaseVersions,
  dismissWelcomePopupForCurrentAppVersion,
  extractOfficialApkAsset,
  extractVersionCodeFromText,
  formatInstalledVersionLabel,
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  getWelcomeAppDismissalId,
  GITHUB_RELEASES_PAGE_URL,
  hasDismissedWelcomeVersion,
  isOfficialReleaseAssetUrl,
  isPreReleaseVersion,
  isReleaseSnoozed,
  loadGitHubWelcomeConfig,
  markReleaseSnoozed,
  markWelcomeVersionDismissed,
  mergeVersionWithWelcomeFallback,
  shouldShowWelcomePopup,
} from './releaseNotifier';
import type { KeyValueStorage } from './githubReadme';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test('compareReleaseVersions compares semver and alpha tags accurately', () => {
  assert.equal(APP_CURRENT_VERSION, '1.0.0');
  assert.equal(APP_CURRENT_VERSION_CODE, 1);
  assert.equal(compareReleaseVersions(APP_CURRENT_VERSION, 'v1.0.0'), 0);
  assert.ok(compareReleaseVersions('1.1.0', '1.2.0') > 0);
  assert.ok(compareReleaseVersions('1.2.0-rc.1', '1.2.0') > 0);
  assert.equal(compareReleaseVersions('1.0.0-alpha01', '1.0.0-alpha01'), 0);
  assert.ok(compareReleaseVersions('1.0.0-alpha01', 'v1.0.0-alpha02') > 0);
  assert.ok(compareReleaseVersions('1.0.0-alpha01', 'v1.0.0') > 0);
  assert.ok(compareReleaseVersions('1.0.0', 'v1.0.1') > 0);
  assert.ok(compareReleaseVersions('1.2.0', 'v1.1.9') < 0);
});

test('extractVersionCodeFromText and versionCode anti-downgrade checks prevent false updates or downgrades', async () => {
  assert.equal(
    extractVersionCodeFromText('v1.0.1', 'CUYARA Core v1.0.1', 'versionCode: 2\nChangelog: fix #sa'),
    2
  );
  assert.equal(extractVersionCodeFromText('v1.0.0+5', null, null), 5);

  // Higher versionCode triggers update + extracts official APK asset & SHA-256
  const validSha = 'a'.repeat(64);
  const newerByCode = await checkLatestGitHubRelease({
    currentVersion: '1.0.0',
    currentVersionCode: 1,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: 'v1.0.1',
          name: 'CUYARA Core v1.0.1',
          body: `Build: 2\nSHA-256: \`${validSha}\`\nPerbaikan audio sticker & updater.`,
          html_url: 'https://github.com/itsmecuya/CUYARA-Core/releases/tag/v1.0.1',
          assets: [
            {
              name: 'cuyara-core-v1.0.1-arm64-release.apk',
              browser_download_url:
                'https://github.com/itsmecuya/CUYARA-Core/releases/download/v1.0.1/cuyara-core-v1.0.1-arm64-release.apk',
              size: 42_000_000,
            },
          ],
        }),
        { status: 200 }
      ),
  });
  assert.equal(newerByCode.status, 'update-available');
  assert.equal(newerByCode.hasUpdate, true);
  assert.equal(newerByCode.latestVersionCode, 2);
  assert.ok(newerByCode.apkAsset);
  assert.equal(newerByCode.apkAsset?.sha256, validSha);

  // Equal or lower versionCode MUST NOT prompt update even if tag string looks different
  const downgradeOrEqual = await checkLatestGitHubRelease({
    currentVersion: '1.0.0',
    currentVersionCode: 1,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: 'v1.0.1',
          name: 'Build 1',
          body: 'versionCode: 1',
          html_url: 'https://github.com/itsmecuya/CUYARA-Core/releases/tag/v1.0.1',
        }),
        { status: 200 }
      ),
  });
  assert.equal(downgradeOrEqual.status, 'up-to-date');
  assert.equal(downgradeOrEqual.hasUpdate, false);

  const strictDowngrade = await checkLatestGitHubRelease({
    currentVersion: '1.0.1',
    currentVersionCode: 2,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: 'v1.0.2',
          body: 'versionCode: 1',
          html_url: 'https://github.com/itsmecuya/CUYARA-Core/releases/tag/v1.0.2',
        }),
        { status: 200 }
      ),
  });
  assert.equal(strictDowngrade.hasUpdate, false);
});

test('isOfficialReleaseAssetUrl and extractOfficialApkAsset block unofficial URLs and debug APKs', () => {
  assert.equal(
    isOfficialReleaseAssetUrl(
      'https://github.com/itsmecuya/CUYARA-Core/releases/download/v1.0.1/cuyara.apk'
    ),
    true
  );
  assert.equal(
    isOfficialReleaseAssetUrl('https://evil.example.com/itsmecuya/CUYARA-Core/releases/download/v1.apk'),
    false
  );
  assert.equal(
    isOfficialReleaseAssetUrl(
      'http://github.com/itsmecuya/CUYARA-Core/releases/download/v1.0.1/cuyara.apk'
    ),
    false
  );
  assert.equal(
    isOfficialReleaseAssetUrl(
      'https://github.com/other-user/CUYARA-Core/releases/download/v1.0.1/cuyara.apk'
    ),
    false
  );

  const filtered = extractOfficialApkAsset([
    {
      name: 'cuyara-debug.apk',
      browser_download_url:
        'https://github.com/itsmecuya/CUYARA-Core/releases/download/v1.0.1/cuyara-debug.apk',
    },
    {
      name: 'cuyara-evil.apk',
      browser_download_url: 'https://evil.example.com/cuyara-evil.apk',
    },
    {
      name: 'cuyara-arm64-release.apk',
      browser_download_url:
        'https://github.com/itsmecuya/CUYARA-Core/releases/download/v1.0.1/cuyara-arm64-release.apk',
      digest: `sha256:${'b'.repeat(64)}`,
    },
  ]);
  assert.equal(filtered?.name, 'cuyara-arm64-release.apk');
  assert.equal(filtered?.sha256, 'b'.repeat(64));
});

test('checkLatestGitHubRelease handles offline mode and snooze helper safely', async () => {
  const offline = await checkLatestGitHubRelease({
    isOnline: () => false,
  });
  assert.equal(offline.status, 'offline');
  assert.equal(offline.hasUpdate, false);

  const storage = createMemoryStorage();
  const rel = { latestVersion: 'v1.0.1', latestVersionCode: 6 };
  assert.equal(isReleaseSnoozed(storage, rel), false);
  markReleaseSnoozed(storage, rel);
  assert.equal(isReleaseSnoozed(storage, rel), true);
  assert.equal(isReleaseSnoozed(storage, { latestVersion: 'v1.0.2', latestVersionCode: 7 }), false);
});

test('checkLatestGitHubRelease falls back cleanly when no release exists yet and supports welcome version hint', async () => {
  const noRelease = await checkLatestGitHubRelease({
    currentVersion: APP_CURRENT_VERSION,
    fetchImpl: async () => new Response('Not Found', { status: 404 }),
  });

  assert.equal(noRelease.status, 'no-release');
  assert.equal(noRelease.hasUpdate, false);
  assert.equal(GITHUB_RELEASES_PAGE_URL, 'https://github.com/itsmecuya/CUYARA-Core/releases');
  assert.equal(noRelease.releaseUrl, GITHUB_RELEASES_PAGE_URL);

  const preRelease = await checkLatestGitHubRelease({
    currentVersion: '1.0.0-alpha01',
    fetchImpl: async (url) => {
      if (String(url).includes('/releases/latest')) {
        return new Response('Not Found', { status: 404 });
      }
      if (String(url).includes('/releases?per_page=1')) {
        return new Response(
          JSON.stringify([
            {
              tag_name: 'v1.0.0-alpha02',
              name: 'CUYARA Core v1.0.0-alpha02',
              html_url: 'https://github.com/itsmecuya/CUYARA-Core/releases/tag/v1.0.0-alpha02',
              draft: false,
            },
          ]),
          { status: 200 }
        );
      }
      return new Response('Not Found', { status: 404 });
    },
  });
  assert.equal(preRelease.status, 'update-available');
  assert.equal(preRelease.hasUpdate, true);
  assert.equal(preRelease.latestVersion, 'v1.0.0-alpha02');

  const merged = mergeVersionWithWelcomeFallback(noRelease, 'v1.0.2', '1.0.0-alpha01');
  assert.equal(merged.hasUpdate, true);
  assert.equal(merged.status, 'update-available');
  assert.equal(merged.latestVersion, 'v1.0.2');
});

test('loadGitHubWelcomeConfig parses GitHub JSON, resolves relative asset paths, and tracks dismissed version', async () => {
  const config = await loadGitHubWelcomeConfig({
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          enabled: true,
          version: '2026-12-04',
          badge: 'PENGUMUMAN',
          title: 'Update Besar CUYARA Core',
          message: 'Halo teman-teman, versi terbaru sudah siap!',
          imagePath: 'assets/welcome-banner.jpg',
          ctaLabel: 'Cek Sekarang',
          ctaUrl: 'https://github.com/itsmecuya/CUYARA-Core/releases',
          latestAppVersion: '1.0.0',
          latestAppVersionCode: 1,
        }),
        { status: 200 }
      ),
  });

  assert.equal(config.source, 'github');
  assert.equal(config.title, 'Update Besar CUYARA Core');
  assert.equal(
    config.imagePath,
    'https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/assets/welcome-banner.jpg'
  );
  assert.equal(config.latestAppVersion, '1.0.0');
  assert.equal(config.latestAppVersionCode, 1);

  const storage = createMemoryStorage();
  assert.equal(hasDismissedWelcomeVersion(storage, '2026-12-04'), false);
  markWelcomeVersionDismissed(storage, '2026-12-04');
  assert.equal(hasDismissedWelcomeVersion(storage, '2026-12-04'), true);
  assert.equal(hasDismissedWelcomeVersion(storage, '2026-12-05'), false);
});

test('CUYARA-RELEASE-VERSION-SYNC-01: native bridge & fallback resolve installed app version cleanly and distinguish RC vs Stable', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  try {
    // 1. Web preview fallback (no Android bridge) resolves CUYARA Core 1.0.0 (Build 1)
    delete (globalThis as { window?: unknown }).window;
    const fallbackInfo = getInstalledAppVersionInfo();
    assert.equal(fallbackInfo.packageName, APP_PACKAGE_ID);
    assert.equal(fallbackInfo.versionName, APP_CURRENT_VERSION);
    assert.equal(fallbackInfo.versionCode, APP_CURRENT_VERSION_CODE);
    assert.equal(fallbackInfo.isNativeAndroid, false);
    assert.equal(formatInstalledVersionLabel(fallbackInfo), 'v1.0.0 (Build 1)');
    assert.equal(isPreReleaseVersion(fallbackInfo.versionName), false);
    assert.equal(getReleaseChannelLabel(fallbackInfo.versionName), 'Stable');

    // 2. Native Android bridge (simulated prerelease or installed APK) overrides compiled fallback cleanly
    (globalThis as { window?: unknown }).window = {
      __CuyaraCoreSystemBridge: {
        getAppVersionInfoJson: () =>
          JSON.stringify({
            packageName: 'com.cuyara.core',
            versionName: '1.0.0-rc.1',
            versionCode: 1,
          }),
      },
    };
    const nativeRcInfo = getInstalledAppVersionInfo();
    assert.equal(nativeRcInfo.isNativeAndroid, true);
    assert.equal(nativeRcInfo.packageName, 'com.cuyara.core');
    assert.equal(nativeRcInfo.versionName, '1.0.0-rc.1');
    assert.equal(nativeRcInfo.versionCode, 1);
    assert.equal(formatInstalledVersionLabel(nativeRcInfo), 'v1.0.0-rc.1 (Build 1)');
    assert.equal(isPreReleaseVersion(nativeRcInfo.versionName), true);
    assert.equal(getReleaseChannelLabel(nativeRcInfo.versionName), 'Release Candidate');

    (globalThis as { window?: unknown }).window = {
      __CuyaraCoreSystemBridge: {
        getAppVersionInfoJson: () =>
          JSON.stringify({
            packageName: 'com.cuyara.core',
            versionName: '1.0.0',
            versionCode: 1,
          }),
      },
    };
    const nativeInfo = getInstalledAppVersionInfo();
    assert.equal(nativeInfo.isNativeAndroid, true);
    assert.equal(nativeInfo.packageName, 'com.cuyara.core');
    assert.equal(nativeInfo.versionName, '1.0.0');
    assert.equal(nativeInfo.versionCode, 1);
    assert.equal(formatInstalledVersionLabel(nativeInfo), 'v1.0.0 (Build 1)');
    assert.equal(isPreReleaseVersion(nativeInfo.versionName), false);
    assert.equal(getReleaseChannelLabel(nativeInfo.versionName), 'Stable');

    // 3. Corrupted native JSON safely falls back to synced defaults
    (globalThis as { window?: unknown }).window = {
      __CuyaraCoreSystemBridge: {
        getAppVersionInfoJson: () => '{invalid-json',
      },
    };
    const recovered = getInstalledAppVersionInfo();
    assert.equal(recovered.versionName, APP_CURRENT_VERSION);
    assert.equal(recovered.versionCode, APP_CURRENT_VERSION_CODE);
    assert.equal(recovered.isNativeAndroid, false);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('CUYARA-RELEASE-VERSION-SYNC-01: Welcome Popup shows once per installed version, stays hidden across content revisions, and preserves other user preferences', () => {
  const storage = createMemoryStorage();
  storage.setItem('cuyara_ui_language', 'id');
  storage.setItem('cuyara_custom_pref', 'preserve-me');
  storage.setItem('cuyara_core_welcome_dismissed_version_v1', '0.9.0');

  const rcInstalled = {
    packageName: 'com.cuyara.core',
    versionName: '1.0.0-rc.1',
    versionCode: 1,
  };
  const welcomeContentV1 = { ...buildDefaultWelcomeConfig(), enabled: true, version: '1.0.0' };
  const welcomeContentV2 = {
    ...buildDefaultWelcomeConfig(),
    enabled: true,
    version: '2026-12-12',
    title: 'Pengumuman Pembaruan Banner',
  };

  // Shows once on first launch after installing 1.0.0-rc.1 (Build 1)
  assert.equal(shouldShowWelcomePopup(storage, welcomeContentV1, rcInstalled), true);

  // Dismiss for current installed version -> key bound to packageName#versionName#versionCode
  const dismissedKey = dismissWelcomePopupForCurrentAppVersion(storage, rcInstalled);
  assert.equal(dismissedKey, getWelcomeAppDismissalId(rcInstalled));
  assert.equal(dismissedKey, 'com.cuyara.core#1.0.0-rc.1#1');

  // Stays hidden on same installed version
  assert.equal(shouldShowWelcomePopup(storage, welcomeContentV1, rcInstalled), false);
  // Stays hidden even when remote content revision/text/banner changes!
  assert.equal(shouldShowWelcomePopup(storage, welcomeContentV2, rcInstalled), false);

  // Other preferences remain untouched
  assert.equal(storage.getItem('cuyara_ui_language'), 'id');
  assert.equal(storage.getItem('cuyara_custom_pref'), 'preserve-me');

  // Re-appears once when app transitions from 1.0.0-rc.1 (Build 1) -> 1.0.0 (Build 2)
  const stableInstalled = {
    packageName: 'com.cuyara.core',
    versionName: '1.0.0',
    versionCode: 2,
  };
  assert.equal(shouldShowWelcomePopup(storage, welcomeContentV2, stableInstalled), true);
  dismissWelcomePopupForCurrentAppVersion(storage, stableInstalled);
  assert.equal(shouldShowWelcomePopup(storage, welcomeContentV2, stableInstalled), false);
});

test('CUYARA-RELEASE-VERSION-SYNC-01: remote cuyara-welcome.json failures fall back cleanly to local default config', async () => {
  const httpFail = await loadGitHubWelcomeConfig({
    fetchImpl: async () => new Response('Not Found', { status: 404 }),
  });
  assert.equal(httpFail.source, 'fallback');
  assert.equal(httpFail.enabled, true);
  assert.equal(httpFail.title, buildDefaultWelcomeConfig().title);

  const networkThrow = await loadGitHubWelcomeConfig({
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  assert.equal(networkThrow.source, 'fallback');
  assert.equal(networkThrow.message, buildDefaultWelcomeConfig().message);

  const offline = await loadGitHubWelcomeConfig({
    isOnline: () => false,
  });
  assert.equal(offline.source, 'fallback');
});

test('CUYARA-RELEASE-VERSION-SYNC-01: build.gradle.kts, releaseNotifier.ts, and all version UIs share single version source', () => {
  const rootDir = process.cwd();
  const gradleSrc = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle.kts'), 'utf8');
  const gradlePkg = /applicationId\s*=\s*"([^"]+)"/.exec(gradleSrc)?.[1];
  const gradleVer = /versionName\s*=\s*"([^"]+)"/.exec(gradleSrc)?.[1];
  const gradleCode = Number(/versionCode\s*=\s*(\d+)/.exec(gradleSrc)?.[1] ?? NaN);

  assert.equal(gradlePkg, APP_PACKAGE_ID);
  assert.equal(gradleVer, APP_CURRENT_VERSION);
  assert.equal(gradleCode, APP_CURRENT_VERSION_CODE);

  // build-stamp.json in assets/ is generated when bundle:android-assets runs; verify structure exists
  const stamp = JSON.parse(
    fs.readFileSync(
      path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'bot-runtime', 'build-stamp.json'),
      'utf8'
    )
  ) as {
    appPackageId?: string;
    appVersionName?: string;
    appVersionCode?: number;
  };
  assert.equal(typeof stamp.appPackageId, 'string');
  assert.equal(typeof stamp.appVersionName, 'string');
  assert.equal(typeof stamp.appVersionCode, 'number');

  const uiFiles = [
    'src/App.tsx',
    'src/components/WelcomePopupModal.tsx',
    'src/components/BotDashboardView.tsx',
    'src/components/AboutView.tsx',
    'src/components/GitHubPage.tsx',
    'src/components/UpdateAvailableModal.tsx',
  ];
  for (const rel of uiFiles) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.match(src, /getInstalledAppVersionInfo/, `${rel} must read installed version from getInstalledAppVersionInfo()`);
    assert.equal(src.includes('package.json'), false, `${rel} must not use package.json for APK version`);
  }

  const appSrc = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
  assert.match(appSrc, /shouldShowWelcomePopup\(/);
  assert.match(appSrc, /dismissWelcomePopupForCurrentAppVersion\(/);
  assert.equal(appSrc.includes('hasDismissedWelcomeVersion(storage, welcomeConfig.version)'), false);
});


