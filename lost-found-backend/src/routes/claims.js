import { Router } from 'express';
import { pool, transaction } from '../config/db.js';
import { auth, admin } from '../middleware/auth.js';
import { upload, validateUploadedFile } from '../middleware/upload.js';
import { parsePagination } from '../utils/validation.js';
import { audit } from '../utils/audit.js';
import { moderateImage } from '../services/moderation.js';
import { env } from '../config/env.js';
import fs from 'node:fs/promises';

const router = Router();

router.post('/', auth, upload.single('evidence'), async (req, res, next) => {
  try {
    await validateUploadedFile(req.file);
    let moderation = { status: 'approved', score: 1, reason: null };
    if (req.file && req.file.mimetype.startsWith('image/')) moderation = await moderateImage({ localFile: req.file }, env);
    const { item_id, secret_description } = req.body;
    if (!item_id || !secret_description?.trim()) {
      return res.status(400).json({ error: 'Barang dan ciri khusus wajib diisi' });
    }
    const result = await transaction(async (db) => {
      const [items] = await db.execute('SELECT id,name,status,finder_id FROM items WHERE id=? FOR UPDATE', [item_id]);
      const item = items[0];
      if (!item) {
        const error = new Error('Barang tidak ditemukan');
        error.status = 404;
        throw error;
      }
      if (item.finder_id === req.user.id) {
        const error = new Error('Finder cannot claim own item');
        error.status = 409;
        throw error;
      }
      if (!['found', 'pending_claim'].includes(item.status)) {
        const error = new Error('Item cannot be claimed');
        error.status = 409;
        throw error;
      }
      const evidence = req.file ? req.file.path.replaceAll('\\', '/').replace(/^.*uploads\//, '/uploads/') : null;
      const [claim] = await db.execute(
        'INSERT INTO claims(item_id,claimant_id,secret_description,evidence_path,moderation_status,moderation_reason,moderation_score,moderated_at) VALUES(?,?,?,?,?,?,?,NOW())',
        [item_id, req.user.id, secret_description.trim(), evidence, moderation.status, moderation.reason, moderation.score]
      );
      await db.execute('INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)', [req.user.id, 'ai_vision', JSON.stringify({ claim_id: claim.insertId }), JSON.stringify(moderation)]);
      if (moderation.status !== 'approved') await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [req.user.id, 'moderation', moderation.status === 'rejected' ? 'Bukti ditolak' : 'Bukti sedang ditinjau', moderation.status === 'rejected' ? `Foto bukti ditolak: ${moderation.reason || 'tidak sesuai ketentuan'}. Klaim tetap tersimpan tanpa foto bukti.` : 'Foto bukti klaim sedang menunggu pemeriksaan admin.']);
      await db.execute("UPDATE items SET status='pending_claim' WHERE id=?", [item_id]);

      // Notifikasi ke penemu
      await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
        item.finder_id,
        'claim',
        'Klaim baru',
        `Barang "${item.name}" (ID #${item.id}) Anda mendapat klaim baru.`,
      ]);

      // Notifikasi ke seluruh admin (Revisi 6 item 1)
      const [admins] = await db.execute("SELECT id FROM users WHERE role='admin' AND is_active=1");
      for (const adm of admins) {
        await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
          adm.id,
          'new_claim',
          'Klaim baru menunggu verifikasi',
          `Klaim baru menunggu verifikasi: ${item.name} (ID #${item.id}). Segera periksa di panel admin.`,
        ]);
      }

      return claim.insertId;
    });
    res.status(201).json({ id: result, status: 'pending' });
  } catch (error) {
    next(error);
  }
});

