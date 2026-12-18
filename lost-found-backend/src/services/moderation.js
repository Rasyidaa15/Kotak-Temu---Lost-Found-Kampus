import { extractJson } from '../utils/aiModule.js';
/**
 * Revisi 7: Moderasi konten AI (fail-closed)
 * - Safe >= 0.75 -> approved
 * - Unsafe >= 0.70 -> rejected (fail-closed)
 * - Lainnya -> flagged (manusia putuskan)
 */

const TIMEOUT_MS = 30000;
const SAFE_THRESHOLD = 0.75;
const UNSAFE_THRESHOLD = 0.70;

// Daftar kata kasar/spam untuk moderasi teks ringan
const OFFENSIVE_PATTERNS = [
  /\b(bajingan|bangsat|brengsek|keparat|babi|anjing|kontol|memek|ngentot|cuk)\b/i,
  /\b(spam|promo|jual|beli|diskon|murah|wa\s*\d{8,}|wa\.me\/)/i,
];

/**
 * Moderasi ringan untuk teks (deskripsi, nama barang, dst.)
 * @returns {{ flagged: boolean, reason: string|null }}
 */
export function moderateText(text) {
  if (!text || typeof text !== 'string') return { flagged: false, reason: null };
  for (const pattern of OFFENSIVE_PATTERNS) {
    if (pattern.test(text)) {
      return { flagged: true, reason: 'Teks mengandung kata yang tidak pantas atau terindikasi spam' };
    }
  }
  return { flagged: false, reason: null };
}

// Ambil skor dari jawaban JSON yang terpotong, mis. {"safe_score": 0.95, "unsafe_score": 0.02, "reason": "Foto han
function salvageScores(text) {
  const raw = String(text ?? '');
  const num = (key) => {
    const m = raw.match(new RegExp(`"${key}"\\s*:\\s*([0-9]*\\.?[0-9]+)`));
    return m ? Number(m[1]) : null;
  };
  const safe = num('safe_score');
  const unsafe = num('unsafe_score');
  if (safe === null && unsafe === null) return null;
  const reasonMatch = raw.match(/"reason"\s*:\s*"([^"]*)/);
  return { safe_score: safe ?? 0, unsafe_score: unsafe ?? 0, reason: reasonMatch ? reasonMatch[1] : null };
}

/**
 * Moderasi gambar menggunakan AI vision API.
 * Fail-closed: error -> 'flagged' (bukan 'approved').
 * @param {{ localFile?: {path:string, mimetype:string}, imageUrl?: string }} imageParam
 * @param {object} envConfig - { aiModuleApiKey, aiModuleUrl, aiModuleModel }
 * @returns {Promise<{ status:'approved'|'flagged'|'rejected', score:number, reason:string|null }>}
 */
