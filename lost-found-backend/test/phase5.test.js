import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { validateMagicBytes } from '../src/middleware/upload.js';

const root = path.resolve(import.meta.dirname, '..');

test('phase5 migration creates handoff feedback and password reset tables', async () => {
  const source = await fs.readFile(path.join(root, 'database/phase5.sql'), 'utf8');
  assert.match(source, /CREATE TABLE IF NOT EXISTS item_handoffs/);
  assert.match(source, /CREATE TABLE IF NOT EXISTS feedback/);
  assert.match(source, /CREATE TABLE IF NOT EXISTS password_reset_tokens/);
});

test('magic bytes reject fake jpeg content', async () => {
  const file = path.join(os.tmpdir(), `fake-${Date.now()}.jpg`);
  await fs.writeFile(file, 'not image');
  try {
    assert.equal(await validateMagicBytes(file, 'image/jpeg'), false);
  } finally {
    await fs.rm(file, { force: true });
  }
});

test('magic bytes accept png signature', async () => {
  const file = path.join(os.tmpdir(), `ok-${Date.now()}.png`);
  await fs.writeFile(file, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]));
  try {
    assert.equal(await validateMagicBytes(file, 'image/png'), true);
  } finally {
    await fs.rm(file, { force: true });
  }
});

test('auth has strict login/register limiter and change password endpoint', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/auth.js'), 'utf8');
  assert.ok(source.includes('const authLimit = rateLimit'));
  assert.ok(source.includes("router.post('/login', authLimit"));
  assert.ok(source.includes("router.post('/register', authLimit"));
  assert.ok(source.includes("router.patch('/password', auth"));
});

test('claims notifications and lost reports keep pagination compatibility', async () => {
  const claims = await fs.readFile(path.join(root, 'src/routes/claims.js'), 'utf8');
  const notifications = await fs.readFile(path.join(root, 'src/routes/notifications.js'), 'utf8');
  const lostReports = await fs.readFile(path.join(root, 'src/routes/lostReports.js'), 'utf8');
  for (const source of [claims, notifications, lostReports]) {
    assert.ok(source.includes('parsePagination'));
    assert.ok(source.includes('hasPagination?{data:rows,page,limit,total:count.total}:rows'));
  }
});

test('audit logs cover item status, claim review, and handoff', async () => {
  const items = await fs.readFile(path.join(root, 'src/routes/items.js'), 'utf8');
  const claims = await fs.readFile(path.join(root, 'src/routes/claims.js'), 'utf8');
  const admin = await fs.readFile(path.join(root, 'src/routes/admin.js'), 'utf8');
  assert.ok(items.includes("action:'update_item_status'"));
  assert.ok(claims.includes("action:'review_claim'"));
  assert.ok(admin.includes("action:'create_handoff'"));
});

test('admin exposes item handoff endpoint and feedback route is mounted', async () => {
  const admin = await fs.readFile(path.join(root, 'src/routes/admin.js'), 'utf8');
  const server = await fs.readFile(path.join(root, 'src/server.js'), 'utf8');
  assert.ok(admin.includes("router.post('/handoffs',auth,admin"));
  assert.ok(admin.includes('await transaction(async(db)'));
  assert.ok(admin.includes("SELECT COUNT(*) total FROM users"));
  assert.ok(server.includes("app.use('/api/feedback',feedbackRoutes)"));
  assert.ok(server.includes('process.on(\'SIGTERM\',shutdown)'));
});
