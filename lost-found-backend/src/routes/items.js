import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool, transaction } from '../config/db.js';
import { auth, admin } from '../middleware/auth.js';
import { upload, validateUploadedFile } from '../middleware/upload.js';
import { parseAiData } from '../utils/aiModule.js';
import { createMatches } from '../services/matching.js';
import { parsePagination, isValidDateTime, text } from '../utils/validation.js';
import { audit } from '../utils/audit.js';
import { env } from '../config/env.js';
import { moderateImage, saveModerationResult, moderateText } from '../services/moderation.js';
import fs from 'node:fs/promises';
const router=Router();
const publicFields="i.id,i.name,i.category_id,c.name AS category,i.color,i.found_location,i.found_at,i.public_description,CASE WHEN i.moderation_status='approved' THEN i.image_path ELSE NULL END AS image_path,i.status,i.created_at";
const ownFields=publicFields.replace("CASE WHEN i.moderation_status='approved' THEN i.image_path ELSE NULL END AS image_path","i.image_path AS image_path");
const editableFields = ['name','category_id','color','found_location','found_at','public_description','secret_features'];

function currentUserIdFromRequest(req) {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  if (!token) return null;
  try { return jwt.verify(token, env.jwtSecret).id; } catch { return null; }
}

router.get('/mine/reports',auth,async(req,res,next)=>{try{const [rows]=await pool.execute(`SELECT ${ownFields},i.moderation_status,i.moderation_reason FROM items i JOIN categories c ON c.id=i.category_id WHERE i.finder_id=? ORDER BY i.created_at DESC`,[req.user.id]);res.json(rows)}catch(e){next(e)}});
router.get('/',async(req,res,next)=>{try{const {category_id,color,location,from,to,q}=req.query;if(category_id&&!/^\d+$/.test(String(category_id)))return res.status(400).json({error:'Kategori tidak valid'});if(from&&!isValidDateTime(String(from)))return res.status(400).json({error:'Tanggal awal tidak valid'});if(to&&!isValidDateTime(String(to)))return res.status(400).json({error:'Tanggal akhir tidak valid'});const where=["i.status IN ('found','pending_claim')", "i.moderation_status='approved'"];const args=[];if(category_id){where.push('i.category_id=?');args.push(category_id)}if(color){if(!text(String(color),80))return res.status(400).json({error:'Warna tidak valid'});where.push('i.color LIKE ?');args.push(`%${color}%`)}if(location){if(!text(String(location),255))return res.status(400).json({error:'Lokasi tidak valid'});where.push('i.found_location LIKE ?');args.push(`%${location}%`)}if(q){if(!text(String(q),120))return res.status(400).json({error:'Kata kunci tidak valid'});where.push('(i.name LIKE ? OR i.public_description LIKE ?)');args.push(`%${q}%`,`%${q}%`)}if(from){where.push('i.found_at>=?');args.push(from)}if(to){where.push('i.found_at<=?');args.push(to)}const hasPagination=req.query.page!==undefined||req.query.limit!==undefined;const {page,limit,offset}=parsePagination(req.query);const [[count]]=await pool.execute(`SELECT COUNT(*) total FROM items i WHERE ${where.join(' AND ')}`,args);const [rows]=await pool.execute(`SELECT ${publicFields} FROM items i JOIN categories c ON c.id=i.category_id WHERE ${where.join(' AND ')} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`,[...args,limit,offset]);res.json(hasPagination?{data:rows,page,limit,total:count.total}:rows)}catch(e){next(e)}});

