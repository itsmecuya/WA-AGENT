import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  containsUnicodeLetter,
  containsUnicodeLetterFallback,
  resetUnicodeLetterProbeForTest,
} from '../src/core/unicodeText.ts';
import {
  getContactAvatarInitials,
  getContactInitialLetter as getFrontendInitialLetter,
  isNamedContact as isFrontendNamedContact,
} from '../src/core/contactsMediaState.ts';
import {
  ContactManager,
  getContactInitialLetter as getBackendInitialLetter,
  isNamedContact as isBackendNamedContact,
} from './contactManager.ts';
import {
  copyFilteredTree,
  isForbiddenSecretAsset,
  scanForForbiddenAssets,
  verifyBundledAssetsSecurity,
} from '../scripts/bundle-project-zip.mjs';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function stopChild(child: ChildProcess | null): Promise<void> {
  if (!child || child.exitCode !== null || child.killed) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    child.once('exit', done);
    child.kill('SIGTERM');
    setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
      done();
    }, 2500);
  });
}

test('FIX-007 Part A: Unicode letter detection supports ASCII, Indonesian, accented, non-Latin, and stylized names while rejecting digits/specials/emoji', () => {
  const validLetterSamples = [
    'Budi',
    'Alice 123',
    '628123 Budi',
    'CS01',
    'Budi Santoso, S.Kom.',
    'Kopi Susu — Toko',
    'Ångström',
    'Café',
    'José',
    'François',
    'Éclair',
    'Müller',
    'أحمد',
    'Алексей',
    '田中',
    '민수',
    'สมชาย',
    '𝐁𝐮𝐝𝐢',
    '𝓐𝓵𝓲𝓬𝓮',
  ];

  const nonLetterSamples = [
    '',
    '   ',
    '1234567890',
    '+62 812-3456-7890',
    '0812-3456-7890',
    '---',
    '()+-_@#$%',
    '×÷',
    '😊🔥👍',
    '🤖 1234',
  ];

  for (const sample of validLetterSamples) {
    assert.equal(
      containsUnicodeLetter(sample),
      true,
      `Expected containsUnicodeLetter(${JSON.stringify(sample)}) to be true`
    );
    assert.equal(
      containsUnicodeLetterFallback(sample),
      true,
      `Expected containsUnicodeLetterFallback(${JSON.stringify(sample)}) to be true`
    );
  }

  for (const sample of nonLetterSamples) {
    assert.equal(
      containsUnicodeLetter(sample),
      false,
      `Expected containsUnicodeLetter(${JSON.stringify(sample)}) to be false`
    );
    assert.equal(
      containsUnicodeLetterFallback(sample),
      false,
      `Expected containsUnicodeLetterFallback(${JSON.stringify(sample)}) to be false`
    );
  }
});

