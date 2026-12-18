import test from 'node:test';
import assert from 'node:assert/strict';
import { moderateText, moderateImage, saveModerationResult } from '../src/services/moderation.js';

test('moderateText flags offensive words', () => {
  const result = moderateText('Ini dompet bajingan ketemu di kantin');
  assert.equal(result.flagged, true);
  assert.ok(result.reason);
});

test('moderateText flags spam patterns', () => {
  const result = moderateText('Jual dompet murah WA 081234567890');
  assert.equal(result.flagged, true);
});

test('moderateText passes clean text', () => {
  const clean = moderateText('Dompet warna hitam merek Fossil ditemukan di perpustakaan');
  assert.equal(clean.flagged, false);
  assert.equal(clean.reason, null);
});

test('moderateText handles null/empty gracefully', () => {
  assert.equal(moderateText(null).flagged, false);
  assert.equal(moderateText('').flagged, false);
  assert.equal(moderateText(undefined).flagged, false);
});

test('moderateImage fails closed when API key is not configured', async () => {
  const result = await moderateImage({ localFile: { path: 'dummy.jpg', mimetype: 'image/jpeg' } }, {});
  assert.equal(result.status, 'flagged');
  assert.equal(result.score, 0);
});

test('moderateImage returns approved for no image param', async () => {
  const result = await moderateImage({}, { aiModuleApiKey: 'key', aiModuleUrl: 'http://localhost' });
  assert.equal(result.status, 'approved');
});

test('moderateImage fails closed (flagged) on network error', async () => {
  const result = await moderateImage(
    { localFile: { path: '/nonexistent/path/image.jpg', mimetype: 'image/jpeg' } },
    { aiModuleApiKey: 'test-key', aiModuleUrl: 'http://localhost:1' }
  );
  // File read fail -> flagged
  assert.equal(result.status, 'flagged');
  assert.ok(typeof result.reason === 'string');
});

test('saveModerationResult rejects invalid table names', async () => {
  const mockDb = { execute: async () => {} };
  await assert.rejects(
    () => saveModerationResult(mockDb, 'evil_table; DROP TABLE users--', 1, { status: 'approved', score: 1, reason: null }),
    { message: 'Invalid moderation table' }
  );
});

test('admin.js exposes GET /moderation and PATCH /moderation/:id routes', async () => {
  const { readFile } = await import('node:fs/promises');
  const { resolve, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = await readFile(resolve(dir, '../src/routes/admin.js'), 'utf8');
  assert.ok(src.includes("'/moderation'"), 'GET /moderation route should exist');
  assert.ok(src.includes("'/moderation/:id'"), 'PATCH /moderation/:id route should exist');
  assert.ok(src.includes("approve_moderation"), 'audit action approve_moderation should exist');
  assert.ok(src.includes("reject_moderation"), 'audit action reject_moderation should exist');
});

test('moderation.js service exports all required functions', async () => {
  const { moderateText, moderateImage, saveModerationResult } = await import('../src/services/moderation.js');
  assert.equal(typeof moderateText, 'function');
  assert.equal(typeof moderateImage, 'function');
  assert.equal(typeof saveModerationResult, 'function');
});