// Endpoint publik (nggak wajib login), tapi kalau ada token valid dikirim,
// kita tempel `is_own: true/false` biar frontend bisa sembunyikan tombol
// "Ajukan klaim" untuk barang laporan sendiri (finder nggak boleh klaim
// barangnya sendiri, itu aturan bisnis di POST /claims). finder_id sendiri
// nggak pernah dikirim mentah ke publik, cuma dipakai buat bandingin di server.
router.get('/:id',async(req,res,next)=>{try{const [rows]=await pool.execute(`SELECT ${publicFields},i.finder_id,i.moderation_status FROM items i JOIN categories c ON c.id=i.category_id WHERE i.id=?`,[req.params.id]);const item=rows[0];if(!item)return res.status(404).json({error:'Barang tidak ditemukan'});const currentUserId=currentUserIdFromRequest(req);const token=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):null;let tokenRole=null;if(token){try{tokenRole=jwt.verify(token,env.jwtSecret).role}catch{}}const is_own=currentUserId!=null&&Number(currentUserId)===Number(item.finder_id);if(item.moderation_status!=='approved'&&!is_own&&tokenRole!=='admin')return res.status(404).json({error:'Barang tidak ditemukan'});delete item.finder_id;if(is_own||tokenRole==='admin'){const [own]=await pool.execute('SELECT image_path FROM items WHERE id=?',[req.params.id]);item.image_path=own[0]?.image_path||null}res.json({...item,is_own,moderation_status:is_own||tokenRole==='admin'?item.moderation_status:undefined})}catch(e){next(e)}});

router.post('/', auth, upload.single('photo'), async (req, res, next) => {
  let moderation = { status: 'approved', score: 1, reason: null };
  try {
    await validateUploadedFile(req.file);
    const { name, category_id, color, found_location, found_at, public_description, secret_features } = req.body;
    if (!name || !category_id || !color || !found_location || !found_at || !public_description || !secret_features) {
      return res.status(400).json({ error: 'Data barang belum lengkap. Periksa nama, kategori, warna, lokasi, waktu, deskripsi, dan ciri khusus.' });
    }
    const textCheck = [name, public_description].map(moderateText).find((r) => r.flagged);
    if (textCheck) moderation = { status: 'flagged', score: 0, reason: textCheck.reason };
    else if (req.file) moderation = await moderateImage({ localFile: req.file }, env);
    // Foto yang ditolak otomatis TIDAK dihapus: disimpan privat (hanya pemilik & admin) agar admin bisa
    // meninjau dan memulihkan bila AI keliru. Admin bisa menghapusnya permanen dari halaman Moderasi.
    const imagePath = req.file
      ? req.file.path.replaceAll('\\', '/').replace(/^.*uploads\//, '/uploads/') : null;
    const aiData = parseAiData(req.body.ai_data || req.body.yolo_data);
    const result = await transaction(async (db) => {
      const [r] = await db.execute(
        'INSERT INTO items (finder_id,category_id,name,color,found_location,found_at,public_description,secret_features,image_path,yolo_data,ai_data,moderation_status,moderation_reason,moderation_score,moderated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())',
        [req.user.id, category_id, name.trim(), color.trim(), found_location.trim(), found_at, public_description.trim(), secret_features.trim(), imagePath, aiData ? JSON.stringify(aiData) : null, aiData ? JSON.stringify(aiData) : null, moderation.status, moderation.reason, moderation.score]
      );
      await db.execute('INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)', [req.user.id, 'ai_module', JSON.stringify({ item_id: r.insertId }), JSON.stringify(aiData || { status: 'not_provided' })]);
      await db.execute('INSERT INTO ai_logs(user_id,kind,input_data,output_data) VALUES(?,?,?,?)', [req.user.id, 'ai_vision', JSON.stringify({ item_id: r.insertId }), JSON.stringify(moderation)]);
      await createMatches(db, { id: r.insertId, category_id, name, color, found_location, found_at, public_description });
      return r.insertId;
    });
    if (moderation.status === 'rejected') {
      await pool.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [req.user.id, 'moderation', 'Foto ditolak', `Foto laporan barang ditolak: ${moderation.reason || 'tidak sesuai ketentuan'}. Laporan tetap tersimpan tanpa foto.`]);
    } else if (moderation.status === 'flagged') {
      await pool.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [req.user.id, 'moderation', 'Foto sedang ditinjau', 'Foto barang sedang menunggu pemeriksaan admin dan belum ditampilkan ke publik.']);
    }
    res.status(201).json({ id: result, status: 'found', ai_data: aiData, yolo_data: aiData, moderation_status: moderation.status, moderation_reason: moderation.reason });
  } catch (e) { next(e); }
});

