import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth, admin } from '../middleware/auth.js';
import { upload, validateUploadedFile } from '../middleware/upload.js';
import { isValidDateTime, text, parsePagination } from '../utils/validation.js';
import { createMatchesForReport } from '../services/matching.js';
import { moderateImage, moderateText } from '../services/moderation.js';
import { env } from '../config/env.js';
import fs from 'node:fs/promises';

const router = Router();
const fields =
  `lr.id,lr.owner_id,lr.category_id,c.name AS category,lr.name,lr.color,lr.lost_location,lr.lost_at,lr.description,CASE WHEN lr.moderation_status='approved' THEN lr.image_path ELSE NULL END AS image_path,lr.status,lr.moderation_status,lr.moderation_reason,lr.created_at,lr.updated_at`;

// Pemilik dan admin berhak melihat path foto aslinya (akses file tetap diperiksa di /uploads).
const ownFields = fields.replace("CASE WHEN lr.moderation_status='approved' THEN lr.image_path ELSE NULL END AS image_path", 'lr.image_path AS image_path');

const valid = (b) =>
  text(b.name, 160) &&
  /^\d+$/.test(String(b.category_id || '')) &&
  text(b.color, 80) &&
  text(b.lost_location, 255) &&
  isValidDateTime(b.lost_at) &&
  text(b.description, 5000);

router.post('/', auth, upload.single('photo'), async (req, res, next) => {
  try {
    await validateUploadedFile(req.file);
    if (!valid(req.body)) return res.status(400).json({ error: 'Data laporan kehilangan belum lengkap' });

    let moderation = { status: 'approved', score: 1, reason: null };
    const textCheck = [req.body.name, req.body.description].map(moderateText).find((r) => r.flagged);
    if (textCheck) moderation = { status: 'flagged', score: 0, reason: textCheck.reason };
    else if (req.file) moderation = await moderateImage({ localFile: req.file }, env);
    const photoPath = req.file ? req.file.path.replaceAll('\\', '/').replace(/^.*uploads\//, '/uploads/') : null;

    const [r] = await pool.execute(
      'INSERT INTO lost_reports(owner_id,category_id,name,color,lost_location,lost_at,description,image_path,moderation_status,moderation_reason,moderation_score,moderated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,NOW())',
      [req.user.id, req.body.category_id, req.body.name.trim(), req.body.color.trim(), req.body.lost_location.trim(), req.body.lost_at, req.body.description.trim(), photoPath, moderation.status, moderation.reason, moderation.score]
    );
    await pool.execute('INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)', [req.user.id, 'ai_vision', JSON.stringify({ lost_report_id: r.insertId }), JSON.stringify(moderation)]);
    if (moderation.status !== 'approved') await pool.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [req.user.id, 'moderation', moderation.status === 'rejected' ? 'Foto ditolak' : 'Foto sedang ditinjau', moderation.status === 'rejected' ? `Foto laporan kehilangan ditolak: ${moderation.reason || 'tidak sesuai ketentuan'}. Laporan tetap tersimpan tanpa foto.` : 'Foto laporan kehilangan sedang menunggu pemeriksaan admin dan belum ditampilkan ke publik.']);

    const reportId = r.insertId;

    // Jalankan pencocokan otomatis terhadap barang yang sudah ada
    try {
      await createMatchesForReport(pool, {
        id: reportId,
        owner_id: req.user.id,
        category_id: req.body.category_id,
        name: req.body.name.trim(),
        color: req.body.color.trim(),
        lost_location: req.body.lost_location.trim(),
        lost_at: req.body.lost_at,
        description: req.body.description.trim(),
      });
    } catch (matchErr) {
      console.warn('[lostReports] createMatchesForReport error:', matchErr.message);
    }

    res.status(201).json({ id: reportId, status: 'open' });
  } catch (e) {
    next(e);
  }
});

