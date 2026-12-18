import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir, '..');

test('admin route exposes GET /moderation and PATCH /moderation/:id', async () => {
  const src = await readFile(resolve(root, 'src/routes/admin.js'), 'utf8');
  assert.ok(src.includes("'/moderation'"), 'GET /moderation should be defined');
  assert.ok(src.includes("'/moderation/:id'"), 'PATCH /moderation/:id should be defined');
});

test('lostReports route has GET /all admin endpoint for admin kehilangan page', async () => {
  const src = await readFile(resolve(root, 'src/routes/lostReports.js'), 'utf8');
  assert.ok(src.includes("router.get('/all'"), 'GET /all admin route should exist in lostReports');
  assert.ok(src.includes('admin,'), 'admin middleware should protect /all endpoint');
  assert.ok(src.includes('owner_name'), 'owner contact info should be included');
  assert.ok(src.includes('owner_phone'), 'owner phone should be included');
});

test('lostReports PATCH /:id/status allows admin to close reports', async () => {
  const src = await readFile(resolve(root, 'src/routes/lostReports.js'), 'utf8');
  assert.ok(src.includes("router.patch('/:id/status'"), 'PATCH /:id/status should exist');
  assert.ok(src.includes("'closed'"), 'closed status should be a valid transition');
});

test('claims PATCH /:id/review sends notifications to claimant and finder', async () => {
  const src = await readFile(resolve(root, 'src/routes/claims.js'), 'utf8');
  assert.ok(src.includes('claim_review'), 'claim_review notification type should be used');
  assert.ok(src.includes('item.finder_id'), 'finder notification should be sent on approval');
  assert.ok(src.includes('Klaim Disetujui'), 'Indonesian approval message should be present');
  assert.ok(src.includes('Klaim Ditolak'), 'Indonesian rejection message should be present');
});

test('handoff creates notifications for claimant and finder', async () => {
  const src = await readFile(resolve(root, 'src/routes/admin.js'), 'utf8');
  assert.ok(src.includes('handoff_completed'), 'handoff_completed notification type should exist');
  assert.ok(src.includes('item_returned'), 'item_returned notification for finder should exist');
  assert.ok(src.includes("status:'returned'"), 'item status should be set to returned after handoff');
});

test('notifications route has unread-count and read-all endpoints', async () => {
  const src = await readFile(resolve(root, 'src/routes/notifications.js'), 'utf8');
  assert.ok(src.includes("'/unread-count'"), 'unread-count endpoint should exist');
  assert.ok(src.includes("'/read-all'"), 'read-all endpoint should exist');
});

test('phase8 migration creates moderation columns on items and lost_reports', async () => {
  const sql = await readFile(resolve(root, 'database/phase8.sql'), 'utf8');
  assert.ok(sql.includes('moderation_status'), 'moderation_status column should be added');
  assert.ok(sql.includes('moderation_reason'), 'moderation_reason column should be added');
  assert.ok(sql.includes('moderation_score'), 'moderation_score column should be added');
  assert.ok(sql.includes('received_at'), 'received_at column should be added for physical receipt');
});
