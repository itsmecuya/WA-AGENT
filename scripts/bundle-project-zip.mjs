import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { build } from 'esbuild';

const rootDir = path.resolve(import.meta.dirname, '..');
const assetsDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets');
const outputZipPath = path.join(assetsDir, 'project.zip');
const botRuntimeDir = path.join(assetsDir, 'bot-runtime');
const webAssetsDir = path.join(assetsDir, 'web');
const distDir = path.join(rootDir, 'dist');

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = crcTable[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export const FORBIDDEN_ASSET_PATTERNS = [
  /\.jks$/i,
  /\.keystore$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.pem$/i,
  /\.key$/i,
  /\.pk8$/i,
  /\.mobileprovision$/i,
  /keystore\.properties/i,
  /signing\.properties/i,
  /(?:^|\/)local\.properties$/i,
  /(?:^|\/)\.env(?!\.example$)/i,
  /(?:^|\/)(?:auth_info_baileys|bot_data|core_data|core_bot)(?:\/|$)/i,
];

export function isForbiddenSecretAsset(relPath) {
  const normalized = String(relPath ?? '').replace(/\\/g, '/');
  return FORBIDDEN_ASSET_PATTERNS.some((re) => re.test(normalized));
}

export function copyFilteredTree(srcDir, destDir, relPrefix = '') {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const item of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const absSrc = path.join(srcDir, item.name);
    const absDest = path.join(destDir, item.name);
    const rel = relPrefix ? `${relPrefix}/${item.name}` : item.name;
    if (isForbiddenSecretAsset(rel)) {
      continue;
    }
    if (item.isDirectory()) {
      copyFilteredTree(absSrc, absDest, rel);
    } else if (item.isFile()) {
      fs.copyFileSync(absSrc, absDest);
    }
  }
}

export function scanForForbiddenAssets(targetDir, relPrefix = '') {
  const hits = [];
  if (!fs.existsSync(targetDir)) return hits;
  for (const item of fs.readdirSync(targetDir, { withFileTypes: true })) {
    const abs = path.join(targetDir, item.name);
    const rel = relPrefix ? `${relPrefix}/${item.name}` : item.name;
    if (item.isDirectory()) {
      if (isForbiddenSecretAsset(rel)) {
        hits.push(rel);
      }
      hits.push(...scanForForbiddenAssets(abs, rel));
    } else if (item.isFile()) {
      if (isForbiddenSecretAsset(rel)) {
        hits.push(rel);
      }
    }
  }
  return hits;
}

/**
 * @param {{ assetsRootDir?: string; zipEntries?: Array<{ name: string }>; requireWebIndex?: boolean }} [opts]
 */
export function verifyBundledAssetsSecurity({
  assetsRootDir = assetsDir,
  zipEntries = [],
  requireWebIndex = fs.existsSync(distDir),
} = {}) {
  const leakedFiles = scanForForbiddenAssets(assetsRootDir);
  if (leakedFiles.length > 0) {
    throw new Error(
      `[bundle:android-assets] SECURITY BLOCK: Forbidden signing/secret file(s) found inside Android assets: ${leakedFiles.join(', ')}`
    );
  }

  const leakedZipEntries = zipEntries
    .map((entry) => entry.name)
    .filter((name) => isForbiddenSecretAsset(name));
  if (leakedZipEntries.length > 0) {
    throw new Error(
      `[bundle:android-assets] SECURITY BLOCK: Forbidden signing/secret entry(ies) found inside project.zip: ${leakedZipEntries.join(', ')}`
    );
  }

  const serverBundlePath = path.join(assetsRootDir, 'bot-runtime', 'server-bundle.cjs');
  const buildStampPath = path.join(assetsRootDir, 'bot-runtime', 'build-stamp.json');
  if (!fs.existsSync(serverBundlePath) || fs.statSync(serverBundlePath).size <= 0) {
    throw new Error('[bundle:android-assets] Missing or empty bot-runtime/server-bundle.cjs');
  }
  if (!fs.existsSync(buildStampPath) || fs.statSync(buildStampPath).size <= 0) {
    throw new Error('[bundle:android-assets] Missing or empty bot-runtime/build-stamp.json');
  }
  if (requireWebIndex) {
    const webIndexPath = path.join(assetsRootDir, 'web', 'index.html');
    if (!fs.existsSync(webIndexPath) || fs.statSync(webIndexPath).size <= 0) {
      throw new Error('[bundle:android-assets] Missing or empty web/index.html');
    }
  }
}