test('FIX-007 Part A: Simulated non-ICU Javet RegExp SyntaxError falls back seamlessly for backend and frontend contact helpers', () => {
  const OriginalRegExp = globalThis.RegExp;

  const MockNonIcuRegExp = new Proxy(OriginalRegExp, {
    construct(target, args, newTarget) {
      const pattern = args[0];
      const flags = args[1];
      const patternStr = pattern instanceof OriginalRegExp ? pattern.source : String(pattern ?? '');
      const flagsStr =
        flags !== undefined
          ? String(flags)
          : pattern instanceof OriginalRegExp
            ? pattern.flags
            : '';
      if (/\\p\{|\\P\{/.test(patternStr) && flagsStr.includes('u')) {
        throw new SyntaxError(
          `Invalid regular expression: /${patternStr}/${flagsStr}: Invalid property name in character class`
        );
      }
      return Reflect.construct(target, args, newTarget);
    },
    apply(target, thisArg, args) {
      const pattern = args[0];
      const flags = args[1];
      const patternStr = pattern instanceof OriginalRegExp ? pattern.source : String(pattern ?? '');
      const flagsStr =
        flags !== undefined
          ? String(flags)
          : pattern instanceof OriginalRegExp
            ? pattern.flags
            : '';
      if (/\\p\{|\\P\{/.test(patternStr) && flagsStr.includes('u')) {
        throw new SyntaxError(
          `Invalid regular expression: /${patternStr}/${flagsStr}: Invalid property name in character class`
        );
      }
      return Reflect.apply(target, thisArg, args);
    },
  });

  const tmpDir = makeTempDir('cuyara-fix007-contacts-');
  try {
    globalThis.RegExp = MockNonIcuRegExp;
    resetUnicodeLetterProbeForTest();

    assert.equal(containsUnicodeLetter('José — Toko Kopi'), true);
    assert.equal(containsUnicodeLetter('Ångström'), true);
    assert.equal(containsUnicodeLetter('6281234567890'), false);
    assert.equal(containsUnicodeLetter('😊🔥'), false);

    const contacts = [
      {
        jid: '628111000001@s.whatsapp.net',
        phoneNumber: '628111000001',
        name: 'Café Nusantara — Budi',
        lastSyncedAtMs: 1000,
      },
      {
        jid: '628111000002@s.whatsapp.net',
        phoneNumber: '628111000002',
        name: 'Éclair Store',
        lastSyncedAtMs: 1000,
      },
      {
        jid: '628111000003@s.whatsapp.net',
        phoneNumber: '628111000003',
        name: '+62 811-1000-003',
        lastSyncedAtMs: 1000,
      },
      {
        jid: '628111000004@s.whatsapp.net',
        phoneNumber: '628111000004',
        name: '628111000004',
        lastSyncedAtMs: 1000,
      },
      {
        jid: '628111000005@s.whatsapp.net',
        phoneNumber: '628111000005',
        name: '😊🔥',
        lastSyncedAtMs: 1000,
      },
    ];

    assert.equal(isBackendNamedContact(contacts[0]), true);
    assert.equal(isFrontendNamedContact(contacts[0]), true);
    assert.equal(isBackendNamedContact(contacts[1]), true);
    assert.equal(isFrontendNamedContact(contacts[1]), true);
    assert.equal(isBackendNamedContact(contacts[2]), false);
    assert.equal(isFrontendNamedContact(contacts[2]), false);
    assert.equal(isBackendNamedContact(contacts[3]), false);
    assert.equal(isFrontendNamedContact(contacts[3]), false);
    assert.equal(getBackendInitialLetter(contacts[1]), 'E');
    assert.equal(getFrontendInitialLetter(contacts[1]), 'E');
    assert.equal(getContactAvatarInitials(contacts[0]), 'CN');
    assert.equal(getContactAvatarInitials(contacts[3]), '04');

    const mgr = new ContactManager(tmpDir);
    mgr.upsertFromBaileys(
      contacts.map((c) => ({
        id: c.jid,
        phoneNumber: c.phoneNumber,
        name: c.name,
      }))
    );
    const namedPage = mgr.queryPaginated({ group: 'NAMED', offset: 0, limit: 20 });
    const unnamedPage = mgr.queryPaginated({ group: 'UNNAMED', offset: 0, limit: 20 });
    assert.equal(namedPage.filteredTotal, 3);
    assert.equal(unnamedPage.filteredTotal, 2);
  } finally {
    globalThis.RegExp = OriginalRegExp;
    resetUnicodeLetterProbeForTest();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('FIX-007 Part A: Source files and compiled server-bundle.cjs contain zero unguarded \\p{} / \\P{} regex literals', () => {
  const rootDir = process.cwd();
  const walk = (dir: string, exts: string[], out: string[] = []): string[] => {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build'].includes(ent.name)) continue;
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(abs, exts, out);
      else if (exts.some((ext) => ent.name.endsWith(ext))) out.push(abs);
    }
    return out;
  };

  const sourceFiles = [
    ...walk(path.join(rootDir, 'src'), ['.ts', '.tsx', '.js']),
    ...walk(path.join(rootDir, 'server'), ['.ts', '.js']),
    ...walk(path.join(rootDir, 'plugins'), ['.js']),
  ];

  for (const file of sourceFiles) {
    if (file.endsWith('.test.ts')) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      // Allow ONLY the dynamic try/catch probe string inside unicodeText.ts (`new RegExp('[a-zA-Z\\\\p{L}]', 'u')`), never any /.../u literal.
      if (/\/[^\n/]*\\(?:p|P)\{[^}]*\}[^\n/]*\/[a-zA-Z]*/.test(line)) {
        assert.fail(`Found incompatible \\p{} regex literal in ${file}:${idx + 1}: ${line.trim()}`);
      }
    });
  }

  const bundlePath = path.join(
    rootDir,
    'android',
    'app',
    'src',
    'main',
    'assets',
    'bot-runtime',
    'server-bundle.cjs'
  );
  assert.equal(fs.existsSync(bundlePath), true, 'server-bundle.cjs must exist');
  const bundleContent = fs.readFileSync(bundlePath, 'utf8');
  assert.equal(
    /\/[^\n/]*\\(?:p|P)\{[^}]*\}[^\n/]*\/[a-zA-Z]*/.test(bundleContent),
    false,
    'server-bundle.cjs must not contain any /...\\p{}/u regex literal'
  );
  assert.equal(
    bundleContent.includes('/[a-zA-Z\\p{L}]/u'),
    false,
    'server-bundle.cjs must not contain /[a-zA-Z\\p{L}]/u'
  );
});

test('FIX-007 Part A: Compiled server-bundle.cjs boots cleanly under simulated non-ICU engine (Intl disabled + \\p{} throws) and /api/health returns 200 READY', async () => {
  const rootDir = process.cwd();
  const bundlePath = path.join(
    rootDir,
    'android',
    'app',
    'src',
    'main',
    'assets',
    'bot-runtime',
    'server-bundle.cjs'
  );
  const webDistDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'web');
  assert.equal(fs.existsSync(bundlePath), true, 'server-bundle.cjs must exist');

  const tmpRoot = makeTempDir('cuyara-fix007-nonicu-boot-');
  const isolatedDataDir = path.join(tmpRoot, 'bot_data');
  fs.mkdirSync(isolatedDataDir, { recursive: true });

  let child: ChildProcess | null = null;
  try {
    const localToken = 'fix007-nonicu-token';
    const bootScript = `
      const OriginalRegExp = globalThis.RegExp;
      const NonIcuRegExp = function(pattern, flags) {
        const p = pattern instanceof OriginalRegExp ? pattern.source : String(pattern);
        const f = flags !== undefined ? String(flags) : (pattern instanceof OriginalRegExp ? pattern.flags : '');
        if (/\\\\p\\{|\\\\P\\{/.test(p) && f.includes('u')) {
          throw new SyntaxError('Invalid regular expression: /' + p + '/' + f + ': Invalid property name in character class');
        }
        return new OriginalRegExp(pattern, flags);
      };
      NonIcuRegExp.prototype = OriginalRegExp.prototype;
      Object.setPrototypeOf(NonIcuRegExp, OriginalRegExp);
      globalThis.RegExp = NonIcuRegExp;
      try { Object.defineProperty(globalThis, 'Intl', { value: undefined, configurable: true }); } catch (_) {}

      globalThis.__cuyaraAndroidHost = {
        getEnvironmentInfoJson: () => JSON.stringify({ ffmpeg: false, ffprobe: false, androidBitmap: false, platform: 'android', abi: 'arm64-v8a' }),
        notifyServerListening: (port) => process.stdout.write('NONICU_LISTENING:' + port + '\\n'),
        notifyServerError: (msg) => process.stderr.write('NONICU_HOST_ERROR:' + msg + '\\n'),
      };
      require(process.argv[1]);
    `;

    child = spawn(process.execPath, ['-e', bootScript, bundlePath], {
      cwd: path.dirname(bundlePath),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '0',
        BOT_STORAGE_DIR: isolatedDataDir,
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_ANDROID_AUTOSTART: '1',
        CUYARA_ANDROID_AUTO_RESUME: '0',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
        CUYARA_STATIC_DIST_DIR: webDistDir,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const port = await new Promise<number>((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timeout waiting for non-ICU bundle boot. stdout=${stdout} stderr=${stderr}`));
        }
      }, 15_000);

      child?.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
        const match = stdout.match(/NONICU_LISTENING:(\d+)/);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
      child?.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      child?.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Non-ICU bundle exited early (${code}). stdout=${stdout} stderr=${stderr}`));
        }
      });
    });

    assert.ok(port > 0);
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { 'x-cuyara-local-token': localToken },
    });
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      ok?: boolean;
      ready?: boolean;
      lifecycleState?: string;
    };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.ready, true);
    assert.equal(healthJson.lifecycleState, 'READY');

    const authRes = await fetch(`${baseUrl}/api/auth/status`, {
      headers: { 'x-cuyara-local-token': localToken },
    });
    assert.equal(authRes.status, 200);
    const authJson = (await authRes.json()) as { authEnforced?: boolean };
    assert.equal(authJson.authEnforced, false);
  } finally {
    await stopChild(child);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('FIX-007 Part B & C: Android Gradle, Manifest, and CI workflow preserve SDK/ABI/release signing and enable deterministic Debug signing', () => {
  const rootDir = process.cwd();
  const appGradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle.kts'), 'utf8');
  const manifest = fs.readFileSync(
    path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
    'utf8'
  );
  const ciYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'ci-build.yml'), 'utf8');
  const releaseYml = fs.readFileSync(
    path.join(rootDir, '.github', 'workflows', 'release-build.yml'),
    'utf8'
  );
  const rootGitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  const androidGitignore = fs.readFileSync(path.join(rootDir, 'android', '.gitignore'), 'utf8');

  // Preserve Android SDK, package ID, ABI, and Release signing for WA AGENT
  assert.match(appGradle, /namespace\s*=\s*"wa\.agent\.cuya"/);
  assert.match(appGradle, /applicationId\s*=\s*"wa\.agent\.cuya"/);
  assert.match(appGradle, /compileSdk\s*=\s*36/);
  assert.match(appGradle, /targetSdk\s*=\s*36/);
  assert.match(appGradle, /minSdk\s*=\s*26/);
  assert.match(appGradle, /abiFilters\s*\+=\s*listOf\("arm64-v8a"\)/);
  assert.match(appGradle, /versionCode\s*=\s*1/);
  assert.match(appGradle, /versionName\s*=\s*"1\.0\.0"/);
  assert.match(appGradle, /applicationIdSuffix\s*=\s*"\.debug"/);
  assert.match(appGradle, /versionNameSuffix\s*=\s*"-debug"/);
  assert.match(appGradle, /CUYARA_CORE_DEBUG_STORE_FILE/);
  assert.match(appGradle, /CUYARA_CORE_STORE_FILE/);
  assert.match(appGradle, /getByName\("debug"\)/);
  assert.match(appGradle, /create\("release"\)/);

  // Manifest must not hardcode conflicting package authority strings
  assert.equal(/android:authorities="com\.cuyara\.(?:lite|core)/.test(manifest), false);

  // Debug CI workflow handles optional consistent Debug keystore; Release workflow handles permanent Release keystore
  assert.match(ciYml, /CUYARA_CORE_DEBUG_KEYSTORE_BASE64/);
  assert.match(ciYml, /CUYARA_CORE_DEBUG_STORE_FILE/);
  assert.match(ciYml, /keytool -printcert -jarfile/);
  assert.match(ciYml, /cuyara-core-debug\.jks/);
  assert.match(releaseYml, /cuyara-core-release\.jks/);
  assert.match(releaseYml, /CUYARA_CORE_STORE_FILE/);
  assert.match(rootGitignore, /android\/debug-keystore\.properties/);
  assert.match(androidGitignore, /debug-keystore\.properties/);
});

