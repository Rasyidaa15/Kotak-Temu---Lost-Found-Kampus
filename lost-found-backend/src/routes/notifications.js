import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';
import { parsePagination } from '../utils/validation.js';

const router = Router();

router.get('/unread-count', auth, async (req, res, next) => {
  try {
    const [[count]] = await pool.execute(
      'SELECT COUNT(*) total FROM notifications WHERE user_id=? AND is_read=0',
      [req.user.id]
    );
    res.json({ unread: count.total });
  } catch (e) {
    next(e);
  }
});

router.patch('/read-all', auth, async (req, res, next) => {
  try {
    await pool.execute('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

router.get('/', auth, async (req, res, next) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const { page, limit, offset } = parsePagination(req.query);
    const [[count]] = await pool.execute('SELECT COUNT(*) total FROM notifications WHERE user_id=?', [req.user.id]);
    const [rows] = await pool.execute(
      'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [req.user.id, limit, offset]
    );
    res.json(hasPagination?{data:rows,page,limit,total:count.total}:rows);
  } catch (e) {
    next(e);
  }
});

router.patch('/:id/read', auth, async (req, res, next) => {
  try {
    await pool.execute('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

export default router;