export function validateBundledAssetIdentity({
  assetsRootDir = assetsDir,
  expectedPackageId,
  expectedVersionName,
  expectedVersionCode,
  requireWebIndex = fs.existsSync(distDir),
}) {
  const serverBundlePath = path.join(assetsRootDir, 'bot-runtime', 'server-bundle.cjs');
  const buildStampPath = path.join(assetsRootDir, 'bot-runtime', 'build-stamp.json');
  const stamp = JSON.parse(fs.readFileSync(buildStampPath, 'utf8'));
  const bundleBytes = fs.readFileSync(serverBundlePath);
  const actualSha = crypto.createHash('sha256').update(bundleBytes).digest('hex').slice(0, 16);

  if (stamp.appPackageId !== expectedPackageId) {
    throw new Error(
      `[bundle:android-assets] build-stamp.json appPackageId (${stamp.appPackageId}) != expected (${expectedPackageId})`
    );
  }
  if (stamp.appVersionName !== expectedVersionName || Number(stamp.appVersionCode) !== Number(expectedVersionCode)) {
    throw new Error(
      `[bundle:android-assets] build-stamp.json version (${stamp.appVersionName}#${stamp.appVersionCode}) != expected (${expectedVersionName}#${expectedVersionCode})`
    );
  }
  if (stamp.bundleSha256 !== actualSha || Number(stamp.bundleSizeBytes) !== bundleBytes.length) {
    throw new Error(
      `[bundle:android-assets] build-stamp.json integrity mismatch for server-bundle.cjs`
    );
  }

  if (requireWebIndex) {
    const webIndexPath = path.join(assetsRootDir, 'web', 'index.html');
    const html = fs.readFileSync(webIndexPath, 'utf8');
    if (!html.includes('WA AGENT') || /<title>\s*CUYARA Core/i.test(html)) {
      throw new Error(
        '[bundle:android-assets] web/index.html does not match WA AGENT identity'
      );
    }
  }
}

function collectFilesRecursively(dirPath, prefix, filterFn) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const item of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const abs = path.join(dirPath, item.name);
    const rel = `${prefix}/${item.name}`;
    if (isForbiddenSecretAsset(rel)) {
      continue;
    }
    if (item.isDirectory()) {
      results.push(...collectFilesRecursively(abs, rel, filterFn));
    } else if (item.isFile() && (!filterFn || filterFn(rel))) {
      results.push({ name: rel, data: fs.readFileSync(abs) });
    }
  }
  return results;
}

function readSingleAndroidVersionSource() {
  const gradlePath = path.join(rootDir, 'android', 'app', 'build.gradle.kts');
  const gradleSrc = fs.readFileSync(gradlePath, 'utf8');
  const pkgMatch = /applicationId\s*=\s*"([^"]+)"/.exec(gradleSrc);
  const codeMatch = /versionCode\s*=\s*(\d+)/.exec(gradleSrc);
  const nameMatch = /versionName\s*=\s*"([^"]+)"/.exec(gradleSrc);

  if (!pkgMatch || !codeMatch || !nameMatch) {
    throw new Error(
      `[bundle:android-assets] Failed to parse applicationId/versionCode/versionName from ${gradlePath}`
    );
  }

  const appPackageId = pkgMatch[1].trim();
  const appVersionCode = Number(codeMatch[1]);
  const appVersionName = nameMatch[1].trim();

  const notifierPath = path.join(rootDir, 'src', 'core', 'releaseNotifier.ts');
  if (fs.existsSync(notifierPath)) {
    const notifierSrc = fs.readFileSync(notifierPath, 'utf8');
    const tsPkg = /export const APP_PACKAGE_ID = '([^']+)';/.exec(notifierSrc)?.[1];
    const tsVer = /export const APP_CURRENT_VERSION = '([^']+)';/.exec(notifierSrc)?.[1];
    const tsCode = Number(
      /export const APP_CURRENT_VERSION_CODE = (\d+);/.exec(notifierSrc)?.[1] ?? NaN
    );
    if (tsPkg !== appPackageId || tsVer !== appVersionName || tsCode !== appVersionCode) {
      throw new Error(
        `[bundle:android-assets] Version mismatch between android/app/build.gradle.kts (${appPackageId} ${appVersionName} code=${appVersionCode}) and src/core/releaseNotifier.ts (${tsPkg} ${tsVer} code=${tsCode})`
      );
    }
  }

  return { appPackageId, appVersionName, appVersionCode };
}

