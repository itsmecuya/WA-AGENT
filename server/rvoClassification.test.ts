import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldEmitRvoIngressDiagnostic, unwrapViewOnceMessage } from './rvoClassification.ts';

test('production classifier distinguishes supported View Once and ordinary media', () => {
  const detected = unwrapViewOnceMessage({ viewOnceMessageV2: { message: { imageMessage: {} } } });
  assert.equal(detected.viewOnceClassification, 'VIEW_ONCE_DETECTED');
  for (const key of ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension']) {
    assert.equal(unwrapViewOnceMessage({ [key]: { message: { videoMessage: {} } } }).viewOnceClassification, 'VIEW_ONCE_DETECTED');
  }
  assert.equal(unwrapViewOnceMessage({ audioMessage: { viewOnce: true } }).viewOnceClassification, 'VIEW_ONCE_DETECTED');
  assert.equal(unwrapViewOnceMessage({ audioMessage: { viewOnce: 'true' } }).viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  assert.equal(unwrapViewOnceMessage({ imageMessage: { mimetype: 'image/jpeg' } }).viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  assert.equal(unwrapViewOnceMessage({ videoMessage: { mimetype: 'video/mp4' } }).viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  assert.equal(unwrapViewOnceMessage({ audioMessage: { mimetype: 'audio/ogg' } }).viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  assert.equal(unwrapViewOnceMessage(null).viewOnceClassification, 'VIEW_ONCE_CLASSIFICATION_UNKNOWN');
  assert.equal(unwrapViewOnceMessage({ unrecognizedWrapper: { message: {} } }).viewOnceClassification, 'VIEW_ONCE_CLASSIFICATION_UNKNOWN');
  assert.equal(unwrapViewOnceMessage({ viewOnceMessageV2: { malformed: true } }).viewOnceClassification, 'VIEW_ONCE_CLASSIFICATION_UNKNOWN');
});

test('production classifier traverses nested wrappers and leaves media availability independent', () => {
  const nested = unwrapViewOnceMessage({ ephemeralMessage: { message: { viewOnceMessageV2: { message: { imageMessage: { mediaKey: new Uint8Array([1]) } } } } } });
  assert.equal(nested.viewOnceClassification, 'VIEW_ONCE_DETECTED');
  assert.equal(nested.mediaPayloadAvailability, 'MEDIA_PAYLOAD_AVAILABLE');
  const ordinary = unwrapViewOnceMessage({ imageMessage: { mimetype: 'image/jpeg' } });
  assert.equal(ordinary.viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  assert.equal(ordinary.mediaPayloadAvailability, 'MEDIA_PAYLOAD_UNAVAILABLE');
});

test('ingress diagnostics emit applicable media states and unknown classifications', () => {
  assert.equal(shouldEmitRvoIngressDiagnostic(unwrapViewOnceMessage({ imageMessage: {} })), true);
  assert.equal(shouldEmitRvoIngressDiagnostic(unwrapViewOnceMessage({ videoMessage: {} })), true);
  assert.equal(shouldEmitRvoIngressDiagnostic(unwrapViewOnceMessage({ audioMessage: {} })), true);
  assert.equal(shouldEmitRvoIngressDiagnostic(unwrapViewOnceMessage({ viewOnceMessageV2: {} })), true);
  assert.equal(shouldEmitRvoIngressDiagnostic(unwrapViewOnceMessage({ conversation: 'private text' })), false);
});
