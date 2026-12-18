import test from 'node:test';
import assert from 'node:assert/strict';
import { searchItemsForChat, extractSearchTokens, calculateItemChatScore } from '../src/services/chatSearch.js';
import { callChatProvider } from '../src/services/chat.js';

const mockDbItems = [
  {
    id: 1,
    name: 'Dompet Kulit Hitam',
    category_id: 3,
    category: 'Aksesori',
    color: 'Hitam',
    found_location: 'Kantin Pusat',
    found_at: '2026-10-10',
    public_description: 'Dompet kartu kulit warna hitam ada stiker',
    image_path: '/uploads/sample.jpg',
    status: 'found',
    created_at: '2026-10-10',
  },
  {
    id: 2,
    name: 'Kunci Motor Beat',
    category_id: 5,
    category: 'Kunci',
    color: 'Hitam',
    found_location: 'Parkiran Barat',
    found_at: '2026-10-09',
    public_description: 'Gantungan kunci merah tali hitam',
    image_path: null,
    status: 'found',
    created_at: '2026-10-09',
  },
];

const mockDb = {
  async execute(sql, params) {
    if (sql.includes('FROM categories')) {
      return [[{ name: 'Elektronik' }, { name: 'Dokumen' }, { name: 'Aksesori' }, { name: 'Kunci' }]];
    }
    return [mockDbItems];
  },
};

test('token extraction and categorization from Indonesian query', () => {
  const extracted = extractSearchTokens('aku kehilangan dompet hitam di kantin');
  assert.equal(extracted.item_name, 'dompet');
  assert.equal(extracted.category, 'Aksesori');
  assert.equal(extracted.color, 'hitam');
});

test('pesan "dompet hitam hilang di kantin" menghasilkan query DB dan items terisi', async () => {
  const result = await searchItemsForChat(mockDb, {
    item_name: 'dompet',
    color: 'hitam',
    location: 'kantin',
    raw_text: 'dompet hitam hilang di kantin',
  });

  assert.ok(result.items.length > 0);
  assert.equal(result.items[0].id, 1);
  assert.equal(result.items[0].name, 'Dompet Kulit Hitam');
});

test('secret_features dan finder_id tidak pernah muncul di hasil pencarian chat', async () => {
  const result = await searchItemsForChat(mockDb, { item_name: 'dompet' });
  for (const item of result.items) {
    assert.equal('secret_features' in item, false, 'secret_features must not be present in chat items');
    assert.equal('finder_id' in item, false, 'finder_id must not be present in chat items');
  }
});

test('provider error menghasilkan mode fallback dan tetap membawa hasil DB', async () => {
  const mockEnv = {
    chatEnabled: true,
    chatProviderUrl: 'http://127.0.0.1:54321/non-existent-ai-provider',
    chatApiKey: 'invalid-key-for-test',
    chatModel: 'gemini-2.5-flash',
    chatTimeoutMs: 500,
  };

  const response = await callChatProvider('dompet hitam hilang di kantin', mockEnv, [], mockDb);

  assert.equal(response.mode, 'fallback');
  assert.ok(response.items.length > 0, 'Fallback mode must still return matching DB items');
  assert.equal(response.items[0].id, 1);
  assert.ok(response.reply.includes('Asisten AI sedang tidak tersedia'));
  assert.ok(response.reply.includes('database'));
});