export const HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL = '/[\\p{Cc}\\p{Zl}\\p{Zp}]/gu';
export const HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL =
  '/[\\x00-\\x1F\\x7F-\\x9F\\u2028\\u2029]/g';

export function rewriteHookifiedControlCharRegex(source) {
  if (!source.includes(HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL)) {
    return { changed: false, contents: source };
  }
  return {
    changed: true,
    contents: source.replaceAll(
      HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL,
      HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL
    ),
  };
}

async function buildStandaloneBotRuntime() {
  const existingReadmePath = path.join(botRuntimeDir, 'README.md');
  const existingReadme = fs.existsSync(existingReadmePath)
    ? fs.readFileSync(existingReadmePath, 'utf8')
    : null;

  fs.rmSync(botRuntimeDir, { recursive: true, force: true });
  fs.mkdirSync(botRuntimeDir, { recursive: true });
  if (existingReadme) {
    fs.writeFileSync(path.join(botRuntimeDir, 'README.md'), existingReadme, 'utf8');
  }

  const bundleOutPath = path.join(botRuntimeDir, 'server-bundle.cjs');
  const nonIcuRegexCompatPlugin = {
    name: 'cuyara-non-icu-regex-compat',
    setup(buildApi) {
      buildApi.onLoad({ filter: /[\\/]hookified[\\/]dist[\\/].+\.(?:js|cjs|mjs)$/ }, (args) => {
        const source = fs.readFileSync(args.path, 'utf8');
        const rewritten = rewriteHookifiedControlCharRegex(source);
        if (!rewritten.changed) {
          return null;
        }
        return {
          contents: rewritten.contents,
          loader: 'js',
        };
      });
    },
  };

  await build({
    entryPoints: [path.join(rootDir, 'server.ts')],
    outfile: bundleOutPath,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    banner: { js: '(function() {' },
    footer: { js: '})();' },
    sourcemap: false,
    plugins: [nonIcuRegexCompatPlugin],
    // Intentionally keep minify: false for Android Javet 6.0.4 diagnostics and deterministic
    // line-number stack traces (e.g. embeddedRuntime.test.ts codegen check at line 20).
    // Benchmark vs full minify: 15.61 MiB (352,778 lines) vs 9.42 MiB (1,207 lines);
    // ws+syntax+keepNames is 11.86 MiB (1,207 lines) and shifts line numbers.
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

  // Salin aset runtime non-TS yang dibaca backend berdasarkan cwd
  const welcomeSrc = path.join(rootDir, 'cuyara-welcome.json');
  if (fs.existsSync(welcomeSrc)) {
    fs.copyFileSync(welcomeSrc, path.join(botRuntimeDir, 'cuyara-welcome.json'));
  }

  const serverAssetsSrc = path.join(rootDir, 'server', 'assets');
  if (fs.existsSync(serverAssetsSrc)) {
    copyFilteredTree(serverAssetsSrc, path.join(botRuntimeDir, 'server', 'assets'), 'server/assets');
  }

  const pluginsSrc = path.join(rootDir, 'plugins');
  if (fs.existsSync(pluginsSrc)) {
    for (const file of collectFilesRecursively(
      pluginsSrc,
      'plugins',
      (rel) =>
        !rel.includes('node_modules/') &&
        !rel.includes('/data/') &&
        (rel.endsWith('manifest.json') ||
          rel.endsWith('config.json') ||
          rel.endsWith('index.js') ||
          rel.endsWith('README.md'))
    )) {
      const destAbs = path.join(botRuntimeDir, file.name);
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      fs.writeFileSync(destAbs, file.data);
    }
  }

  const docsSrc = path.join(rootDir, 'docs');
  if (fs.existsSync(docsSrc)) {
    fs.mkdirSync(path.join(botRuntimeDir, 'docs'), { recursive: true });
    for (const item of fs.readdirSync(docsSrc)) {
      if (item.endsWith('.md') && !isForbiddenSecretAsset(`docs/${item}`)) {
        fs.copyFileSync(path.join(docsSrc, item), path.join(botRuntimeDir, 'docs', item));
      }
    }
  }

  const androidVersion = readSingleAndroidVersionSource();
  const bundleBytes = fs.readFileSync(bundleOutPath);
  const sha256 = crypto.createHash('sha256').update(bundleBytes).digest('hex').slice(0, 16);
  const stamp = {
    version: 2,
    appPackageId: androidVersion.appPackageId,
    appVersionName: androidVersion.appVersionName,
    appVersionCode: androidVersion.appVersionCode,
    runtime: 'javet-node-android-6.0.4',
    ffmpeg: 'ffmpeg-kit-full-8.1.9',
    bundleSizeBytes: bundleBytes.length,
    bundleSha256: sha256,
    builtAtIso: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(botRuntimeDir, 'build-stamp.json'), JSON.stringify(stamp, null, 2));

  console.log(
    `[bundle:android-assets] Built standalone server-bundle.cjs (${(
      bundleBytes.length /
      (1024 * 1024)
    ).toFixed(2)} MB, sha=${sha256}, app=${androidVersion.appVersionName}#${
      androidVersion.appVersionCode
    }) -> android/app/src/main/assets/bot-runtime/`
  );
}

async function main() {
  fs.mkdirSync(assetsDir, { recursive: true });

  // 1. Bundle standalone Node.js runtime + aset pendukung ke assets/bot-runtime/
  await buildStandaloneBotRuntime();

  // 2. Bangun arsip project.zip lengkap untuk referensi source
  const singleFiles = [
    'server.ts',
    'package.json',
    'tsconfig.json',
    'cuyara-welcome.json',
    'metadata.json',
    'README.md',
    'src/core/autoReadStoryTypes.ts',
    'src/core/groupIdentity.ts',
    'src/core/timeFormat.ts',
    'src/core/unicodeText.ts',
  ];

  const entries = [];
  for (const rel of singleFiles) {
    if (isForbiddenSecretAsset(rel)) continue;
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs)) {
      entries.push({ name: rel, data: fs.readFileSync(abs) });
    }
  }

  entries.push(
    ...collectFilesRecursively(
      path.join(rootDir, 'server'),
      'server',
      (rel) =>
        (rel.endsWith('.ts') && !rel.endsWith('.test.ts')) ||
        (rel.startsWith('server/assets/') && /\.(?:jpe?g|png|webp|ttf|txt)$/i.test(rel))
    )
  );

  entries.push(
    ...collectFilesRecursively(
      path.join(rootDir, 'plugins'),
      'plugins',
      (rel) =>
        !rel.includes('node_modules/') &&
        !rel.includes('/data/') &&
        (rel.endsWith('manifest.json') ||
          rel.endsWith('config.json') ||
          rel.endsWith('index.js') ||
          rel.endsWith('README.md'))
    )
  );

  entries.push(
    ...collectFilesRecursively(
      path.join(rootDir, 'docs'),
      'docs',
      (rel) => rel.endsWith('.md')
    )
  );

  if (fs.existsSync(distDir)) {
    entries.push(...collectFilesRecursively(distDir, 'dist'));

    // Mirror Vite dist/ -> android/app/src/main/assets/web/ dengan filter anti-secret/keystore
    fs.rmSync(webAssetsDir, { recursive: true, force: true });
    copyFilteredTree(distDir, webAssetsDir, 'dist');
    const webIndexPath = path.join(webAssetsDir, 'index.html');
    if (fs.existsSync(webIndexPath)) {
      fs.writeFileSync(webIndexPath, fs.readFileSync(webIndexPath, 'utf8').replace(/\r\n?/g, '\n'));
    }
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));
  const zipBuffer = buildZipBuffer(entries);
  fs.writeFileSync(outputZipPath, zipBuffer);

  // Fail-closed security & completeness verification
  verifyBundledAssetsSecurity({
    assetsRootDir: assetsDir,
    zipEntries: entries,
    requireWebIndex: fs.existsSync(distDir),
  });
  const androidVersion = readSingleAndroidVersionSource();
  validateBundledAssetIdentity({
    assetsRootDir: assetsDir,
    expectedPackageId: androidVersion.appPackageId,
    expectedVersionName: androidVersion.appVersionName,
    expectedVersionCode: androidVersion.appVersionCode,
    requireWebIndex: fs.existsSync(distDir),
  });

  console.log(
    `[bundle:android-assets] Packaged ${entries.length} entries (${(zipBuffer.length / 1024).toFixed(
      1
    )} KB) -> android/app/src/main/assets/project.zip`
  );
  if (fs.existsSync(webAssetsDir)) {
    console.log('[bundle:android-assets] Synced dist/ -> android/app/src/main/assets/web/');
  }
}

const isMainEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMainEntry) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
