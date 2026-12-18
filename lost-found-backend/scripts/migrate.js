import { env } from '../src/config/env.js';
import { runMigrations } from '../src/utils/migrate.js';

runMigrations(env.db)
  .then(() => { console.log('[migrate] Selesai. Database sudah sesuai skema terbaru.'); process.exit(0); })
  .catch((error) => { console.error('[migrate] GAGAL:', error.message); process.exit(1); });
