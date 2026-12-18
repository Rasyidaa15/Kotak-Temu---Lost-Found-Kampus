import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../../database');

// Urutan wajib. schema.sql dasar, sisanya inkremental.
export const MIGRATION_FILES = [
  'schema.sql', 'phase2-3.sql', 'phase4.sql', 'phase5.sql', 'phase6.sql', 'phase7.sql', 'phase8.sql',
];

// Pecah isi SQL menjadi statement (tanpa komentar, tanpa USE/CREATE DATABASE).
export function splitStatements(sql) {
  const cleaned = sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return cleaned
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !/^USE\s+/i.test(s) && !/^CREATE DATABASE\s+/i.test(s));
}

const ADD_IF_NOT_EXISTS = /^ALTER TABLE\s+`?(\w+)`?\s+ADD COLUMN IF NOT EXISTS\s+`?(\w+)`?/i;

async function columnExists(conn, database, table, column) {
  const [rows] = await conn.query(
    'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=? LIMIT 1',
    [database, table, column]
  );
  return rows.length > 0;
}

async function tableExists(conn, database, table) {
  const [rows] = await conn.query(
    'SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=? LIMIT 1',
    [database, table]
  );
  return rows.length > 0;
}

// Jalankan satu statement secara idempotent. Mengembalikan 'ran' | 'skipped'.
export async function runStatement(conn, database, statement) {
  const match = statement.match(ADD_IF_NOT_EXISTS);
  if (match) {
    if (await columnExists(conn, database, match[1], match[2])) return 'skipped';
    // Hapus "IF NOT EXISTS" supaya jalan juga di MySQL 8 (yang tidak mendukungnya).
    await conn.query(statement.replace(/ADD COLUMN IF NOT EXISTS/i, 'ADD COLUMN'));
    return 'ran';
  }
  await conn.query(statement);
  return 'ran';
}

/**
 * Jalankan semua migrasi yang belum tercatat di tabel schema_migrations.
 * Aman dijalankan berulang kali dan tidak menghapus data.
 * @param {{host,port,user,password,database}} dbConfig
 * @param {{log?: Function}} options
 */
export async function runMigrations(dbConfig, { log = console.log } = {}) {
  const { database, ...connection } = dbConfig;
  const conn = await mysql.createConnection({ ...connection, multipleStatements: false, charset: 'utf8mb4' });
  const summary = [];
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(100) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);

    const [appliedRows] = await conn.query('SELECT filename FROM schema_migrations');
    const applied = new Set(appliedRows.map((r) => r.filename));

    for (const file of MIGRATION_FILES) {
      if (applied.has(file)) { summary.push({ file, result: 'sudah dijalankan' }); continue; }

      // Database lama yang dibuat manual dari schema.sql: tandai sebagai sudah jalan.
      if (file === 'schema.sql' && (await tableExists(conn, database, 'users'))) {
        await conn.query('INSERT IGNORE INTO schema_migrations(filename) VALUES (?)', [file]);
        summary.push({ file, result: 'dilewati (tabel users sudah ada)' });
        continue;
      }

      const sql = await fs.readFile(path.join(dbDir, file), 'utf8');
      let ran = 0; let skipped = 0;
      for (const statement of splitStatements(sql)) {
        try {
          const result = await runStatement(conn, database, statement);
          if (result === 'ran') ran += 1; else skipped += 1;
        } catch (error) {
          throw new Error(`${file}: ${error.message}\n  Statement: ${statement.slice(0, 160)}`);
        }
      }
      await conn.query('INSERT IGNORE INTO schema_migrations(filename) VALUES (?)', [file]);
      summary.push({ file, result: `selesai (${ran} dijalankan, ${skipped} sudah ada)` });
    }
    for (const row of summary) log(`[migrate] ${row.file}: ${row.result}`);
    return summary;
  } finally {
    await conn.end();
  }
}