router.get('/mine', auth, async (req, res, next) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const { page, limit, offset } = parsePagination(req.query);
    const [[count]] = await pool.execute('SELECT COUNT(*) total FROM lost_reports WHERE owner_id=?', [req.user.id]);
    const [rows] = await pool.execute(
      `SELECT ${ownFields} FROM lost_reports lr JOIN categories c ON c.id=lr.category_id WHERE lr.owner_id=? ORDER BY lr.created_at DESC LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    );
    res.json(hasPagination?{data:rows,page,limit,total:count.total}:rows);
  } catch (e) {
    next(e);
  }
});

// Endpoint untuk admin melihat seluruh laporan kehilangan
router.get('/all', auth, admin, async (req, res, next) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const { page, limit, offset } = parsePagination(req.query);
    const [[count]] = await pool.execute('SELECT COUNT(*) total FROM lost_reports');
    const [rows] = await pool.execute(
      `SELECT ${ownFields}, u.name AS owner_name, u.phone AS owner_phone
       FROM lost_reports lr
       JOIN categories c ON c.id=lr.category_id
       JOIN users u ON u.id=lr.owner_id
       ORDER BY lr.created_at DESC LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json(hasPagination ? { data: rows, page, limit, total: count.total } : rows);
  } catch (e) {
    next(e);
  }
});

// Endpoint melihat kecocokan untuk laporan kehilangan tertentu
router.get('/:id/matches', auth, async (req, res, next) => {
  try {
    const [reports] = await pool.execute('SELECT id, owner_id FROM lost_reports WHERE id=?', [req.params.id]);
    const report = reports[0];
    if (!report) return res.status(404).json({ error: 'Laporan kehilangan tidak ditemukan' });

    if (report.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Kamu tidak punya akses ke data ini' });
    }

    const [matches] = await pool.execute(
      `SELECT m.id, m.item_id, m.score, m.status AS match_status, m.created_at,
              i.name AS item_name, i.color, i.found_location, i.found_at, i.public_description,
              i.image_path, i.status AS item_status, c.name AS category
       FROM item_matches m
       JOIN items i ON i.id = m.item_id
       JOIN categories c ON c.id = i.category_id
       WHERE m.lost_report_id = ?
       ORDER BY m.score DESC, m.created_at DESC`,
      [req.params.id]
    );

    res.json(matches);
  } catch (e) {
    next(e);
  }
});

// Laporan kehilangan bersifat pribadi: hanya pemilik dan admin yang boleh membaca.
router.get('/:id', auth, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(String(req.params.id))) return res.status(404).json({ error: 'Laporan kehilangan tidak ditemukan' });
    const [rows] = await pool.execute(
      `SELECT ${ownFields} FROM lost_reports lr JOIN categories c ON c.id=lr.category_id WHERE lr.id=?`,
      [req.params.id]
    );
    const report = rows[0];
    if (!report || (Number(report.owner_id) !== Number(req.user.id) && req.user.role !== 'admin')) {
      return res.status(404).json({ error: 'Laporan kehilangan tidak ditemukan' });
    }
    res.json(report);
  } catch (e) {
    next(e);
  }
});

router.patch('/:id/status', auth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT status, owner_id FROM lost_reports WHERE id=?', [req.params.id]);
    const r = rows[0];
    if (!r) return res.status(404).json({ error: 'Laporan kehilangan tidak ditemukan' });
    if (r.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Kamu tidak punya akses ke data ini' });
    }
    if (!['open', 'matched', 'closed'].includes(req.body.status)) {
      return res.status(400).json({ error: 'Status tidak valid' });
    }
    if (r.status === 'closed' && req.body.status !== 'closed') {
      return res.status(409).json({ error: 'Laporan yang sudah ditutup tidak dapat diubah' });
    }
    await pool.execute('UPDATE lost_reports SET status=? WHERE id=?', [req.body.status, req.params.id]);
    res.json({ id: req.params.id, status: req.body.status });
  } catch (e) {
    next(e);
  }
});

export default router;