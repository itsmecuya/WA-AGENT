import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractEventTimestampMs,
  formatIndonesianDateTime,
  formatIndonesianDateTimeWithZone,
  formatIndonesianTimeOnly,
  getLocalTimezoneLabel,
  parseTimestampMs,
} from '../src/core/timeFormat.ts';

test('timeFormat converts UTC timestamps to requested/local device timezones cleanly in Indonesian 24h format', () => {
  // 2026-12-06T08:15:31.000Z == 15:15:31 WIB (UTC+7) == 16:15:31 WITA (UTC+8)
  const utcMs = Date.UTC(2026, 11, 6, 8, 15, 31);

  assert.equal(
    formatIndonesianDateTime(utcMs, { timeZone: 'Asia/Jakarta' }),
    '15:15:31, Minggu, 6 Desember 2026'
  );
  assert.equal(
    formatIndonesianDateTime(utcMs, { timeZone: 'Asia/Makassar' }),
    '16:15:31, Minggu, 6 Desember 2026'
  );
  assert.equal(
    formatIndonesianDateTime(utcMs, { timeZone: 'America/New_York' }),
    '03:15:31, Minggu, 6 Desember 2026'
  );
  assert.equal(formatIndonesianTimeOnly(utcMs, { timeZone: 'Asia/Jakarta' }), '15:15:31');

  const withZone = formatIndonesianDateTimeWithZone(utcMs, { timeZone: 'Asia/Jakarta' });
  assert.match(withZone, /^15:15:31, Minggu, 6 Desember 2026 \(.+\)$/);

  const tzLabel = getLocalTimezoneLabel(utcMs);
  assert.ok(tzLabel.length > 0);
});

test('timeFormat safely handles seconds vs milliseconds, Baileys Long objects, and missing/invalid timestamps without faking Date.now()', () => {
  const expectedSec = 1765008931;
  const expectedMs = expectedSec * 1000;

  assert.equal(parseTimestampMs(expectedSec), expectedMs);
  assert.equal(parseTimestampMs(expectedMs), expectedMs);
  assert.equal(parseTimestampMs({ low: expectedSec, high: 0, unsigned: true }), expectedMs);
  assert.equal(
    parseTimestampMs({ toNumber: () => expectedSec }),
    expectedMs
  );

  // Invalid or zero values never invent Date.now()
  assert.equal(extractEventTimestampMs(null), null);
  assert.equal(extractEventTimestampMs(undefined), null);
  assert.equal(extractEventTimestampMs(0), null);
  assert.equal(extractEventTimestampMs('not-a-timestamp'), null);
  assert.equal(formatIndonesianDateTime(null, { fallback: 'Waktu tidak tersedia' }), 'Waktu tidak tersedia');
  assert.equal(formatIndonesianDateTime(undefined, { fallback: 'Waktu tidak tersedia' }), 'Waktu tidak tersedia');
});
