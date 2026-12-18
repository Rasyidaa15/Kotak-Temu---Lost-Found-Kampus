import { searchItemsForChat, extractSearchTokens } from './chatSearch.js';

// =========================
// MODE MOCK / UNIT TEST
// =========================

function mockReply(message, history = [], items = []) {
  const priorUserTexts = history.filter((h) => h.role === 'user').map((h) => h.text);
  const allUserTurns = [...priorUserTexts, message];
  const { item_name, color } = extractSearchTokens(message);

  if (items && items.length > 0) {
    const listNames = items.slice(0, 3).map((it) => `"${it.name}" di ${it.found_location}`).join(', ');
    return `Kami menemukan ${items.length} barang di database yang kemungkinan cocok, antara lain ${listNames}. Silakan buka kartu barang di bawah untuk melihat rincian dan mengajukan klaim.`;
  }

  const sapaan = ['hai', 'halo', 'hi', 'pagi', 'siang', 'malam'];
  const latest = message.toLowerCase();
  if (sapaan.some((s) => latest.includes(s)) && latest.length < 20 && !item_name && !color) {
    return 'Halo! Aku asisten pencarian barang Kotak Temu. Coba ceritakan barang apa yang kamu cari, ciri-cirinya, warna, atau lokasi terakhir kamu melihatnya.';
  }

  if (item_name && color) {
    return `Dicatat: ${item_name} warna ${color}. Saat ini belum ada barang yang cocok persis di database. Silakan cek berkala atau buat Laporan Kehilangan agar mendapat notifikasi jika ada yang menemukan.`;
  }

  if (item_name) {
    return `Kamu mencari ${item_name}. Apakah kamu ingat warna atau lokasi terakhir kali barang tersebut terlihat?`;
  }

  return 'Belum ada barang di database yang cocok dengan kata kunci tersebut. Coba sebutkan nama barang, warna, atau perkiraan lokasinya.';
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// =========================
// GEMINI / OPENAI CALL WITH TOOL CALLING
// =========================

async function requestWithTools(messages, tools, env) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.chatTimeoutMs || 15000);

  try {
    const bodyPayload = {
      model: env.chatModel || 'gemini-2.5-flash',
      messages,
      max_tokens: env.chatMaxOutputTokens || 600,
    };

    if (tools && tools.length > 0) {
      bodyPayload.tools = tools;
      bodyPayload.tool_choice = 'auto';
    }

    const response = await fetch(env.chatProviderUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.chatApiKey}`,
      },
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const err = new Error(`Chat provider HTTP error ${response.status}: ${errorText.slice(0, 300)}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    return data.choices?.[0]?.message;
  } finally {
    clearTimeout(timer);
  }
}

// =========================
// MAIN CHAT PROVIDER
// =========================

