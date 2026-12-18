import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { splitStatements, runStatement } from '../src/utils/migrate.js';
import { moderateImage } from '../src/services/moderation.js';

// ---------- migrasi ----------
test('splitStatements membuang komentar, USE, dan CREATE DATABASE', () => {
  const sql = `-- komentar\nCREATE DATABASE IF NOT EXISTS x;\nUSE x;\nALTER TABLE a ADD COLUMN b INT;\n-- lagi\nINSERT INTO t VALUES (1);\n`;
  assert.deepEqual(splitStatements(sql), ['ALTER TABLE a ADD COLUMN b INT', 'INSERT INTO t VALUES (1)']);
});

function fakeConn(existingColumns) {
  const executed = [];
  return {
    executed,
    async query(sql, params) {
      if (/information_schema\.COLUMNS/i.test(sql)) {
        const [, table, column] = params;
        return [existingColumns.includes(`${table}.${column}`) ? [{ 1: 1 }] : []];
      }
      executed.push(sql);
      return [[]];
    },
  };
}

test('ADD COLUMN IF NOT EXISTS dilewati bila kolom sudah ada', async () => {
  const conn = fakeConn(['items.received_at']);
  const result = await runStatement(conn, 'lost_found', 'ALTER TABLE items ADD COLUMN IF NOT EXISTS received_at DATETIME NULL');
  assert.equal(result, 'skipped');
  assert.equal(conn.executed.length, 0);
});

test('ADD COLUMN IF NOT EXISTS dijalankan tanpa klausa IF NOT EXISTS (kompatibel MySQL 8)', async () => {
  const conn = fakeConn([]);
  const result = await runStatement(conn, 'lost_found', 'ALTER TABLE items ADD COLUMN IF NOT EXISTS received_at DATETIME NULL');
  assert.equal(result, 'ran');
  assert.equal(conn.executed[0], 'ALTER TABLE items ADD COLUMN received_at DATETIME NULL');
});

// ---------- env ----------
function loadEnvInChild(vars) {
  const code = "import('./src/config/env.js').then(m=>{console.log(JSON.stringify({tokens:m.env.chatMaxOutputTokens,timeout:m.env.chatTimeoutMs,mode:m.env.moderationMode,model:m.env.aiModuleModel}))})";
  const result = spawnSync(process.execPath, ['-e', code], {
    cwd: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    env: { PATH: process.env.PATH, JWT_SECRET: 'test-secret-for-tests-1234', ...vars },
    encoding: 'utf8',
  });
  return { out: result.stdout.trim(), err: result.stderr };
}

test('env: angka rusak (path Windows menempel) memakai default, bukan NaN', () => {
  const { out, err } = loadEnvInChild({ CHAT_MAX_OUTPUT_TOKENS: '500C:\\Users\\Contoh', CHAT_TIMEOUT_MS: 'abc' });
  const parsed = JSON.parse(out.split('\n').pop());
  assert.equal(parsed.tokens, 500);
  assert.equal(parsed.timeout, 20000);
  assert.match(err, /CHAT_MAX_OUTPUT_TOKENS tidak valid/);
});

test('env: MODERATION_MODE tidak dikenal kembali ke "ai"', () => {
  const { out } = loadEnvInChild({ MODERATION_MODE: 'sembarang' });
  assert.equal(JSON.parse(out.split('\n').pop()).mode, 'ai');
});

// ---------- moderasi ----------
test('moderasi mode manual menahan semua foto untuk admin', async () => {
  const result = await moderateImage({}, { moderationMode: 'manual', aiModuleApiKey: 'k', aiModuleUrl: 'http://x' });
  assert.equal(result.status, 'flagged');
  assert.equal(result.reason, 'Menunggu tinjauan admin');
});

test('moderasi mode off menyetujui (development saja)', async () => {
  const result = await moderateImage({}, { moderationMode: 'off' });
  assert.equal(result.status, 'approved');
});

test('moderasi fail-closed bila provider belum dikonfigurasi atau URL "mock"', async () => {
  const noKey = await moderateImage({}, { moderationMode: 'ai', aiModuleApiKey: '', aiModuleUrl: '' });
  const mock = await moderateImage({}, { moderationMode: 'ai', aiModuleApiKey: 'k', aiModuleUrl: 'mock' });
  assert.equal(noKey.status, 'flagged');
  assert.equal(mock.status, 'flagged');
});
