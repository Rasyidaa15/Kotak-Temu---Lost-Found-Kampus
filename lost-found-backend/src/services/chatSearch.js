// Helper pencarian barang cerdas untuk chatbot & pencarian berbasis aturan

export const SYNONYMS = {
  hp: ['handphone', 'ponsel', 'smartphone', 'telepon', 'hp'],
  handphone: ['hp', 'ponsel', 'smartphone', 'telepon'],
  ponsel: ['hp', 'handphone', 'smartphone', 'telepon'],
  smartphone: ['hp', 'handphone', 'ponsel', 'telepon'],
  laptop: ['notebook', 'macbook', 'komputer jinjing', 'laptop'],
  notebook: ['laptop', 'macbook', 'komputer'],
  macbook: ['laptop', 'notebook', 'apple'],
  dompet: ['wallet', 'dompet'],
  wallet: ['dompet'],
  kunci: ['kunci', 'key', 'kunci motor', 'kunci mobil', 'kunci kos'],
  charger: ['casan', 'charger', 'pengisi daya', 'adaptor', 'kabel data'],
  casan: ['charger', 'pengisi daya', 'adaptor', 'kabel data'],
  earphone: ['headset', 'headphone', 'tws', 'airpods', 'earphone'],
  headset: ['earphone', 'headphone', 'tws', 'airpods'],
  tws: ['earphone', 'headset', 'airpods'],
  flashdisk: ['usb', 'flash drive', 'thumbdrive', 'flashdisk'],
  tas: ['ransel', 'backpack', 'totebag', 'slingbag', 'tas punggung', 'tas'],
  ransel: ['tas', 'backpack', 'tas punggung'],
  jaket: ['hoodie', 'sweater', 'kardigan', 'jaket'],
  hoodie: ['jaket', 'sweater', 'jaket'],
  botol: ['tumbler', 'tempat minum', 'termos', 'botol minum', 'botol'],
  tumbler: ['botol', 'tempat minum', 'termos'],
  sepatu: ['sneakers', 'sandal', 'sepatu'],
  jam: ['arloji', 'smartwatch', 'jam tangan'],
  arloji: ['jam', 'jam tangan', 'smartwatch'],
  smartwatch: ['jam', 'jam tangan', 'arloji'],
  payung: ['payung'],
  helm: ['helm', 'helmet'],
  kartu: ['ktm', 'ktp', 'atm', 'kartu mahasiswa', 'id card', 'kartu']
};

export const CATEGORY_MAP = {
  hp: 'Elektronik',
  handphone: 'Elektronik',
  ponsel: 'Elektronik',
  smartphone: 'Elektronik',
  laptop: 'Elektronik',
  macbook: 'Elektronik',
  charger: 'Elektronik',
  casan: 'Elektronik',
  earphone: 'Elektronik',
  headset: 'Elektronik',
  headphone: 'Elektronik',
  tws: 'Elektronik',
  airpods: 'Elektronik',
  flashdisk: 'Elektronik',
  usb: 'Elektronik',
  dompet: 'Aksesori',
  tas: 'Aksesori',
  ransel: 'Aksesori',
  backpack: 'Aksesori',
  totebag: 'Aksesori',
  slingbag: 'Aksesori',
  jam: 'Aksesori',
  arloji: 'Aksesori',
  helm: 'Aksesori',
  kunci: 'Kunci',
  jaket: 'Pakaian',
  hoodie: 'Pakaian',
  sweater: 'Pakaian',
  baju: 'Pakaian',
  kaos: 'Pakaian',
  celana: 'Pakaian',
  sepatu: 'Pakaian',
  sandal: 'Pakaian',
  kartu: 'Dokumen',
  ktm: 'Dokumen',
  ktp: 'Dokumen',
  atm: 'Dokumen',
  botol: 'Lainnya',
  tumbler: 'Lainnya',
  payung: 'Lainnya'
};

export const COLOR_SYNONYMS = {
  coklat: ['cokelat', 'brown'],
  cokelat: ['coklat', 'brown'],
  abu: ['abu-abu', 'grey', 'gray'],
  'abu-abu': ['abu', 'grey', 'gray'],
  hitam: ['black', 'dark'],
  putih: ['white'],
  merah: ['red'],
  pink: ['merah muda', 'pink'],
  'merah muda': ['pink'],
  biru: ['blue'],
  'biru muda': ['cyan', 'light blue'],
  'biru tua': ['navy', 'dark blue'],
  navy: ['biru tua', 'dark blue'],
  hijau: ['green'],
  kuning: ['yellow'],
  oranye: ['orange', 'jingga'],
  orange: ['oranye', 'jingga'],
  jingga: ['oranye', 'orange'],
  ungu: ['purple', 'violet']
};