export async function callChatProvider(message, env, history = [], db = null) {
  if (!env.chatEnabled) {
    return { reply: 'Chatbot sedang dinonaktifkan.', items: [], mode: 'disabled' };
  }

  const isDev = process.env.NODE_ENV !== 'production';
  const useMock = String(env.chatProviderUrl || '').trim().toLowerCase() === 'mock';

  // 1. Ekstraksi kategori dan pencarian awal jika DB tersedia
  let categories = ['Elektronik', 'Dokumen', 'Aksesori', 'Pakaian', 'Kunci', 'Lainnya'];
  if (db) {
    try {
      const [cats] = await db.execute('SELECT name FROM categories');
      if (cats && cats.length > 0) categories = cats.map((c) => c.name);
    } catch {}
  }

  // Jika eksplisit mode MOCK (misal untuk test lokal)
  if (useMock) {
    let items = [];
    let relaxedFilters = [];
    if (db) {
      const searchCriteria = extractSearchTokens(message);
      const res = await searchItemsForChat(db, searchCriteria);
      items = res.items;
      relaxedFilters = res.relaxedFilters;
    }
    return {
      reply: mockReply(message, history, items),
      items,
      relaxed_filters: relaxedFilters,
      mode: 'mock',
      debug: isDev ? 'CHAT_PROVIDER_URL diatur ke "mock"' : undefined,
    };
  }

  // 2. Jika API key kosong atau belum diisi
  if (!env.chatApiKey || !env.chatProviderUrl) {
    console.warn('[chat] CHAT_PROVIDER_API_KEY belum dikonfigurasi. Menjalankan fallback database.');
    let items = [];
    let relaxedFilters = [];
    if (db) {
      const searchCriteria = extractSearchTokens(message);
      const res = await searchItemsForChat(db, searchCriteria);
      items = res.items;
      relaxedFilters = res.relaxedFilters;
    }
    const honestReply =
      items.length > 0
        ? `Asisten AI sedang tidak tersedia, ini hasil pencarian langsung dari database kampus berdasarkan kata kunci kamu.`
        : `Asisten AI sedang tidak tersedia. Belum ada barang yang cocok dengan kata kunci kamu di database saat ini.`;
    return {
      reply: honestReply,
      items,
      relaxed_filters: relaxedFilters,
      mode: 'fallback',
      debug: isDev ? 'CHAT_PROVIDER_API_KEY kosong di .env' : undefined,
    };
  }

  // 3. System Prompt & Tools
  const systemPrompt =
    `Kamu adalah Asisten Pencarian AI untuk aplikasi "Kotak Temu" (lost and found kampus).\n` +
    `Jawab menggunakan Bahasa Indonesia yang ramah, sopan, ringkas, dan jelas.\n` +
    `Tugasmu adalah membantu mahasiswa/civitas akademika mencari atau mencocokkan barang yang hilang atau ditemukan di kampus.\n` +
    `Daftar kategori resmi di sistem: ${categories.join(', ')}.\n\n` +
    `PANDUAN UTAMA:\n` +
    `1. Pahami deskripsi barang (jenis barang, warna, lokasi hilang/ditemukan, perkiraan waktu).\n` +
    `2. Panggil tool search_items jika pengguna menanyakan, mencari, atau melaporkan barang hilang/ditemukan. Petakan jenis barang ke kategori yang sesuai (misal charger/hp/laptop -> Elektronik, dompet/tas -> Aksesori, jaket/sepatu -> Pakaian, kartu/KTM -> Dokumen, kunci -> Kunci).\n` +
    `3. Jika informasi dari pengguna masih sangat kurang, tanyakan informasi penting yang belum ada (jenis, warna, lokasi, waktu) SEKALI SAJA dan jangan menanyakan ulang hal yang sudah disebutkan.\n` +
    `4. JANGAN PERNAH mengarang barang yang tidak ada di hasil database. Gunakan kata "kemungkinan cocok" atau "memiliki ciri yang mirip".\n` +
    `5. Jika ada barang yang cocok dari hasil pencarian, sebutkan nama barang, lokasi ditemukan, dan tanggal ditemukan secara ringkas, lalu arahkan pengguna untuk membuka kartu barang dan mengajukan klaim.\n` +
    `6. JANGAN membocorkan ciri rahasia barang atau data pribadi pengguna.\n` +
    `7. Jika di luar topik lost and found kampus, tolak dengan sopan.`;

  const tools = [
    {
      type: 'function',
      function: {
        name: 'search_items',
        description: 'Cari data barang di database kampus berdasarkan nama barang, kategori, warna, dan lokasi.',
        parameters: {
          type: 'object',
          properties: {
            item_name: { type: 'string', description: 'Nama atau jenis barang, contoh: dompet, hp, kunci motor, charger, earphone' },
            category: { type: 'string', description: `Nama kategori: ${categories.join(', ')}` },
            color: { type: 'string', description: 'Warna barang, contoh: hitam, coklat, merah' },
            location: { type: 'string', description: 'Perkiraan lokasi, contoh: kantin, perpustakaan, lobi' },
            date_from: { type: 'string', description: 'Tanggal awal (YYYY-MM-DD)' },
            date_to: { type: 'string', description: 'Tanggal akhir (YYYY-MM-DD)' },
          },
        },
      },
    },
  ];

  const conversationMessages = [
    { role: 'system', content: systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.text })),
    { role: 'user', content: message },
  ];

  // 4. Panggilan ke Provider AI dengan retry maks 2x
  const maxRetries = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[chat] Menghubungi AI provider (percobaan ${attempt}/${maxRetries})...`);
      let assistantMsg = await requestWithTools(conversationMessages, tools, env);

      let foundItems = [];
      let relaxedFilters = [];

      // Periksa apakah LLM meminta pemanggilan tool search_items
      if (assistantMsg?.tool_calls && assistantMsg.tool_calls.length > 0) {
        const toolCall = assistantMsg.tool_calls[0];
        let args = {};
        try {
          args = typeof toolCall.function.arguments === 'string' ? JSON.parse(toolCall.function.arguments) : toolCall.function.arguments;
        } catch {}

        if (db) {
          const dbSearchResult = await searchItemsForChat(db, {
            item_name: args.item_name,
            category_name: args.category,
            color: args.color,
            location: args.location,
            date_from: args.date_from,
            date_to: args.date_to,
            raw_text: message,
          });
          foundItems = dbSearchResult.items;
          relaxedFilters = dbSearchResult.relaxedFilters;
        }

        // Siapkan hasil untuk dikirim balik ke LLM agar menulis balasan ramah
        const cleanItemsForLlm = foundItems.map((it) => ({
          id: it.id,
          name: it.name,
          category: it.category,
          color: it.color,
          found_location: it.found_location,
          found_at: it.found_at,
          public_description: it.public_description,
        }));

        const toolResponseTurn = [
          ...conversationMessages,
          assistantMsg,
          {
            role: 'tool',
            tool_call_id: toolCall.id,
            content: JSON.stringify({
              count: cleanItemsForLlm.length,
              items: cleanItemsForLlm,
              relaxed_filters: relaxedFilters,
            }),
          },
        ];

        try {
          const finalMsg = await requestWithTools(toolResponseTurn, null, env);
          if (finalMsg?.content) {
            return {
              reply: finalMsg.content.trim(),
              items: foundItems,
              relaxed_filters: relaxedFilters,
              mode: 'ai',
            };
          }
        } catch (toolTurnErr) {
          console.warn('[chat] Tool-turn generation warning:', toolTurnErr.message);
        }

        // Jika giliran kedua gagal, buat balasan otomatis berdasarkan hasil items
        const autoReply =
          foundItems.length > 0
            ? `Kami menemukan ${foundItems.length} barang di database yang kemungkinan cocok dengan pencarianmu. Silakan cek kartu barang di bawah untuk mengajukan klaim.`
            : `Saat ini belum ada barang di database kampus yang cocok persis dengan ciri-ciri tersebut.`;
        return {
          reply: autoReply,
          items: foundItems,
          relaxed_filters: relaxedFilters,
          mode: 'ai',
        };
      }

      // Jika LLM langsung menjawab teks tanpa tool_calls:
      // Tetap cari di DB jika pesan menyebutkan barang agar pengguna langsung melihat hasil
      if (db) {
        const extracted = extractSearchTokens(message);
        if (extracted.item_name || extracted.color || message.toLowerCase().includes('hilang') || message.toLowerCase().includes('cari')) {
          const searchRes = await searchItemsForChat(db, { ...extracted, raw_text: message });
          foundItems = searchRes.items;
          relaxedFilters = searchRes.relaxedFilters;
        }
      }

      const content = assistantMsg?.content || 'Halo, ada yang bisa aku bantu untuk mencari barangmu?';
      return {
        reply: content.trim(),
        items: foundItems,
        relaxed_filters: relaxedFilters,
        mode: 'ai',
      };
    } catch (err) {
      lastError = err;
      console.error(`[chat] Percobaan ${attempt} gagal:`, err.message);
      if (attempt < maxRetries) {
        await wait(1000 * attempt);
      }
    }
  }

  // 5. Jika kedua percobaan gagal: JANGAN diam-diam jatuh ke mock!
  // Jalankan pencarian DB berbasis aturan dan balas jujur
  console.warn('[chat] AI provider gagal setelah retry. Menjalankan fallback database jujur.');
  let fallbackItems = [];
  let relaxedFilters = [];

  if (db) {
    try {
      const extracted = extractSearchTokens(message);
      const searchRes = await searchItemsForChat(db, { ...extracted, raw_text: message });
      fallbackItems = searchRes.items;
      relaxedFilters = searchRes.relaxedFilters;
    } catch (dbErr) {
      console.error('[chat] Fallback DB query error:', dbErr.message);
    }
  }

  let honestReply = '';
  if (fallbackItems.length > 0) {
    honestReply = `Asisten AI sedang tidak tersedia, ini hasil pencarian langsung dari database kampus berdasarkan kata kunci yang kamu sebutkan.`;
    if (relaxedFilters.length > 0) {
      honestReply += ` (Filter ${relaxedFilters.join(' & ')} dilonggarkan agar barang relevan tetap tampil).`;
    }
  } else {
    honestReply = `Asisten AI sedang tidak tersedia. Kami telah memeriksa langsung ke database kampus dan belum menemukan barang yang cocok. Silakan cek berkala atau gunakan filter manual.`;
  }

  return {
    reply: honestReply,
    items: fallbackItems,
    relaxed_filters: relaxedFilters,
    mode: 'fallback',
    debug: isDev ? lastError?.message : undefined,
  };
}