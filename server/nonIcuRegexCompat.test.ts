import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL,
  HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL,
  rewriteHookifiedControlCharRegex,
} from '../scripts/bundle-project-zip.mjs';

test('non-ICU compat: rewritten control-char regex is 100% equivalent across all valid Unicode scalar values', () => {
  const unicodeRe = /[\p{Cc}\p{Zl}\p{Zp}]/u;
  const nonIcuRe = /[\x00-\x1F\x7F-\x9F\u2028\u2029]/;

  let matchedCount = 0;
  for (let cp = 0; cp <= 0x10ffff; cp += 1) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    const ch = String.fromCodePoint(cp);
    const expected = unicodeRe.test(ch);
    const actual = nonIcuRe.test(ch);
    if (expected) matchedCount += 1;
    assert.equal(
      actual,
      expected,
      `Mismatch at U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
    );
  }
  assert.equal(matchedCount, 67);
});

test('non-ICU compat: rewriteHookifiedControlCharRegex transforms only the exact target literal and leaves unrelated regexes unchanged', () => {
  const sample = [
    'const ERROR_EVENT = "error";',
    'const FORMAT_SPECIFIER = /%(?=[\\d.]*[sdifjoOc%])/g;',
    `const CONTROL_CHARACTER = ${HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL};`,
    'const OTHER_UNICODE = /[\\p{L}]/gu;',
  ].join('\n');

  const res = rewriteHookifiedControlCharRegex(sample);
  assert.equal(res.changed, true);
  assert.equal(res.contents.includes(HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL), false);
  assert.equal(res.contents.includes(HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL), true);
  assert.equal(res.contents.includes('/%(?=[\\d.]*[sdifjoOc%])/g'), true);
  assert.equal(res.contents.includes('/[\\p{L}]/gu'), true);

  // Untouched files report changed: false and return exact original string
  const untouched = 'const CLEAN = /[a-z0-9]+/gi;\n';
  const resUntouched = rewriteHookifiedControlCharRegex(untouched);
  assert.equal(resUntouched.changed, false);
  assert.equal(resUntouched.contents, untouched);

  // Line count stays identical to preserve deterministic stack-trace line numbers
  assert.equal(res.contents.split('\n').length, sample.split('\n').length);
});

test('non-ICU compat: generated server-bundle.cjs contains rewritten literal while node_modules stays untouched', () => {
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
  assert.equal(fs.existsSync(bundlePath), true, 'server-bundle.cjs must exist');
  const bundleSrc = fs.readFileSync(bundlePath, 'utf8');

  assert.equal(bundleSrc.includes(HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL), false);
  const rewrittenHits = bundleSrc.split(HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL).length - 1;
  assert.equal(rewrittenHits, 2, `Expected 2 rewritten hookified literals, found ${rewrittenHits}`);

  // Confirm dependencies in node_modules were not modified on disk
  for (const rel of [
    'node_modules/hashery/node_modules/hookified/dist/node/index.js',
    'node_modules/@cacheable/memory/node_modules/hookified/dist/node/index.js',
  ]) {
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs)) {
      const nmSrc = fs.readFileSync(abs, 'utf8');
      assert.equal(nmSrc.includes(HOOKIFIED_CONTROL_CHAR_REGEX_LITERAL), true);
      assert.equal(nmSrc.includes(HOOKIFIED_NON_ICU_CONTROL_CHAR_REGEX_LITERAL), false);
    }
  }
});
