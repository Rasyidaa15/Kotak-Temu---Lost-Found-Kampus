// Tes integrasi alur lengkap. HANYA berjalan bila TEST_DB_NAME diisi, supaya `npm test` biasa
// tidak butuh MySQL. Gunakan database KHUSUS TEST (jangan database utama), contoh:
//   set TEST_DB_NAME=lost_found_test && npm test
// Database test dibuat/dimigrasi otomatis. Server dijalankan di port 4999 dengan moderasi "off".
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { runMigrations } from '../src/utils/migrate.js';

const TEST_DB = process.env.TEST_DB_NAME;
const skip = !TEST_DB && 'TEST_DB_NAME belum diisi (tes integrasi dilewati)';
const PORT = 4999;
const BASE = `http://127.0.0.1:${PORT}/api`;

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: TEST_DB,
};

async function api(path, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

function formOf(fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

test('alur lengkap: lapor -> klaim -> admin setujui -> serah terima -> returned', { skip }, async (t) => {
  await runMigrations(dbConfig, { log: () => {} });
  const conn = await mysql.createConnection(dbConfig);
  const stamp = Date.now().toString().slice(-8);
  const adminPhone = `6281${stamp}1`;
  const finderPhone = `6282${stamp}2`;
  const claimantPhone = `6283${stamp}3`;
  await conn.query(
    "INSERT INTO users(name,email,phone,password_hash,role) VALUES('Admin Tes',NULL,?,?,'admin')",
    [adminPhone, await bcrypt.hash('rahasia123', 10)]
  );

  const server = spawn(process.execPath, ['src/server.js'], {
    cwd: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    env: {
      ...process.env, PORT: String(PORT), DB_NAME: TEST_DB, JWT_SECRET: 'e2e-secret-not-for-production',
      MODERATION_MODE: 'off', CHAT_ENABLED: 'false', AUTO_MIGRATE: 'false', NODE_ENV: 'test',
    },
    stdio: 'ignore',
  });
  t.after(async () => { server.kill(); await conn.end(); });

  for (let i = 0; i < 50; i += 1) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/health`); if (r.ok) break; } catch { /* belum siap */ }
    await new Promise((r) => setTimeout(r, 200));
  }

  const adminLogin = await api('/auth/login', { method: 'POST', json: { identifier: adminPhone, password: 'rahasia123' } });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const finder = await api('/auth/register', { method: 'POST', json: { name: 'Penemu', phone: finderPhone, password: 'sandi123' } });
  const claimant = await api('/auth/register', { method: 'POST', json: { name: 'Pemilik', phone: claimantPhone, password: 'sandi123' } });
  assert.equal(finder.status, 201); assert.equal(claimant.status, 201);

  // akun biasa tidak boleh masuk area admin
  assert.equal((await api('/admin/items', { token: finder.data.token })).status, 403);
  assert.equal((await api('/admin/moderation?limit=1', { token: finder.data.token })).status, 403);
  // endpoint admin tanpa error SQL
  assert.equal((await api('/admin/items', { token: adminToken })).status, 200);
  assert.equal((await api('/admin/moderation?limit=1', { token: adminToken })).status, 200);

  const categories = await api('/categories');
  const categoryId = categories.data[0].id;

  const created = await api('/items', {
    method: 'POST', token: finder.data.token,
    form: formOf({
      name: 'Dompet Kulit', category_id: categoryId, color: 'Hitam', found_location: 'Kantin',
      found_at: '2026-10-01T10:00', public_description: 'Dompet kulit hitam', secret_features: 'Ada stiker bunga di dalam',
    }),
  });
  assert.equal(created.status, 201);
  const itemId = created.data.id;

  // klaim sebelum barang diterima admin: boleh diajukan, tapi tidak boleh disetujui
  const claim = await api('/claims', { method: 'POST', token: claimant.data.token, form: formOf({ item_id: itemId, secret_description: 'Ada stiker bunga' }) });
  assert.equal(claim.status, 201);

  const adminNotifs = await api('/notifications', { token: adminToken });
  const adminList = Array.isArray(adminNotifs.data) ? adminNotifs.data : adminNotifs.data.data;
  assert.ok(adminList.some((n) => /klaim/i.test(`${n.title} ${n.message}`)), 'admin harus dapat notifikasi klaim baru');

  const pending = await api('/claims/pending', { token: adminToken });
  const pendingList = Array.isArray(pending.data) ? pending.data : pending.data.data;
  const claimId = pendingList.find((c) => Number(c.item_id) === Number(itemId)).id;

  const early = await api(`/claims/${claimId}/review`, { method: 'PATCH', token: adminToken, json: { status: 'approved', admin_note: 'tes' } });
  assert.notEqual(early.status, 204, 'klaim tidak boleh disetujui sebelum barang dikonfirmasi diterima');

  assert.equal((await api(`/admin/items/${itemId}/received`, { method: 'PATCH', token: adminToken })).status < 300, true);
  const approved = await api(`/claims/${claimId}/review`, { method: 'PATCH', token: adminToken, json: { status: 'approved', admin_note: 'Ambil di pos' } });
  assert.equal(approved.status, 204);

  const handoff = await api('/admin/handoffs', {
    method: 'POST', token: adminToken,
    form: formOf({ claim_id: claimId, receiver_name: 'Pemilik', receiver_contact: claimantPhone, handed_at: '2026-10-02T09:00' }),
  });
  assert.equal(handoff.status, 201);
  assert.equal(handoff.data.status, 'returned');

  for (const [who, token] of [['pemilik', claimant.data.token], ['penemu', finder.data.token]]) {
    const n = await api('/notifications', { token });
    const list = Array.isArray(n.data) ? n.data : n.data.data;
    assert.ok(list.length > 0, `${who} harus punya notifikasi`);
  }

  // laporan kehilangan bersifat pribadi
  const lost = await api('/lost-reports', {
    method: 'POST', token: claimant.data.token,
    form: formOf({ name: 'Kunci', category_id: categoryId, color: 'Perak', lost_location: 'Perpustakaan', lost_at: '2026-10-03T08:00', description: 'Kunci motor' }),
  });
  assert.equal(lost.status, 201);
  assert.equal((await api(`/lost-reports/${lost.data.id}`)).status, 401);
  assert.equal((await api(`/lost-reports/${lost.data.id}`, { token: finder.data.token })).status, 404);
  assert.equal((await api(`/lost-reports/${lost.data.id}`, { token: claimant.data.token })).status, 200);
});
