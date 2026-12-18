import { pool } from '../config/db.js';

// Kolom yang WAJIB ada supaya semua route berjalan. Kalau ada yang hilang,
// server tetap jalan tapi mencetak peringatan jelas + file SQL yang harus dijalankan.
const REQUIRED = {
  users: ['phone', 'email', 'is_active'],
  items: ['ai_data', 'moderation_status', 'moderation_reason', 'moderation_score', 'moderated_by', 'moderated_at', 'received_at'],
  lost_reports: ['moderation_status', 'moderation_reason', 'moderation_score', 'moderated_by', 'moderated_at'],
  claims: ['moderation_status', 'moderation_reason', 'moderation_score', 'moderated_by', 'moderated_at'],
};

export async function checkSchema() {
  try {
    const [rows] = await pool.query(
      'SELECT TABLE_NAME t, COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()'
    );
    const have = new Set(rows.map((r) => `${r.t}.${r.c}`));
    const missing = [];
    for (const [table, cols] of Object.entries(REQUIRED)) {
      for (const col of cols) if (!have.has(`${table}.${col}`)) missing.push(`${table}.${col}`);
    }
    if (missing.length) {
      console.warn('\n[SCHEMA] Database belum lengkap, kolom hilang: ' + missing.join(', '));
      console.warn('[SCHEMA] Jalankan database/phase6.sql, phase7.sql, lalu phase8.sql (urut) di database lost_found.\n');
    } else {
      console.log('[SCHEMA] Skema database sesuai.');
    }
  } catch (error) {
    console.warn('[SCHEMA] Tidak bisa memeriksa skema:', error.message);
  }
}