test('Android packaged web entry uses LF line endings for clean cross-platform diffs', () => {
  const webIndex = fs.readFileSync(
    path.join(process.cwd(), 'android', 'app', 'src', 'main', 'assets', 'web', 'index.html')
  );
  assert.equal(webIndex.includes(0x0d), false);
});

test('FIX-009 Task G: Release signing fails fast when missing, keeps Debug independent, blocks secret leakage into assets/Git, and ships custody docs', () => {
  const rootDir = process.cwd();
  const appGradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle.kts'), 'utf8');
  const releaseYml = fs.readFileSync(
    path.join(rootDir, '.github', 'workflows', 'release-build.yml'),
    'utf8'
  );
  const rootGitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  const androidGitignore = fs.readFileSync(path.join(rootDir, 'android', '.gitignore'), 'utf8');
  const bundleScript = fs.readFileSync(path.join(rootDir, 'scripts', 'bundle-project-zip.mjs'), 'utf8');
  const releaseDocPath = path.join(rootDir, 'docs', 'ANDROID-RELEASE-SIGNING.md');
  const keystoreExample = fs.readFileSync(
    path.join(rootDir, 'android', 'keystore.properties.example'),
    'utf8'
  );

  // Gradle fail-fast guard for Release tasks + Core env var support (no Lite fallback)
  assert.match(appGradle, /gradle\.taskGraph\.whenReady/);
  assert.match(appGradle, /throw GradleException/);
  assert.match(appGradle, /CUYARA_CORE_RELEASE_KEYSTORE_PATH/);
  assert.match(appGradle, /CUYARA_CORE_STORE_FILE/);
  assert.equal(appGradle.includes('CUYARA_LITE_'), false, 'Core Gradle must not reference CUYARA_LITE_* signing vars');
  assert.match(appGradle, /enableV2Signing\s*=\s*true/);
  assert.match(appGradle, /enableV3Signing\s*=\s*true/);

  // Placeholder-only example template
  assert.match(keystoreExample, /REPLACE_WITH_STRONG_STORE_PASSWORD/);
  assert.match(keystoreExample, /keyAlias=cuyara-core/);

  // Keystore formats excluded in gitignore and asset bundler
  assert.match(rootGitignore, /\*\.p12/);
  assert.match(androidGitignore, /\*\.p12/);
  assert.match(bundleScript, /FORBIDDEN_ASSET_PATTERNS/);
  assert.match(bundleScript, /isForbiddenSecretAsset/);

  // Release CI validates incomplete Core release secrets, restricts temp file permissions, verifies apksigner v2/v3 + SHA-256 + package ID + ARM64 + 16KB ELF, and stays independent of Debug
  assert.match(releaseYml, /CUYARA_CORE_KEYSTORE_BASE64/);
  assert.match(releaseYml, /CUYARA_CORE_STORE_PASSWORD/);
  assert.match(releaseYml, /CUYARA_CORE_KEY_ALIAS/);
  assert.match(releaseYml, /CUYARA_CORE_KEY_PASSWORD/);
  assert.match(releaseYml, /CUYARA_CORE_EXPECTED_CERT_SHA256/);
  assert.equal(releaseYml.includes('CUYARA_LITE_'), false, 'Core Release CI must not reference CUYARA_LITE_* secrets');
  assert.equal(releaseYml.includes('assembleDebug'), false, 'Core Release CI must not run assembleDebug');
  assert.equal(releaseYml.includes('android-apk'), false, 'Core Release CI must not depend on Debug job');
  assert.match(releaseYml, /chmod 600/);
  assert.match(releaseYml, /apksigner/);
  assert.match(releaseYml, /APK Signature Scheme v2\): true/);
  assert.match(releaseYml, /APK Signature Scheme v3\): true/);
  assert.match(releaseYml, /wa\.agent\.cuya/);
  assert.match(releaseYml, /arm64-v8a/);
  assert.match(releaseYml, /0x4000/);
  assert.match(releaseYml, /if:\s*always\(\)/);

  // Documentation exists and does not store real secrets
  assert.equal(fs.existsSync(releaseDocPath), true);
  const releaseDoc = fs.readFileSync(releaseDocPath, 'utf8');
  assert.match(releaseDoc, /keytool -genkeypair/);
  assert.match(releaseDoc, /apksigner/i);
  assert.match(releaseDoc, /\$ApkSigner verify/);
  assert.match(releaseDoc, /Play Protect/i);

  // Verify NO actual keystore or untracked keystore.properties exists inside repo or assets
  const checkForbiddenFiles = (dir: string): string[] => {
    const hits: string[] = [];
    if (!fs.existsSync(dir)) return hits;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build'].includes(ent.name)) continue;
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        hits.push(...checkForbiddenFiles(abs));
      } else if (
        /\.(jks|keystore|p12|pfx)$/i.test(ent.name) ||
        ent.name === 'keystore.properties' ||
        ent.name === 'debug-keystore.properties'
      ) {
        hits.push(abs);
      }
    }
    return hits;
  };
  assert.deepEqual(checkForbiddenFiles(rootDir), []);
});

