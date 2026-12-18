import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parsePagination, isValidDateTime } from '../src/utils/validation.js';

const root = path.resolve(import.meta.dirname, '..');

test('pagination clamps page and limit', () => {
  assert.deepEqual(parsePagination({ page: '-2', limit: '999' }), { page: 1, limit: 100, offset: 0 });
});

test('date-time validation rejects invalid values', () => {
  assert.equal(isValidDateTime('not-a-date'), false);
  assert.equal(isValidDateTime('2026-09-10 12:30:00'), true);
});

test('auth exposes current user endpoint', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/auth.js'), 'utf8');
  assert.match(source, /router\.get\('\/me',\s*auth/);
});

test('admin exposes all item statuses endpoint', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/admin.js'), 'utf8');
  assert.ok(source.includes("router.get('/items',auth,admin"));
});

test('admin exposes audit and AI log endpoints', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/admin.js'), 'utf8');
  assert.ok(source.includes("router.get('/audit-logs',auth,admin"));
  assert.ok(source.includes("router.get('/ai-logs',auth,admin"));
});

test('database migration creates admin audit logs', async () => {
  const source = await fs.readFile(path.join(root, 'database/phase4.sql'), 'utf8');
  assert.match(source, /CREATE TABLE IF NOT EXISTS admin_audit_logs/);
});

test('claim route blocks finder self-claim and closes competing pending claims', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/claims.js'), 'utf8');
  assert.match(source, /finder_id === req\.user\.id/);
  assert.match(source, /UPDATE claims SET status='rejected'/);
});