export async function moderateImage(imageParam, envConfig = {}) {
  const apiKey = envConfig.aiModuleApiKey;
  const apiUrl = envConfig.aiModuleUrl;
  const model = envConfig.aiModuleModel || 'gpt-4o-mini';

  // Mode moderasi (env MODERATION_MODE): off = development saja, manual = semua foto ke antrean admin.
  if (envConfig.moderationMode === 'off') {
    return { status: 'approved', score: 1, reason: null };
  }
  if (envConfig.moderationMode === 'manual') {
    return { status: 'flagged', score: 0, reason: 'Menunggu tinjauan admin' };
  }

  // Fail-closed: tanpa konfigurasi provider (atau URL "mock"), foto tidak boleh langsung publik.
  if (!apiKey || !apiUrl || String(apiUrl).trim().toLowerCase() === 'mock') {
    return { status: 'flagged', score: 0, reason: 'Menunggu tinjauan admin' };
  }

  let imageUrlPayload;
  if (imageParam?.localFile?.path) {
    try {
      const fs = await import('node:fs/promises');
      const buffer = await fs.readFile(imageParam.localFile.path);
      const mime = imageParam.localFile.mimetype || 'image/jpeg';
      imageUrlPayload = `data:${mime};base64,${buffer.toString('base64')}`;
    } catch (err) {
      // Gagal baca file — fail-closed -> flagged
      return { status: 'flagged', score: 0, reason: `Gagal membaca file gambar: ${err.message}` };
    }
  } else if (imageParam?.imageUrl) {
    imageUrlPayload = imageParam.imageUrl;
  } else {
    // Tidak ada gambar -> otomatis approved
    return { status: 'approved', score: 1.0, reason: null };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const send = (withJsonMode) => fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: [
              'Kamu adalah sistem moderasi konten untuk aplikasi Lost & Found kampus.',
              'Analisis gambar dan tentukan apakah AMAN atau TIDAK AMAN untuk ditampilkan.',
              'Konten TIDAK AMAN: pornografi, kekerasan ekstrem, konten grafis, iklan spam, konten tidak relevan (makanan, selfie, meme), konten kebencian.',
              'Konten AMAN: foto barang (dompet, kunci, hp, tas, buku, dll), tempat (kampus), dan sejenisnya.',
              'Balas HANYA dengan JSON: {"safe_score": number 0-1, "unsafe_score": number 0-1, "reason": string}.',
              'safe_score + unsafe_score tidak harus = 1 (bisa uncertain). Gunakan Bahasa Indonesia untuk reason.',
            ].join(' '),
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Apakah gambar ini aman untuk ditampilkan di aplikasi Lost & Found kampus?' },
              { type: 'image_url', image_url: { url: imageUrlPayload } },
            ],
          },
        ],
        ...(withJsonMode ? { response_format: { type: 'json_object' } } : {}),
        max_tokens: 1500,
      }),
      signal: controller.signal,
    });
    let response = await send(true);
    // Sebagian provider menolak response_format: ulangi tanpa mode JSON.
    if (response.status === 400) response = await send(false);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`AI HTTP ${response.status}: ${errText.slice(0, 100)}`);
    }

    const json = await response.json();
    const content = json.choices?.[0]?.message?.content;
    let parsed;
    try {
      parsed = extractJson(content);
    } catch {
      // Jawaban terpotong (model "berpikir" memakai jatah token) atau tidak lengkap:
      // selamatkan skor lewat regex. Kalau skor pun tidak ada, anggap gagal (ditahan admin).
      parsed = salvageScores(content);
      if (!parsed) {
        console.warn(`[moderation] Jawaban AI tidak bisa dibaca: ${String(content ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
        throw new Error('Invalid JSON dari AI moderation');
      }
    }

    const safeScore = Number(parsed.safe_score) || 0;
    const unsafeScore = Number(parsed.unsafe_score) || 0;
    const reason = typeof parsed.reason === 'string' ? parsed.reason.slice(0, 255) : null;

    if (safeScore >= SAFE_THRESHOLD) {
      return { status: 'approved', score: safeScore, reason };
    } else if (unsafeScore >= UNSAFE_THRESHOLD) {
      return { status: 'rejected', score: unsafeScore, reason: reason || 'Konten terdeteksi tidak aman' };
    } else {
      return { status: 'flagged', score: Math.max(safeScore, unsafeScore), reason: reason || 'Tingkat kepastian AI rendah — perlu tinjauan manual' };
    }
  } catch (err) {
    // Error apapun -> fail-closed: flagged, bukan approved
    console.warn(`[moderation] Pemeriksaan AI gagal, foto ditahan untuk admin: ${err.name === 'AbortError' ? 'waktu tunggu habis' : String(err.message).slice(0, 200)}`);
    const isAbort = err.name === 'AbortError';
    return {
      status: 'flagged',
      score: 0,
      reason: isAbort ? 'Timeout moderasi AI — perlu tinjauan manual' : `Error moderasi: ${err.message.slice(0, 200)}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Simpan hasil moderasi ke tabel items/lost_reports/claims
 * @param {object} db - database connection
 * @param {'items'|'lost_reports'|'claims'} table
 * @param {number} id
 * @param {{ status, score, reason }} result
 */
export async function saveModerationResult(db, table, id, result) {
  const allowed = ['items', 'lost_reports', 'claims'];
  if (!allowed.includes(table)) throw new Error('Invalid moderation table');
  await db.execute(
    `UPDATE ${table} SET moderation_status=?, moderation_score=?, moderation_reason=?, moderated_at=NOW() WHERE id=?`,
    [result.status, result.score ?? null, result.reason ?? null, id]
  );
}