import 'dotenv/config';

const required = ['JWT_SECRET'];
for (const key of required) if (!process.env[key]) throw new Error(`${key} is required`);

// Parsing angka yang aman: kalau kosong/rusak (NaN, ada teks nyasar) pakai default.
function num(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(String(raw).trim());
  if (!Number.isFinite(value)) {
    console.warn(`[env] ${name} tidak valid ("${String(raw).slice(0, 20)}"), memakai default ${fallback}`);
    return fallback;
  }
  return value;
}

const clean = (value) => (value === undefined ? '' : String(value).trim());

const chatProviderUrl = clean(process.env.CHAT_PROVIDER_URL);
const moderationModeRaw = clean(process.env.MODERATION_MODE).toLowerCase();

export const env = {
  nodeEnv: clean(process.env.NODE_ENV) || 'development',
  port: num('PORT', 4000),
  frontendUrl: clean(process.env.FRONTEND_URL) || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET,
  uploadLimit: num('MAX_FILE_SIZE_MB', 5) * 1024 * 1024,
  autoMigrate: clean(process.env.AUTO_MIGRATE).toLowerCase() === 'true',
  chatEnabled: clean(process.env.CHAT_ENABLED).toLowerCase() === 'true',
  chatProviderUrl,
  chatApiKey: clean(process.env.CHAT_PROVIDER_API_KEY),
  chatModel: clean(process.env.CHAT_MODEL),
  chatTimeoutMs: num('CHAT_TIMEOUT_MS', 20000),
  chatMaxOutputTokens: num('CHAT_MAX_OUTPUT_TOKENS', 500),
  aiModuleApiKey: clean(process.env.AI_MODULE_API_KEY) || clean(process.env.CHAT_PROVIDER_API_KEY),
  aiModuleUrl: clean(process.env.AI_MODULE_URL) || (chatProviderUrl.toLowerCase() === 'mock' ? '' : chatProviderUrl),
  aiModuleModel: clean(process.env.AI_MODULE_MODEL) || clean(process.env.CHAT_MODEL) || 'gemini-2.5-flash',
  // ai: moderasi lewat AI (gagal -> ditahan admin) | manual: semua foto ditahan untuk admin | off: hanya development
  moderationMode: ['ai', 'manual', 'off'].includes(moderationModeRaw) ? moderationModeRaw : 'ai',
  db: {
    host: clean(process.env.DB_HOST) || '127.0.0.1',
    port: num('DB_PORT', 3306),
    database: clean(process.env.DB_NAME) || 'lost_found',
    user: clean(process.env.DB_USER) || 'root',
    password: process.env.DB_PASSWORD || '',
  },
};

// Validasi saat startup: cetak peringatan jelas, tanpa pernah mencetak nilai rahasia.
export function validateEnv() {
  const warnings = [];
  const mock = env.chatProviderUrl.toLowerCase() === 'mock';
  if (env.chatEnabled && !mock) {
    if (!env.chatProviderUrl) warnings.push('CHAT_ENABLED=true tetapi CHAT_PROVIDER_URL kosong.');
    if (!env.chatApiKey) warnings.push('CHAT_ENABLED=true tetapi CHAT_PROVIDER_API_KEY kosong.');
    if (!env.chatModel) warnings.push('CHAT_ENABLED=true tetapi CHAT_MODEL kosong.');
  }
  if (env.chatEnabled && mock) warnings.push('CHAT_PROVIDER_URL=mock: chatbot memakai balasan tiruan (hanya untuk pengujian).');
  if (env.moderationMode === 'ai' && (!env.aiModuleUrl || !env.aiModuleApiKey)) {
    warnings.push('MODERATION_MODE=ai tetapi AI_MODULE_URL/API key belum diisi: semua foto akan ditahan untuk tinjauan admin.');
  }
  if (env.moderationMode === 'off') warnings.push('MODERATION_MODE=off: foto TIDAK dimoderasi. Jangan dipakai di produksi.');
  if (env.jwtSecret.length < 16) warnings.push('JWT_SECRET terlalu pendek; gunakan string acak panjang.');
  for (const message of warnings) console.warn(`[env] ${message}`);
  return warnings;
}