// Edit laporan sendiri — cuma boleh selama status masih 'found' (belum ada
// yang mengklaim). Kalau sudah 'pending_claim'/'claimed'/'returned', field
// laporan dikunci supaya nggak mengubah histori yang sudah dipakai admin
// untuk verifikasi klaim.
router.patch('/:id',auth,async(req,res,next)=>{try{const [rows]=await pool.execute('SELECT finder_id,status FROM items WHERE id=?',[req.params.id]);const item=rows[0];if(!item)return res.status(404).json({error:'Barang tidak ditemukan'});if(item.finder_id!==req.user.id)return res.status(403).json({error:'Kamu tidak punya akses ke data ini'});if(item.status!=='found')return res.status(409).json({error:`Barang hanya bisa diedit saat statusnya masih "ditemukan"`});const sets=[];const args=[];for(const field of editableFields){if(req.body[field]!==undefined){const value=String(req.body[field]).trim();if(!value)return res.status(400).json({error:`${field} cannot be empty`});sets.push(`${field}=?`);args.push(value)}}if(!sets.length)return res.status(400).json({error:'Tidak ada perubahan'});args.push(req.params.id);await pool.execute(`UPDATE items SET ${sets.join(',')} WHERE id=?`,args);res.json({id:req.params.id,updated:true})}catch(e){next(e)}});

// Hapus laporan sendiri (finder, hanya saat status 'found') atau siapa pun
// oleh admin. Ditolak kalau item sudah pernah punya klaim (histori penting
// buat audit), supaya integritas data klaim/handoff tetap terjaga.
router.delete('/:id',auth,async(req,res,next)=>{try{const [rows]=await pool.execute('SELECT finder_id,status FROM items WHERE id=?',[req.params.id]);const item=rows[0];if(!item)return res.status(404).json({error:'Barang tidak ditemukan'});const isOwner=item.finder_id===req.user.id;if(!isOwner&&req.user.role!=='admin')return res.status(403).json({error:'Kamu tidak punya akses ke data ini'});if(isOwner&&req.user.role!=='admin'&&item.status!=='found')return res.status(409).json({error:`Barang hanya bisa dihapus saat statusnya masih "ditemukan"`});const [[claimCount]]=await pool.execute('SELECT COUNT(*) total FROM claims WHERE item_id=?',[req.params.id]);if(claimCount.total>0)return res.status(409).json({error:'Barang punya riwayat klaim sehingga tidak bisa dihapus'});await pool.execute('DELETE FROM item_matches WHERE item_id=?',[req.params.id]);await pool.execute('DELETE FROM items WHERE id=?',[req.params.id]);if(req.user.role==='admin')await audit(pool,{actorId:req.user.id,action:'delete_item',targetType:'item',targetId:req.params.id,oldValue:{status:item.status},newValue:null});res.status(204).end()}catch(e){next(e)}});

router.patch('/:id/status',auth,admin,async(req,res,next)=>{try{const nextStatus=req.body.status;if(!['found','pending_claim','claimed','returned'].includes(nextStatus))return res.status(400).json({error:'Status tidak valid'});await transaction(async(db)=>{const [rows]=await db.execute('SELECT status FROM items WHERE id=? FOR UPDATE',[req.params.id]);if(!rows[0]){const e=new Error('Barang tidak ditemukan');e.status=404;throw e}const before=rows[0];const allowed={found:['pending_claim'],pending_claim:['found'],claimed:['returned'],returned:[]};if(!allowed[before.status].includes(nextStatus)){const e=new Error('Invalid status transition');e.status=409;throw e}await db.execute('UPDATE items SET status=? WHERE id=?',[nextStatus,req.params.id]);await audit(db,{actorId:req.user.id,action:'update_item_status',targetType:'item',targetId:req.params.id,oldValue:{status:before.status},newValue:{status:nextStatus}})});res.json({id:req.params.id,status:nextStatus})}catch(e){next(e)}});
export default router;