router.get('/mine', auth, async (req, res, next) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const { page, limit, offset } = parsePagination(req.query);
    const [[count]] = await pool.execute('SELECT COUNT(*) total FROM claims WHERE claimant_id=?', [req.user.id]);
    const [rows] = await pool.execute(
      `SELECT cl.id, cl.item_id, cl.status, cl.secret_description, cl.evidence_path AS evidence_path, cl.moderation_status, cl.moderation_reason, cl.admin_note, cl.created_at, cl.reviewed_at,
              i.name AS item_name, i.status AS item_status,
              h.id AS handoff_id, h.handed_at, h.receiver_name, h.notes AS handoff_notes
       FROM claims cl
       JOIN items i ON i.id = cl.item_id
       LEFT JOIN item_handoffs h ON h.claim_id = cl.id
       WHERE cl.claimant_id=? ORDER BY cl.created_at DESC LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    );
    res.json(hasPagination ? { data: rows, page, limit, total: count.total } : rows);
  } catch (error) {
    next(error);
  }
});

router.get('/pending', auth, admin, async (req, res, next) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const { page, limit, offset } = parsePagination(req.query);
    const [[count]] = await pool.execute("SELECT COUNT(*) total FROM claims WHERE status='pending'");
    const [rows] = await pool.execute(
      `SELECT cl.id,cl.item_id,cl.claimant_id,cl.secret_description,cl.evidence_path,cl.status,cl.created_at,
       i.name,i.secret_features,f.name finder_name,u.name claimant_name
       FROM claims cl JOIN items i ON i.id=cl.item_id JOIN users f ON f.id=i.finder_id JOIN users u ON u.id=cl.claimant_id
       WHERE cl.status='pending' ORDER BY cl.created_at LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json(hasPagination?{data:rows,page,limit,total:count.total}:rows);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', auth, async (req, res, next) => {
  try {
    await transaction(async (db) => {
      const [rows] = await db.execute('SELECT * FROM claims WHERE id=? FOR UPDATE', [req.params.id]);
      const claim = rows[0];
      if (!claim) {
        const error = new Error('Claim not found');
        error.status = 404;
        throw error;
      }
      if (claim.claimant_id !== req.user.id) {
        const error = new Error('Kamu tidak punya akses ke data ini');
        error.status = 403;
        throw error;
      }
      if (claim.status !== 'pending') {
        const error = new Error('Only a pending claim can be cancelled');
        error.status = 409;
        throw error;
      }
      await db.execute('DELETE FROM claims WHERE id=?', [req.params.id]);
      const [[stillPending]] = await db.execute(
        "SELECT COUNT(*) total FROM claims WHERE item_id=? AND status='pending'",
        [claim.item_id]
      );
      if (stillPending.total === 0) {
        await db.execute("UPDATE items SET status='found' WHERE id=? AND status='pending_claim'", [claim.item_id]);
      }
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/review', auth, admin, async (req, res, next) => {
  try {
    const { status, admin_note } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status harus disetujui atau ditolak' });
    }
    await transaction(async (db) => {
      const [rows] = await db.execute('SELECT * FROM claims WHERE id=? FOR UPDATE', [req.params.id]);
      const claim = rows[0];
      if (!claim || claim.status !== 'pending') {
        const error = new Error('Pending claim not found');
        error.status = 404;
        throw error;
      }
      const [itemRows] = await db.execute('SELECT id,name,finder_id,received_at FROM items WHERE id=?', [claim.item_id]);
      const item = itemRows[0] || { name: 'Barang', finder_id: null, received_at: null };
      if (status === 'approved' && !item.received_at) { const error = new Error('Barang harus dikonfirmasi sudah diterima admin sebelum klaim disetujui'); error.status = 409; throw error; }

      await db.execute('UPDATE claims SET status=?,admin_id=?,admin_note=?,reviewed_at=NOW() WHERE id=?', [
        status,
        req.user.id,
        admin_note || null,
        req.params.id,
      ]);

      if (status === 'approved') {
        await db.execute(
          "UPDATE claims SET status='rejected',admin_id=?,admin_note='Another claim approved',reviewed_at=NOW() WHERE item_id=? AND id<>? AND status='pending'",
          [req.user.id, claim.item_id, req.params.id]
        );
        await db.execute('UPDATE items SET status=? WHERE id=?', ['claimed', claim.item_id]);

        // Notifikasi ke pemohon klaim (dengan instruksi pengambilan)
        await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
          claim.claimant_id,
          'claim_review',
          'Klaim Disetujui',
          `Klaim approved. Selamat! Klaim kamu untuk barang "${item.name}" (ID #${claim.item_id}) telah DISETUJUI. Silakan ambil di Pos Keamanan Kampus pada jam operasional (08.00 - 16.00 WIB) dengan membawa KTM/KTP asli.`,
        ]);

        // Notifikasi ke penemu barang (Revisi 6 item 3)
        if (item.finder_id) {
          await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
            item.finder_id,
            'claim_update',
            'Klaim Temuan Disetujui',
            `Barang "${item.name}" (ID #${claim.item_id}) yang kamu temukan telah diverifikasi dan disetujui untuk serah terima ke pemiliknya. Terima kasih banyak atas kejujuranmu!`,
          ]);
        }
      } else {
        // Jika ditolak, cek apakah masih ada klaim pending lain
        const [[pendingCount]] = await db.execute(
          "SELECT COUNT(*) total FROM claims WHERE item_id=? AND status='pending'",
          [claim.item_id]
        );
        if (pendingCount.total === 0) {
          await db.execute('UPDATE items SET status=? WHERE id=?', ['found', claim.item_id]);
        }

        // Notifikasi ke pemohon klaim disertai alasan penolakan
        await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
          claim.claimant_id,
          'claim_review',
          'Klaim Ditolak',
          `Claim rejected. Mohon maaf, klaim kamu untuk barang "${item.name}" (ID #${claim.item_id}) belum dapat disetujui.${admin_note ? ` Alasan: ${admin_note}` : ''}`,
        ]);
      }

      await audit(db, {
        actorId: req.user.id,
        action:'review_claim',
        targetType: 'claim',
        targetId: req.params.id,
        oldValue: { status: claim.status },
        newValue: { status, admin_note: admin_note || null },
      });
    });
    res.json({ id: req.params.id, status });
  } catch (error) {
    next(error);
  }
});

export default router;