test('WA AGENT v1.0.0 (Build 1): Gradle metadata, package.json, welcome config, Developer Hub manifest, CI APK naming, and historical CHANGELOG.md match release contract', () => {
  const rootDir = process.cwd();
  const appGradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle.kts'), 'utf8');
  const releaseYml = fs.readFileSync(
    path.join(rootDir, '.github', 'workflows', 'release-build.yml'),
    'utf8'
  );
  const ciYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'ci-build.yml'), 'utf8');
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
  ) as { version?: string };
  const welcomeJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'cuyara-welcome.json'), 'utf8')
  ) as { version?: string; latestAppVersion?: string; latestAppVersionCode?: number };
  const distWelcomeJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'docs', 'distribution', 'cuyara-welcome.json'), 'utf8')
  ) as { version?: string; latestAppVersion?: string; latestAppVersionCode?: number };
  const productJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'docs', 'distribution', 'developer-hub', 'product.json'), 'utf8')
  ) as { packageName?: string; version?: string; versionCode?: number };
  const buildStamp = JSON.parse(
    fs.readFileSync(
      path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'bot-runtime', 'build-stamp.json'),
      'utf8'
    )
  ) as { appPackageId?: string; appVersionName?: string; appVersionCode?: number };
  const webIndexHtml = fs.readFileSync(
    path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'web', 'index.html'),
    'utf8'
  );
  const changelogPath = path.join(rootDir, 'CHANGELOG.md');
  const configMigrationSrc = fs.readFileSync(
    path.join(rootDir, 'server', 'configMigration.ts'),
    'utf8'
  );

  assert.match(appGradle, /applicationId\s*=\s*"wa\.agent\.cuya"/);
  assert.match(appGradle, /versionCode\s*=\s*1/);
  assert.match(appGradle, /versionName\s*=\s*"1\.0\.0"/);
  assert.match(appGradle, /abiFilters\s*\+=\s*listOf\("arm64-v8a"\)/);
  assert.equal(pkgJson.version, '1.0.0');
  assert.equal(welcomeJson.version, '1.0.0');
  assert.equal(welcomeJson.latestAppVersion, '1.0.0');
  assert.equal(welcomeJson.latestAppVersionCode, 1);
  assert.equal(distWelcomeJson.version, '1.0.0');
  assert.equal(distWelcomeJson.latestAppVersion, '1.0.0');
  assert.equal(distWelcomeJson.latestAppVersionCode, 1);
  assert.equal(productJson.packageName, 'wa.agent.cuya');
  assert.equal(productJson.version, '1.0.0');
  assert.equal(productJson.versionCode, 1);
  assert.equal(buildStamp.appPackageId, 'wa.agent.cuya');
  assert.equal(buildStamp.appVersionName, '1.0.0');
  assert.equal(buildStamp.appVersionCode, 1);
  assert.match(webIndexHtml, /<title>WA AGENT/);
  assert.equal(/<title>\s*CUYARA Core/i.test(webIndexHtml), false);
  assert.match(ciYml, /test "\$DEBUG_PKG_ID" = "wa\.agent\.cuya\.debug"/);
  assert.match(releaseYml, /test "\$PKG_ID" = "wa\.agent\.cuya"/);
  assert.match(releaseYml, /CUYARA\.Core\.v\$\{RELEASE_VERSION_NAME\}\.\$\{RELEASE_VERSION_CODE\}\.apk/);
  assert.match(releaseYml, /\$\{RELEASE_APK\}\.sha256/);

  assert.equal(fs.existsSync(changelogPath), true, 'CHANGELOG.md must exist');
  const changelog = fs.readFileSync(changelogPath, 'utf8');
  assert.match(changelog, /^## \[1\.2\.0\] - 2026-12-23/m);
  assert.match(changelog, /versionCode:\s*3/i);
  assert.match(changelog, /^## \[v1\.1\.0\]/m);
  assert.match(changelog, /versionCode:\s*2/i);
  assert.match(changelog, /^## \[v1\.0\.0\]/m);
  assert.match(changelog, /versionCode:\s*1/i);
  assert.match(changelog, /com\.cuyara\.core/);
  assert.match(changelog, /CUYARA_CORE_CONFIG_MIGRATION_V1/);
  assert.match(
    configMigrationSrc,
    /CONFIG_MIGRATION_FORMAT\s*=\s*'CUYARA_CORE_CONFIG_MIGRATION_V1'/
  );
  assert.equal(
    changelog.includes('2.0.1-native'),
    false,
    'Public CHANGELOG.md must not advertise internal 2.0.1-native version'
  );
});

test('CUYARA-CI-SECURITY-BUNDLE-FIX-01: packaging filters block all signing/keystore files while fail-closed security scanner detects any leak', () => {
  const forbiddenSamples = [
    'cuyara-release.jks',
    'nested/cuyara-debug.keystore',
    'cert.p12',
    'signing.pfx',
    'private.pem',
    'session.key',
    'upload.pk8',
    'app.mobileprovision',
    'android/keystore.properties',
    'android/debug-keystore.properties',
    'keystore.properties.example',
    'keystore.properties.bak',
    'signing.properties',
    'local.properties',
    '.env',
    'sub/.env.local',
    'auth_info_baileys/creds.json',
    'bot_data/config.json',
  ];
  for (const sample of forbiddenSamples) {
    assert.equal(
      isForbiddenSecretAsset(sample),
      true,
      `Expected isForbiddenSecretAsset(${JSON.stringify(sample)}) to be true`
    );
  }

  const allowedSamples = [
    'bot-runtime/server-bundle.cjs',
    'bot-runtime/build-stamp.json',
    'web/index.html',
    'server/assets/owner-qris.jpg',
    'docs/ANDROID-RELEASE-SIGNING.md',
    '.env.example',
  ];
  for (const sample of allowedSamples) {
    assert.equal(
      isForbiddenSecretAsset(sample),
      false,
      `Expected isForbiddenSecretAsset(${JSON.stringify(sample)}) to be false`
    );
  }

  const tmpRoot = makeTempDir('cuyara-ci-sec-');
  try {
    const srcTree = path.join(tmpRoot, 'srcTree');
    const destTree = path.join(tmpRoot, 'destTree');
    fs.mkdirSync(path.join(srcTree, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(srcTree, 'index.html'), '<html>ok</html>');
    fs.writeFileSync(path.join(srcTree, 'nested', 'app.js'), 'console.log("ok")');
    fs.writeFileSync(path.join(srcTree, 'cuyara-release.jks'), 'fake-jks');
    fs.writeFileSync(path.join(srcTree, 'nested', 'debug.keystore'), 'fake-keystore');
    fs.writeFileSync(path.join(srcTree, 'keystore.properties'), 'storePassword=secret');
    fs.writeFileSync(path.join(srcTree, 'keystore.properties.example'), 'example');
    fs.writeFileSync(path.join(srcTree, 'cert.p12'), 'fake-p12');
    fs.writeFileSync(path.join(srcTree, 'cert.pfx'), 'fake-pfx');
    fs.writeFileSync(path.join(srcTree, '.env'), 'SECRET=1');

    copyFilteredTree(srcTree, destTree, 'dist');

    assert.equal(fs.existsSync(path.join(destTree, 'index.html')), true);
    assert.equal(fs.existsSync(path.join(destTree, 'nested', 'app.js')), true);
    assert.deepEqual(scanForForbiddenAssets(destTree), []);
    assert.equal(fs.existsSync(path.join(destTree, 'cuyara-release.jks')), false);
    assert.equal(fs.existsSync(path.join(destTree, 'nested', 'debug.keystore')), false);
    assert.equal(fs.existsSync(path.join(destTree, 'keystore.properties')), false);
    assert.equal(fs.existsSync(path.join(destTree, 'keystore.properties.example')), false);
    assert.equal(fs.existsSync(path.join(destTree, 'cert.p12')), false);
    assert.equal(fs.existsSync(path.join(destTree, 'cert.pfx')), false);
    assert.equal(fs.existsSync(path.join(destTree, '.env')), false);

    // Build minimal valid assetsRoot and prove fail-closed check passes when clean, throws when leaked or missing
    const assetsRoot = path.join(tmpRoot, 'assets');
    fs.mkdirSync(path.join(assetsRoot, 'bot-runtime'), { recursive: true });
    fs.mkdirSync(path.join(assetsRoot, 'web'), { recursive: true });
    fs.writeFileSync(path.join(assetsRoot, 'bot-runtime', 'server-bundle.cjs'), 'bundle();');
    fs.writeFileSync(path.join(assetsRoot, 'bot-runtime', 'build-stamp.json'), '{"version":2}');
    fs.writeFileSync(path.join(assetsRoot, 'web', 'index.html'), '<html></html>');

    assert.doesNotThrow(() =>
      verifyBundledAssetsSecurity({
        assetsRootDir: assetsRoot,
        zipEntries: [{ name: 'server.ts' }],
        requireWebIndex: true,
      })
    );

    // Plant forbidden zip entry -> must throw
    assert.throws(
      () =>
        verifyBundledAssetsSecurity({
          assetsRootDir: assetsRoot,
          zipEntries: [{ name: 'android/keystore.properties' }],
          requireWebIndex: true,
        }),
      /SECURITY BLOCK/
    );

    // Plant forbidden file inside assets -> must throw
    fs.writeFileSync(path.join(assetsRoot, 'web', 'leaked-release.jks'), 'secret');
    assert.throws(
      () =>
        verifyBundledAssetsSecurity({
          assetsRootDir: assetsRoot,
          zipEntries: [],
          requireWebIndex: true,
        }),
      /SECURITY BLOCK.*leaked-release\.jks/
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('CUYARA-CI-SECURITY-BUNDLE-FIX-01: CI workflow restores bundled artifact into android/app/src/main/assets and enforces pre/post-upload & APK no-keystore gates', () => {
  const rootDir = process.cwd();
  const ciYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'ci-build.yml'), 'utf8');
  const releaseYml = fs.readFileSync(
    path.join(rootDir, '.github', 'workflows', 'release-build.yml'),
    'utf8'
  );
  const assetsRoot = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets');

  // Verify actual bundled assets on disk are clean and complete
  assert.doesNotThrow(() =>
    verifyBundledAssetsSecurity({
      assetsRootDir: assetsRoot,
      zipEntries: [],
      requireWebIndex: fs.existsSync(path.join(rootDir, 'dist')),
    })
  );

  // Verify Debug CI restores cuyara-core-web-and-project-zip and Release CI restores cuyara-core-release-web-and-project-zip into android/app/src/main/assets
  assert.match(
    ciYml,
    /name:\s*cuyara-core-web-and-project-zip\s*\n\s*path:\s*android\/app\/src\/main\/assets\b/
  );
  assert.match(
    releaseYml,
    /name:\s*cuyara-core-release-web-and-project-zip\s*\n\s*path:\s*android\/app\/src\/main\/assets\b/
  );
  // Pre-upload & post-download fail-closed asset checks on both Debug and Release workflows
  assert.match(ciYml, /Verify bundled runtime assets & fail if any signing secrets leaked/);
  assert.match(ciYml, /Verify bundled runtime assets present and no keystores leaked/);
  assert.match(releaseYml, /Verify bundled runtime assets & fail if any signing secrets leaked/);
  assert.match(releaseYml, /Verify bundled runtime assets present and no keystores leaked/);
  // Debug & Release APK archive leak checks
  assert.match(
    ciYml,
    /! unzip -l "\$APK_PATH" \| grep -iE "\\\.\(jks\|keystore\|p12\|pfx\|pem\|key\|pk8\|mobileprovision\)\$\|keystore\\\.properties/
  );
  assert.match(
    releaseYml,
    /! unzip -l "\$RELEASE_APK" \| grep -iE "\\\.\(jks\|keystore\|p12\|pfx\|pem\|key\|pk8\|mobileprovision\)\$\|keystore\\\.properties/
  );
});



