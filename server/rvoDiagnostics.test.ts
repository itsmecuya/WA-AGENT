import assert from 'node:assert/strict';
import test from 'node:test';
import { hashRvoIdentifier } from './rvoDiagnostics.ts';
import { sanitizeLogText, StructuredBotLogger } from './logger.ts';

test('RVO correlation hashes are stable in-process and do not expose identifiers', () => {
  const identifier = '12025550123@s.whatsapp.net';
  const first = hashRvoIdentifier(identifier);
  assert.equal(first, hashRvoIdentifier(identifier));
  assert.match(first, /^[a-f0-9]{16}$/);
  assert.notEqual(first, hashRvoIdentifier('12025550124@s.whatsapp.net'));
  assert.equal(first.includes('12025550123'), false);
  assert.equal(hashRvoIdentifier(undefined), 'none');
});

test('sensitive credential fields and URL query secrets are redacted in log text', () => {
  const safe = sanitizeLogText(
    'token=private123 url=https://cdn.example/media?token=secret123&view=1'
  );
  assert.doesNotMatch(safe, /private123|secret123/);
  assert.match(safe, /token=\[REDACTED\]/);
});

test('logger retains only the caption availability diagnostic and no caption value', () => {
  const logger = new StructuredBotLogger(3);
  const incomingCaption = 'private caption with token=secret123 and phone +62 812-3456-7890';
  const diagnostic = `mediaType=IMAGE captionPresent=${String(Boolean(incomingCaption))}`;
  logger.push('INFO', 'VIEW_ONCE', diagnostic);
  assert.equal(logger.getAll()[0].message, 'mediaType=IMAGE captionPresent=true');
  assert.doesNotMatch(logger.getAll()[0].message, /private caption|secret123|812-3456-7890/);
});