export function tokenize(str) {
  return new Set(
    String(str || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2)
  );
}

export function extractSearchTokens(rawText) {
  const lower = String(rawText || '').toLowerCase();
  let extractedCategory = null;
  let extractedItemName = null;
  let extractedColor = null;

  for (const [key, catName] of Object.entries(CATEGORY_MAP)) {
    if (lower.includes(key)) {
      extractedCategory = catName;
      extractedItemName = key;
      break;
    }
  }

  for (const [colKey] of Object.entries(COLOR_SYNONYMS)) {
    if (lower.includes(colKey)) {
      extractedColor = colKey;
      break;
    }
  }

  return {
    item_name: extractedItemName,
    category: extractedCategory,
    color: extractedColor,
    raw_text: rawText
  };
}

// Kata umum pada nama lokasi yang tidak membedakan tempat (mis. "gedung", "lantai").
const GENERIC_LOCATION_WORDS = new Set([
  'gedung', 'lantai', 'lt', 'di', 'ke', 'dari', 'ruang', 'ruangan', 'area', 'dekat', 'depan', 'belakang',
  'samping', 'kampus', 'sekitar', 'bagian', 'dalam', 'luar', 'the', 'kantin'
]);

function significantLocationTokens(text) {
  return [...tokenize(text)].filter((t) => !GENERIC_LOCATION_WORDS.has(t) && !/^\d+$/.test(t));
}

// Warna yang diminta pengguna HARUS cocok (termasuk sinonim) bila disebutkan.
export function colorMatches(item, criteria) {
  if (!criteria.color) return true;
  const searchCol = String(criteria.color).toLowerCase().trim();
  const syns = COLOR_SYNONYMS[searchCol] || [searchCol];
  const itemColor = String(item.color || '').toLowerCase().trim();
  if (!itemColor) return false;
  return itemColor === searchCol || syns.includes(itemColor)
    || syns.some((c) => itemColor.includes(c)) || itemColor.includes(searchCol);
}

// Lokasi yang diminta HARUS punya minimal satu kata penanda (mis. "sfs") yang sama.
// Kalau lokasi yang diketik hanya berisi kata umum, tidak dipakai sebagai syarat.
export function locationMatches(item, criteria) {
  if (!criteria.location) return true;
  const wanted = significantLocationTokens(criteria.location);
  if (wanted.length === 0) return true;
  const itemTokens = new Set(significantLocationTokens(item.found_location));
  return wanted.some((t) => itemTokens.has(t));
}

// Menghitung kemiripan dan skor kecocokan item dengan kriteria pencarian
export function calculateItemChatScore(item, criteria) {
  let score = 0;
  const itemName = String(item.name || '').toLowerCase();
  const itemDesc = String(item.public_description || '').toLowerCase();
  const itemLocation = String(item.found_location || '').toLowerCase();
  const itemTokens = tokenize(`${itemName} ${itemDesc}`);
  const itemLocationTokens = tokenize(itemLocation);
  const itemColor = String(item.color || '').toLowerCase().trim();

  // 1. Kategori
  if (criteria.category_name && item.category) {
    if (String(item.category).toLowerCase() === String(criteria.category_name).toLowerCase()) {
      score += 35;
    }
  }

  // 2. Nama Barang & Sinonim
  if (criteria.item_name) {
    const term = String(criteria.item_name).toLowerCase();
    const syns = SYNONYMS[term] || [term];
    let matchedName = false;
    for (const s of syns) {
      if (itemTokens.has(s) || itemName.includes(s)) {
        score += 35;
        matchedName = true;
        break;
      }
    }
    if (!matchedName) {
      // Periksa substring
      if (itemName.includes(term) || itemDesc.includes(term)) {
        score += 20;
      }
    }
  }

  // 3. Warna & Sinonim
  if (criteria.color) {
    const searchCol = String(criteria.color).toLowerCase().trim();
    const syns = COLOR_SYNONYMS[searchCol] || [searchCol];
    if (itemColor === searchCol || syns.includes(itemColor)) {
      score += 20;
    } else if (syns.some((c) => itemColor.includes(c)) || itemColor.includes(searchCol)) {
      score += 10;
    }
  }

  // 4. Lokasi
  if (criteria.location) {
    const locTokens = significantLocationTokens(criteria.location);
    const itemSignificant = new Set(significantLocationTokens(itemLocation));
    let overlapCount = 0;
    for (const t of locTokens) {
      if (itemSignificant.has(t)) overlapCount++;
    }
    if (overlapCount >= 2) score += 20;
    else if (overlapCount === 1) score += 10;
  }

  // 5. Tanggal
  if (criteria.date_from && item.found_at) {
    const itemDate = new Date(item.found_at);
    const fromDate = new Date(criteria.date_from);
    if (!isNaN(fromDate) && itemDate >= fromDate) score += 5;
  }
  if (criteria.date_to && item.found_at) {
    const itemDate = new Date(item.found_at);
    const toDate = new Date(criteria.date_to);
    if (!isNaN(toDate) && itemDate <= toDate) score += 5;
  }

  // 6. Token overlap dari raw query jika ada
  if (criteria.raw_text) {
    const rawTokens = tokenize(criteria.raw_text);
    let overlapCount = 0;
    for (const t of rawTokens) {
      if (['saya', 'aku', 'ada', 'mau', 'cari', 'hilang', 'yang', 'ini', 'itu', 'pada', 'dan', 'di'].includes(t)) continue;
      if (itemTokens.has(t) || itemLocationTokens.has(t)) overlapCount++;
    }
    score += Math.min(15, overlapCount * 3);
  }

  return score;
}

