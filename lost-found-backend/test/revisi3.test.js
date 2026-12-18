import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizePhone, validatePhone, formatPhoneDisplay } from '../src/utils/phone.js';

const root = path.resolve(import.meta.dirname, '..');

test('phase7 migration adds phone column and makes email optional', async () => {
  const source = await fs.readFile(path.join(root, 'database/phase7.sql'), 'utf8');
  assert.match(source, /ALTER TABLE users ADD COLUMN.*phone VARCHAR\(20\) NULL UNIQUE/i);
  assert.match(source, /ALTER TABLE users MODIFY COLUMN email VARCHAR\(190\) NULL;/i);
});

test('phone normalizer standardizes different Indonesian phone formats into single standard format', () => {
  const expected = '6281234567890';
  assert.equal(normalizePhone('081234567890'), expected);
  assert.equal(normalizePhone('0812-3456-7890'), expected);
  assert.equal(normalizePhone('+62 812-3456-7890'), expected);
  assert.equal(normalizePhone('+6281234567890'), expected);
  assert.equal(normalizePhone('6281234567890'), expected);
  assert.equal(normalizePhone('81234567890'), expected);
});

test('phone normalizer and validator reject invalid phone numbers', () => {
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone('0211234567'), null); // landline
  assert.equal(normalizePhone('not-a-number'), null);
  assert.equal(normalizePhone(''), null);

  const invalidVal = validatePhone('0812');
  assert.equal(invalidVal.valid, false);
  assert.match(invalidVal.error, /Nomor HP tidak valid/);
});

test('formatPhoneDisplay formats standardized phone into readable local format', () => {
  assert.equal(formatPhoneDisplay('6281234567890'), '0812-3456-7890');
  assert.equal(formatPhoneDisplay(''), '-');
});

test('auth route supports phone authentication and password change', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/auth.js'), 'utf8');
  assert.ok(source.includes('validatePhone'));
  assert.ok(source.includes('normalizePhone'));
  assert.ok(source.includes("router.post('/register', authLimit"));
  assert.ok(source.includes("router.post('/login', authLimit"));
  assert.ok(source.includes('Nomor HP sudah terdaftar'));
  assert.ok(source.includes('kata sandi salah'));
});
