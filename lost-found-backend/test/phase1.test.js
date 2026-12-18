import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

test('public item fields exclude secret_features', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/items.js'), 'utf8');
  const fields = source.match(/const publicFields=(?:'([^']+)'|"([^"]+)")/).slice(1).find(Boolean);
  assert.equal(fields.includes('secret_features'), false);
});

test('static mine reports route precedes dynamic item route', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/items.js'), 'utf8');
  assert.ok(source.indexOf("router.get('/mine/reports'") < source.indexOf("router.get('/:id'"));
});

test('notification insert uses four placeholders', async () => {
  const source = await fs.readFile(path.join(root, 'src/routes/claims.js'), 'utf8');
  assert.ok(source.includes("INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)"));
  assert.equal(source.includes(".replace('?,?,?,?,?'") , false);
});

test('upload destination is project absolute path', async () => {
  const source = await fs.readFile(path.join(root, 'src/middleware/upload.js'), 'utf8');
  assert.ok(source.includes('path.resolve(path.dirname(fileURLToPath(import.meta.url)), \'../../uploads\')'));
  assert.equal(source.includes("destination: 'uploads/'"), false);
});
