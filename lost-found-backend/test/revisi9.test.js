import test from 'node:test';
import assert from 'node:assert/strict';
import { searchItemsForChat } from '../src/services/chatSearch.js';

const rows = [
  { id: 1, name: 'Handphone', category: 'Elektronik', color: 'Biru', found_location: 'Gedung SFS L1', found_at: '2026-09-16', public_description: 'Handphone merk Samsung', status: 'found' },
  { id: 2, name: 'Handphone', category: 'Elektronik', color: 'Pink', found_location: 'GSG', found_at: '2026-09-04', public_description: 'Handphone layar retak', status: 'found' },
  { id: 3, name: 'Dompet', category: 'Aksesori', color: 'Hitam', found_location: 'Kantin', found_at: '2026-09-02', public_description: 'Dompet kulit', status: 'found' },
];
const fakeDb = { execute: async () => [rows] };

test('chat: warna dan lokasi yang disebut harus cocok, HP pink di GSG tidak ikut', async () => {
  const res = await searchItemsForChat(fakeDb, { item_name: 'handphone', category_name: 'Elektronik', color: 'biru', location: 'gedung SFS lantai 1' });
  assert.deepEqual(res.items.map((i) => i.id), [1]);
  assert.deepEqual(res.relaxedFilters, []);
});

test('chat: kata umum "gedung" tidak membuat lokasi berbeda dianggap cocok', async () => {
  const res = await searchItemsForChat(fakeDb, { item_name: 'handphone', color: 'pink', location: 'gedung SFS' });
  // pink ada di GSG, bukan SFS -> tahap ketat kosong, lokasi dilonggarkan, warna pink tetap wajib
  assert.deepEqual(res.items.map((i) => i.id), [2]);
  assert.deepEqual(res.relaxedFilters, ['lokasi']);
});

test('chat: warna tidak ada di database -> filter warna dilonggarkan dan diberi tahu', async () => {
  const res = await searchItemsForChat(fakeDb, { item_name: 'handphone', color: 'hijau' });
  assert.ok(res.items.length >= 1);
  assert.ok(res.relaxedFilters.includes('warna'));
});

test('chat: hasil tidak pernah memuat secret_features atau finder_id', async () => {
  const res = await searchItemsForChat(fakeDb, { item_name: 'handphone', color: 'biru' });
  for (const item of res.items) {
    assert.equal('secret_features' in item, false);
    assert.equal('finder_id' in item, false);
  }
});