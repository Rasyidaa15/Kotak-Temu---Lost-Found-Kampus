import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { callChatProvider } from '../services/chat.js';

const router = Router();
const limit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });

router.post('/',auth,limit, async (req, res, next) => {
  try {
    const message = req.body.message?.trim();
    if (!message || message.length > 2000) {
      return res.status(400).json({ error: 'Pesan harus 1-2000 karakter' });
    }

    const rawHistory = Array.isArray(req.body.history) ? req.body.history : [];
    const history = rawHistory
      .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
      .slice(-6)
      .map((h) => ({ role: h.role, text: h.text.slice(0, 2000) }));

    if (!env.chatEnabled) return res.status(503).json({ error: 'Asisten AI sedang tidak tersedia' });

    const started = Date.now();
    const { reply, items, mode, relaxed_filters, debug } = await callChatProvider(message, env, history, pool);

    await pool.execute(
      'INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)',
      [
        req.user.id,
        'chat',
        JSON.stringify({ message: message.slice(0, 2000), history_len: history.length }),
        JSON.stringify({
          reply: String(reply || '').slice(0, 4000),
          mode,
          items_count: items?.length || 0,
          latency_ms: Date.now() - started,
        }),
      ]
    );

    res.json({ reply, items: items || [], mode, relaxed_filters: relaxed_filters || [], ...(debug ? { debug } : {}) });
  } catch (e) {
    console.error('[chat] provider error:', e.message);
    try {
      await pool.execute(
        'INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)',
        [req.user?.id || null, 'chat', JSON.stringify({ status: 'failed' }), JSON.stringify({ status: 'failed' })]
      );
    } catch {}
    res.status(503).json({ error: 'Asisten AI sedang tidak tersedia' });
  }
});

export default router;