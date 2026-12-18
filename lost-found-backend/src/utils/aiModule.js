const MAX = 20;

export function parseAiData(value) {
  if (value == null || value === '') return null;
  let data;
  try { data = typeof value === 'string' ? JSON.parse(value) : value; } catch { throw Object.assign(new Error('ai_data must be valid JSON'), {status:400}); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Object.assign(new Error('Invalid ai_data'), {status:400});
  
  const detectionsList = Array.isArray(data.detections) ? data.detections : (Array.isArray(data.labels) ? data.labels.map(l => typeof l === 'string' ? {label: l, confidence: 0.9} : l) : []);
  if (detectionsList.length > MAX) throw Object.assign(new Error('Invalid ai_data detections length'), {status:400});

  const detections = detectionsList.map((d) => {
    if (!d || typeof d.label !== 'string' || !d.label.trim() || d.label.length > 100 || !Number.isFinite(d.confidence) || d.confidence < 0 || d.confidence > 1) {
      throw Object.assign(new Error('Invalid ai detection'), {status:400});
    }
    const out = {label: d.label.trim().toLowerCase(), confidence: Number(d.confidence.toFixed(4))};
    if (d.box !== undefined) {
      if (!Array.isArray(d.box) || d.box.length !== 4 || d.box.some((n) => !Number.isFinite(n) || n < 0 || n > 1)) {
        throw Object.assign(new Error('Invalid ai box'), {status:400});
      }
      out.box = d.box;
    }
    return out;
  });

  const result = { detections };
  if (typeof data.summary === 'string') result.summary = data.summary.slice(0, 500);
  if (Array.isArray(data.tags)) result.tags = data.tags.filter(t => typeof t === 'string').map(t => t.trim().toLowerCase()).slice(0, 10);

  if (JSON.stringify(result).length > 10000) throw Object.assign(new Error('ai_data too large'), {status:400});
  return result;
}

// Ambil objek JSON dari teks balasan model. Model sering membungkusnya dengan ```json ... ```
// atau menambah kalimat pembuka, jadi JSON.parse langsung sering gagal.
export function extractJson(text) {
  if (text && typeof text === 'object') return text;
  const raw = String(text || '').trim();
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { /* lanjut */ }
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) { try { return JSON.parse(fenced[1].trim()); } catch { /* lanjut */ } }
  const first = raw.indexOf('{'); const last = raw.lastIndexOf('}');
  if (first !== -1 && last > first) { try { return JSON.parse(raw.slice(first, last + 1)); } catch { /* lanjut */ } }
  throw new Error('Balasan AI bukan JSON yang valid');
}

// Rapikan keluaran model (confidence bisa string/kosong/>1) sebelum divalidasi ketat oleh parseAiData.
export function normalizeAiOutput(data) {
  const list = Array.isArray(data?.detections) ? data.detections : (Array.isArray(data?.labels) ? data.labels : []);
  const detections = list
    .map((d) => (typeof d === 'string' ? { label: d, confidence: 0.8 } : d))
    .filter((d) => d && typeof d.label === 'string' && d.label.trim())
    .slice(0, MAX)
    .map((d) => {
      let confidence = Number(d.confidence);
      if (!Number.isFinite(confidence)) confidence = 0.8;
      if (confidence > 1 && confidence <= 100) confidence /= 100;
      return { label: d.label.trim().slice(0, 100), confidence: Math.min(1, Math.max(0, confidence)) };
    });
  const out = { detections };
  if (typeof data?.summary === 'string') out.summary = data.summary;
  if (Array.isArray(data?.tags)) out.tags = data.tags;
  return out;
}

export async function analyzeImageWithAi({ localFile, imageUrl } = {}, envConfig = {}) {
  const apiKey = envConfig.aiModuleApiKey;
  const apiUrl = envConfig.aiModuleUrl;
  const model = envConfig.aiModuleModel || 'gemini-2.5-flash';
  const timeoutMs = Number(envConfig.chatTimeoutMs) > 0 ? Math.max(Number(envConfig.chatTimeoutMs), 30000) : 30000;

  if (!apiKey || !apiUrl || String(apiUrl).trim().toLowerCase() === 'mock') {
    console.warn('[ai-vision] AI_MODULE_URL / API key belum diisi, analisis gambar disimulasikan.');
    return {
      status: 'simulated',
      message: 'AI Module API key or URL not configured. Returning basic simulated detection.',
      detections: [{ label: 'item', confidence: 0.85 }]
    };
  }

  // Foto upload dikirim sebagai data URI base64 supaya model benar-benar "melihat" gambarnya.
  let imageUrlPayload;
  if (localFile?.path) {
    const fs = await import('node:fs/promises');
    const buffer = await fs.readFile(localFile.path);
    const mime = localFile.mimetype || 'image/jpeg';
    imageUrlPayload = `data:${mime};base64,${buffer.toString('base64')}`;
  } else if (imageUrl) {
    imageUrlPayload = imageUrl;
  } else {
    return { status: 'error', error: 'No image provided', detections: [] };
  }

  const buildBody = (withJsonMode) => JSON.stringify({
    model,
    messages: [
      {
        role: 'system',
        content: 'Kamu menganalisis foto barang untuk aplikasi lost & found. Balas HANYA dengan JSON valid berbentuk {"detections":[{"label":string,"confidence":number 0-1}],"summary":string}. label berupa nama barang singkat dalam Bahasa Indonesia, sertakan warna utama bila terlihat.'
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Identifikasi objek utama, warna, dan kategori barang pada foto ini.' },
          { type: 'image_url', image_url: { url: imageUrlPayload } }
        ]
      }
    ],
    ...(withJsonMode ? { response_format: { type: 'json_object' } } : {}),
    max_tokens: 600
  });

  async function call(withJsonMode) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: buildBody(withJsonMode),
        signal: controller.signal
      });
    } finally { clearTimeout(timer); }
  }

  try {
    let response = await call(true);
    // Sebagian provider menolak response_format: ulangi tanpa mode JSON.
    if (response.status === 400) response = await call(false);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`AI Provider HTTP ${response.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`);
    }

    const json = await response.json();
    const content = json.choices?.[0]?.message?.content;
    const parsed = normalizeAiOutput(extractJson(content));
    return parseAiData(parsed);
  } catch (err) {
    const reason = err.name === 'AbortError' ? 'Waktu tunggu AI habis' : (err.message || 'AI API call failed');
    // Alasan asli dicetak di terminal backend (tanpa API key) supaya mudah didiagnosis.
    console.warn(`[ai-vision] Analisis gambar gagal: ${reason}`);
    return { status: 'error', error: reason, detections: [] };
  }
}