export async function searchItemsForChat(db, criteria = {}) {
  // Hanya ambil status 'found' dan 'pending_claim'
  // Gunakan HANYA field publik! JANGAN pernah menyertakan secret_features atau finder_id!
  const publicSelect = `
    i.id,
    i.name,
    i.category_id,
    c.name AS category,
    i.color,
    i.found_location,
    i.found_at,
    i.public_description,
    CASE WHEN i.moderation_status='approved' THEN i.image_path ELSE NULL END AS image_path,
    i.status,
    i.created_at
  `;

  // Ambil daftar item yang relevan dari DB
  // Mengambil 100 item terbaru berstatus found / pending_claim untuk di-skor secara akurat
  const [rows] = await db.execute(`
    SELECT ${publicSelect}
    FROM items i
    JOIN categories c ON c.id = i.category_id
    WHERE i.status IN ('found', 'pending_claim') AND i.moderation_status='approved'
    ORDER BY i.created_at DESC
    LIMIT 100
  `);

  if (!rows || rows.length === 0) {
    return { items: [], relaxedFilters: [] };
  }

  // 1. Pencarian ketat (semua kriteria)
  let scored = rows
    .map((item) => ({
      ...item,
      score: calculateItemChatScore(item, criteria)
    }))
    .filter((item) => item.score >= 30 && colorMatches(item, criteria) && locationMatches(item, criteria))
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return {
      items: scored.slice(0, 5),
      relaxedFilters: []
    };
  }

  const relaxedFilters = [];

  // 2. Longgarkan filter lokasi jika tadi diisi
  if (criteria.location) {
    relaxedFilters.push('lokasi');
    const relaxedCriteria = { ...criteria, location: null };
    scored = rows
      .map((item) => ({
        ...item,
        score: calculateItemChatScore(item, relaxedCriteria)
      }))
      .filter((item) => item.score >= 25 && colorMatches(item, relaxedCriteria))
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) {
      return {
        items: scored.slice(0, 5),
        relaxedFilters
      };
    }
  }

  // 3. Longgarkan filter warna jika tadi diisi
  if (criteria.color) {
    relaxedFilters.push('warna');
    const relaxedCriteria = { ...criteria, location: null, color: null };
    scored = rows
      .map((item) => ({
        ...item,
        score: calculateItemChatScore(item, relaxedCriteria)
      }))
      .filter((item) => item.score >= 20)
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) {
      return {
        items: scored.slice(0, 5),
        relaxedFilters
      };
    }
  }

  // 4. Jika masih belum ada, coba cocokkan token dari nama barang atau raw text
  const fallbackTokens = tokenize(`${criteria.item_name || ''} ${criteria.raw_text || ''}`);
  scored = rows
    .map((item) => {
      const itemTokens = tokenize(`${item.name} ${item.public_description}`);
      let overlap = 0;
      for (const t of fallbackTokens) {
        if (['saya', 'aku', 'ada', 'mau', 'cari', 'hilang', 'yang', 'ini', 'itu', 'pada', 'dan', 'di'].includes(t)) continue;
        if (itemTokens.has(t)) overlap++;
      }
      return { ...item, score: overlap * 10 };
    })
    .filter((item) => item.score >= 10)
    .sort((a, b) => b.score - a.score);

  return {
    items: scored.slice(0, 5),
    relaxedFilters
  };
}