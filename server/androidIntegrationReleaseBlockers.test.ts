import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildSync } from 'esbuild';

const rootDir = process.cwd();

function readRepoFile(...segments: string[]): string {
  return fs.readFileSync(path.join(rootDir, ...segments), 'utf8');
}

// Mirror of Android BotWebViewClient URI policy for deterministic JS regression matrix
function hasUserInfoOrAtAuthority(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  const schemeIdx = trimmed.indexOf('://');
  if (schemeIdx < 0) return true;
  const afterScheme = trimmed.slice(schemeIdx + 3);
  const slashIdx = afterScheme.search(/[/?#]/);
  const authority = slashIdx >= 0 ? afterScheme.slice(0, slashIdx) : afterScheme;
  return !authority || authority.includes('@');
}

function isTrustedInWebViewUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed || hasUserInfoOrAtAuthority(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === 'http:') {
      return host === '127.0.0.1' || host === 'localhost';
    }
    if (parsed.protocol === 'https:') {
      const port = parsed.port ? Number(parsed.port) : 443;
      return host === 'appassets.androidplatform.net' && port === 443;
    }
    return false;
  } catch {
    return false;
  }
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed || hasUserInfoOrAtAuthority(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'appassets.androidplatform.net' ||
      host === '127.0.0.1' ||
      host === 'localhost' ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isAllowedNativeBackendUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (hasUserInfoOrAtAuthority(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return null;
    if (parsed.protocol === 'http:') {
      const isLoopback =
        host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2' || host === '::1';
      if (!isLoopback) {
        const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
        if (!m) return null;
        const octets = m.slice(1).map(Number);
        if (octets.some((o) => o < 0 || o > 255)) return null;
        const [a, b] = octets;
        const isPrivate =
          a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || a === 127;
        if (!isPrivate) return null;
      }
    }
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

test('Phase B (F-09): BridgeShimInjector is reconstructed cleanly with origin gating and wired lifecycle', () => {
  const shimPath = path.join(
    rootDir,
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'cuyara',
    'core',
    'webview',
    'BridgeShimInjector.kt'
  );
  assert.equal(fs.existsSync(shimPath), true, 'BridgeShimInjector.kt must exist');

  const shimSrc = fs.readFileSync(shimPath, 'utf8');
  assert.match(shimSrc, /^package com\.cuyara\.core\.webview\b/m);
  assert.match(shimSrc, /class BridgeShimInjector\(context:\s*Context\)/);
  assert.match(shimSrc, /fun registerDocumentStartIfEnabled\(webView:\s*WebView\)/);
  assert.match(shimSrc, /fun injectFallbackOnPageStarted\(view:\s*WebView,\s*url:\s*String\?\s*=\s*view\.url\)/);
  assert.match(shimSrc, /fun isTrustedOrigin\(rawUrl:\s*String\?\):\s*Boolean/);
  assert.match(shimSrc, /fun dispose\(\)/);
  const shimCodeOnly = shimSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  // Must NOT re-introduce legacy Lite AndroidBotBridge shim or touch native @JavascriptInterface handles
  assert.equal(shimCodeOnly.includes('window.AndroidBotBridge'), false);
  assert.equal(shimCodeOnly.includes('AndroidBotBridge'), false);
  assert.equal(shimSrc.includes('com.cuyara.lite'), false);

  const mainActivity = readRepoFile('android', 'app', 'src', 'main', 'java', 'com', 'cuyara', 'core', 'MainActivity.kt');
  assert.match(mainActivity, /import com\.cuyara\.core\.webview\.BridgeShimInjector/);
  assert.match(mainActivity, /private lateinit var shimInjector:\s*BridgeShimInjector/);
  assert.match(mainActivity, /shimInjector\s*=\s*BridgeShimInjector\(applicationContext\)/);
  assert.match(mainActivity, /shimInjector\.registerDocumentStartIfEnabled\(webView\)/);
  assert.match(mainActivity, /shimInjector\.dispose\(\)/);

  const webClient = readRepoFile(
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'cuyara',
    'core',
    'webview',
    'BotWebViewClient.kt'
  );
  assert.match(webClient, /private val shimInjector:\s*BridgeShimInjector/);
  assert.match(webClient, /if \(isTrustedInWebViewUrl\(url\)\)\s*\{\s*shimInjector\.injectFallbackOnPageStarted\(view,\s*url\)/);
});

test('Phase D (F-17): BotWebViewClient, MainActivity, BackgroundReliabilityManager & AppUpdateManager enforce strict security boundaries', () => {
  const webClient = readRepoFile(
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'cuyara',
    'core',
    'webview',
    'BotWebViewClient.kt'
  );
  const mainActivity = readRepoFile('android', 'app', 'src', 'main', 'java', 'com', 'cuyara', 'core', 'MainActivity.kt');
  const bgManager = readRepoFile(
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'cuyara',
    'core',
    'system',
    'BackgroundReliabilityManager.kt'
  );
  const updater = readRepoFile(
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'cuyara',
    'core',
    'system',
    'AppUpdateManager.kt'
  );
  const updateModal = readRepoFile('src', 'components', 'UpdateAvailableModal.tsx');

  const webClientCodeOnly = webClient.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  // BotWebViewClient hardening checks
  assert.match(webClient, /override fun shouldOverrideUrlLoading\(/);
  assert.match(webClient, /override fun shouldInterceptRequest\(/);
  assert.match(webClient, /override fun onReceivedSslError\(/);
  assert.match(webClient, /handler\.cancel\(\)/);
  assert.equal(webClientCodeOnly.includes('handler.proceed('), false, 'SSL errors must fail closed');
  assert.match(webClient, /Intent\.ACTION_VIEW/);
  assert.match(webClient, /403/);
  assert.match(webClient, /404/);

  // MainActivity WebSettings & WebChromeClient hardening checks
  assert.match(mainActivity, /settings\.domStorageEnabled\s*=\s*false/);
  assert.match(mainActivity, /settings\.allowFileAccess\s*=\s*false/);
  assert.match(mainActivity, /settings\.allowContentAccess\s*=\s*false/);
  assert.match(mainActivity, /settings\.allowFileAccessFromFileURLs\s*=\s*false/);
  assert.match(mainActivity, /settings\.allowUniversalAccessFromFileURLs\s*=\s*false/);
  assert.match(mainActivity, /settings\.setSupportMultipleWindows\(false\)/);
  assert.match(mainActivity, /settings\.javaScriptCanOpenWindowsAutomatically\s*=\s*false/);
  assert.match(mainActivity, /settings\.safeBrowsingEnabled\s*=\s*true/);
  assert.match(mainActivity, /WebSettings\.MIXED_CONTENT_NEVER_ALLOW/);
  assert.match(mainActivity, /override fun onCreateWindow\([\s\S]*?return false/);
  assert.match(mainActivity, /BotWebViewClient\.isTrustedInWebViewUrl\(currentUrl\)/);

  // BackgroundReliabilityManager setBackendUrl checks
  assert.match(bgManager, /sanitizeBackendUrlOrNull/);
  assert.match(bgManager, /isLoopbackOrPrivateLanHost/);
  assert.match(bgManager, /if \(!uri\.userInfo\.isNullOrEmpty\(\)\) return null/);

  // AppUpdateManager mandatory SHA-256 verification
  assert.match(updater, /SHA256_HEX_REGEX\s*=\s*Regex\("\^\[0-9a-f\]\{64\}\$"\)/);
  assert.match(updater, /if \(!SHA256_HEX_REGEX\.matches\(normalizedSha256\)\)/);
  assert.match(updater, /if \(!SHA256_HEX_REGEX\.matches\(expectedSha256\) \|\| actualSha256 != expectedSha256\)/);
  assert.match(updateModal, /\^\[0-9a-f\]\{64\}\$\/i\.test\(apk\.sha256\.trim\(\)\)/);

  // Deterministic URL policy matrix verification
  for (const trusted of [
    'http://127.0.0.1:41923/',
    'http://127.0.0.1:3000/api/health',
    'http://localhost:3000/',
    'https://appassets.androidplatform.net/assets/web/index.html',
  ]) {
    assert.equal(isTrustedInWebViewUrl(trusted), true, `Expected trusted in-WebView URL: ${trusted}`);
  }

  for (const dangerous of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'blob:http://127.0.0.1:3000/abc',
    'file:///data/data/com.cuyara.core/files/secret.json',
    'content://com.android.providers.downloads/1',
    'intent://scan/#Intent;scheme=zxing;end',
    'vbscript:msgbox(1)',
    'about:blank',
    'http://evil.example.com/',
    'http://127.0.0.1@evil.example.com/',
    'http://localhost.evil.example.com/',
    'http://127.0.0.1.evil.example.com/',
    'https://appassets.androidplatform.net.evil.example.com/assets/web/index.html',
    'https://evil.example.com/',
    'https://user:pass@github.com/itsmecuya/CUYARA-Core',
  ]) {
    assert.equal(isTrustedInWebViewUrl(dangerous), false, `Must reject in-WebView: ${dangerous}`);
  }

  assert.equal(
    isSafeExternalHttpsUrl('https://github.com/itsmecuya/CUYARA-Core/releases'),
    true
  );
  assert.equal(isSafeExternalHttpsUrl('http://github.com/itsmecuya/CUYARA-Core'), false);
  assert.equal(isSafeExternalHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalHttpsUrl('https://user@github.com/itsmecuya/CUYARA-Core'), false);
  assert.equal(
    isSafeExternalHttpsUrl('https://appassets.androidplatform.net/assets/web/index.html'),
    false
  );

  assert.equal(isAllowedNativeBackendUrl('http://127.0.0.1:3000/'), 'http://127.0.0.1:3000');
  assert.equal(isAllowedNativeBackendUrl('http://192.168.1.55:3000'), 'http://192.168.1.55:3000');
  assert.equal(isAllowedNativeBackendUrl('https://bot.cuyara.example'), 'https://bot.cuyara.example');
  assert.equal(isAllowedNativeBackendUrl('http://evil.example.com:3000'), null);
  assert.equal(isAllowedNativeBackendUrl('http://192.168.1.1.evil.com:3000'), null);
  assert.equal(isAllowedNativeBackendUrl('http://10.evil.com:3000'), null);
  assert.equal(isAllowedNativeBackendUrl('http://127.0.0.1@evil.com:3000'), null);
  assert.equal(isAllowedNativeBackendUrl('https://bot.cuyara.example?x=1'), null);
});

test('Phase C, E & F (F-10, F-11, F-18): Gradle asset guard, ProGuard rules, reproducible bundle smoke test & single bun.lock CI alignment', () => {
  const appGradle = readRepoFile('android', 'app', 'build.gradle.kts');
  const proguard = readRepoFile('android', 'app', 'proguard-rules.pro');
  const ciYml = readRepoFile('.github', 'workflows', 'ci-build.yml');

  // Phase C: Gradle packaging fails fast if server-bundle.cjs or web/index.html are missing
  assert.match(appGradle, /bot-runtime\/server-bundle\.cjs/);
  assert.match(appGradle, /bot-runtime\/build-stamp\.json/);
  assert.match(appGradle, /web\/index\.html/);
  assert.match(appGradle, /npm run build && npm run bundle:android-assets/);

  // Ephemeral esbuild reproduction matching scripts/bundle-project-zip.mjs without modifying frozen assets/
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-phasec-smoke-'));
  try {
    const outPath = path.join(tmpDir, 'server-bundle.cjs');
    buildSync({
      entryPoints: [path.join(rootDir, 'server.ts')],
      outfile: outPath,
      bundle: true,
      platform: 'node',
      target: 'node22',
      format: 'cjs',
      banner: { js: '(function() {' },
      footer: { js: '})();' },
      sourcemap: false,
      minify: false,
      external: [
        'vite',
        '@tailwindcss/vite',
        '@vitejs/plugin-react',
        'sharp',
        'canvas',
        'bufferutil',
        'utf-8-validate',
      ],
      logLevel: 'silent',
    });
    const content = fs.readFileSync(outPath, 'utf8');
    assert.ok(fs.statSync(outPath).size > 5 * 1024 * 1024);
    assert.equal(content.startsWith('(function() {'), true);
    assert.equal(content.trimEnd().endsWith('})();'), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Phase E: R8 intentionally disabled until physical APK verification; ProGuard keeps intact
  assert.match(appGradle, /isMinifyEnabled\s*=\s*false/);
  assert.match(proguard, /com\.cuyara\.core\.MainActivity/);
  assert.match(proguard, /com\.cuyara\.core\.service\.BotForegroundService/);
  assert.match(proguard, /com\.cuyara\.core\.service\.BootCompletedReceiver/);
  assert.match(proguard, /com\.cuyara\.core\.service\.StudentAlarmReceiver/);
  assert.match(proguard, /com\.caoccao\.javet\.\*\*/);
  assert.match(proguard, /com\.arthenica\.ffmpegkit\.\*\*/);

  // Phase F: single authoritative bun.lock + frozen CI install (no npm install fallback, no dual package-lock.json)
  assert.equal(fs.existsSync(path.join(rootDir, 'bun.lock')), true, 'bun.lock must exist');
  assert.equal(
    fs.existsSync(path.join(rootDir, 'package-lock.json')),
    false,
    'Avoid dual conflicting package-lock.json alongside bun.lock'
  );
  assert.match(ciYml, /oven-sh\/setup-bun@v2/);
  assert.match(ciYml, /bun install --frozen-lockfile/);
  assert.equal(ciYml.includes('npm install --no-audit --no-fund'), false);
});

test('Android CI Readiness: complete Gradle 9.3.1 Wrapper, AGP 9.1.1 compatibility, and ./gradlew CI execution are configured', () => {
  const gradlewPath = path.join(rootDir, 'android', 'gradlew');
  const gradlewBatPath = path.join(rootDir, 'android', 'gradlew.bat');
  const wrapperJarPath = path.join(rootDir, 'android', 'gradle', 'wrapper', 'gradle-wrapper.jar');
  const wrapperPropsPath = path.join(rootDir, 'android', 'gradle', 'wrapper', 'gradle-wrapper.properties');

  assert.equal(fs.existsSync(gradlewPath), true, 'android/gradlew must exist');
  assert.equal(fs.existsSync(gradlewBatPath), true, 'android/gradlew.bat must exist');
  assert.equal(fs.existsSync(wrapperJarPath), true, 'android/gradle/wrapper/gradle-wrapper.jar must exist');
  assert.equal(fs.existsSync(wrapperPropsPath), true, 'android/gradle/wrapper/gradle-wrapper.properties must exist');

  const gradlewStat = fs.statSync(gradlewPath);
  assert.notEqual(gradlewStat.mode & 0o111, 0, 'android/gradlew must have executable permission bits');

  const gradlewSrc = fs.readFileSync(gradlewPath, 'utf8');
  assert.equal(gradlewSrc.includes('\r\n'), false, 'android/gradlew must use POSIX LF line endings');
  assert.match(gradlewSrc, /gradle\/wrapper\/gradle-wrapper\.jar/);
  assert.match(gradlewSrc, /DEFAULT_JVM_OPTS=/);

  const gradlewBatSrc = fs.readFileSync(gradlewBatPath, 'utf8');
  assert.match(gradlewBatSrc, /gradle\\wrapper\\gradle-wrapper\.jar/);

  const jarBuf = fs.readFileSync(wrapperJarPath);
  assert.ok(jarBuf.length > 20_000, 'gradle-wrapper.jar must be non-empty authentic wrapper JAR');
  assert.equal(jarBuf[0], 0x50); // 'P'
  assert.equal(jarBuf[1], 0x4b); // 'K'
  assert.equal(jarBuf.includes('GradleWrapperMain'), true, 'gradle-wrapper.jar must contain GradleWrapperMain');

  const wrapperProps = fs.readFileSync(wrapperPropsPath, 'utf8');
  assert.match(wrapperProps, /gradle-9\.3\.1-bin\.zip/);
  assert.match(
    wrapperProps,
    /distributionSha256Sum=b266d5ff6b90eada6dc3b20cb090e3731302e553a27c5d3e4df1f0d76beaff06/
  );
  assert.match(wrapperProps, /validateDistributionUrl=true/);

  const rootGradle = readRepoFile('android', 'build.gradle.kts');
  assert.match(rootGradle, /id\("com\.android\.application"\)\s+version\s+"9\.1\.1"\s+apply false/);

  const androidGitignore = readRepoFile('android', '.gitignore');
  assert.equal(/gradle-wrapper\.jar/.test(androidGitignore), false);
  assert.equal(/\bgradlew\b/.test(androidGitignore), false);

  const ciYml = readRepoFile('.github', 'workflows', 'ci-build.yml');
  const releaseYml = readRepoFile('.github', 'workflows', 'release-build.yml');

  // Debug workflow (ci-build.yml)
  assert.match(ciYml, /\.\/gradlew --version --no-daemon/);
  assert.match(ciYml, /\.\/gradlew :app:dependencies --configuration debugRuntimeClasspath/);
  assert.match(ciYml, /\.\/gradlew assembleDebug --no-daemon --stacktrace/);
  assert.match(ciYml, /name:\s*cuyara-core-debug-apk/);
  assert.match(ciYml, /android-apk:\s*\n\s*name:\s*Build Android Debug APK/);
  assert.match(ciYml, /retention-days:\s*7/);
  assert.match(ciYml, /com\.cuyara\.core\.debug/);
  assert.equal(ciYml.includes('assembleRelease'), false, 'Debug CI workflow must not invoke assembleRelease');
  assert.equal(/^\s*run:\s*gradle\s+/m.test(ciYml), false, 'CI must invoke ./gradlew wrapper rather than global gradle');

  // Release-only workflow (release-build.yml)
  assert.match(releaseYml, /\.\/gradlew --version --no-daemon/);
  assert.match(releaseYml, /\.\/gradlew :app:dependencies --configuration releaseRuntimeClasspath/);
  assert.match(releaseYml, /\.\/gradlew assembleRelease --no-daemon --stacktrace/);
  assert.match(releaseYml, /name:\s*cuyara-core-release-apk/);
  assert.match(releaseYml, /android-release-apk:\s*\n\s*name:\s*Build Signed Android Release APK/);
  assert.match(releaseYml, /needs:\s*prepare-release-assets/);
  assert.match(releaseYml, /retention-days:\s*3/);
  assert.match(releaseYml, /com\.cuyara\.core/);
  assert.equal(releaseYml.includes('assembleDebug'), false, 'Release workflow must not invoke assembleDebug');
  assert.equal(releaseYml.includes('android-apk'), false, 'Release workflow must not depend on Debug job android-apk');
  assert.equal(/^\s*run:\s*gradle\s+/m.test(releaseYml), false, 'Release CI must invoke ./gradlew wrapper rather than global gradle');
});
