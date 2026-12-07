import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTargetDimensions,
  estimateDataUrlBytes,
  formatBytesFr,
  isImportedDataImage,
  MAX_IMPORT_RAW_BYTES,
  validateImageFile,
} from './imageImport';

test('validateImageFile accepts valid images and rejects non-images, empty, or oversized files', () => {
  assert.deepEqual(validateImageFile({ type: 'image/png', size: 1024, name: 'photo.png' }), { ok: true });
  assert.deepEqual(validateImageFile({ type: '', size: 2048, name: 'logo.webp' }), { ok: true });

  const notImage = validateImageFile({ type: 'application/pdf', size: 1024, name: 'doc.pdf' });
  assert.equal(notImage.ok, false);

  const empty = validateImageFile({ type: 'image/jpeg', size: 0, name: 'empty.jpg' });
  assert.equal(empty.ok, false);

  const huge = validateImageFile({ type: 'image/jpeg', size: MAX_IMPORT_RAW_BYTES + 1, name: 'huge.jpg' });
  assert.equal(huge.ok, false);
});

test('computeTargetDimensions scales down proportionally without upscaling', () => {
  assert.deepEqual(computeTargetDimensions(1920, 1080, 960, 640), { width: 960, height: 540 });
  assert.deepEqual(computeTargetDimensions(800, 1600, 960, 640), { width: 320, height: 640 });
  assert.deepEqual(computeTargetDimensions(400, 300, 960, 640), { width: 400, height: 300 });
});

test('estimateDataUrlBytes and formatBytesFr compute readable byte sizes', () => {
  // "SGVsbG8=" is base64 for "Hello" (5 bytes)
  assert.equal(estimateDataUrlBytes('data:image/png;base64,SGVsbG8='), 5);
  assert.equal(formatBytesFr(512), '512 o');
  assert.equal(formatBytesFr(45 * 1024), '45 Ko');
  assert.equal(formatBytesFr(1.5 * 1024 * 1024), '1,5 Mo');
  assert.equal(isImportedDataImage('data:image/webp;base64,AAAA'), true);
  assert.equal(isImportedDataImage('/src/assets/images/test.jpg'), false);
});
