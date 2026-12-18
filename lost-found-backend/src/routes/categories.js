import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth, admin } from '../middleware/auth.js';
const router=Router();
router.get('/', async(req,res,next)=>{try{const [rows]=await pool.execute('SELECT id,name FROM categories ORDER BY name');res.json(rows)}catch(e){next(e)}});
router.post('/',auth,admin,async(req,res,next)=>{try{if(!req.body.name?.trim())return res.status(400).json({error:'name required'});const [r]=await pool.execute('INSERT INTO categories(name) VALUES(?)',[req.body.name.trim()]);res.status(201).json({id:r.insertId,name:req.body.name.trim()})}catch(e){next(e)}});
router.patch('/:id',auth,admin,async(req,res,next)=>{try{if(!req.body.name?.trim())return res.status(400).json({error:'name required'});const [existing]=await pool.execute('SELECT id FROM categories WHERE id=?',[req.params.id]);if(!existing[0])return res.status(404).json({error:'Kategori tidak ditemukan'});await pool.execute('UPDATE categories SET name=? WHERE id=?',[req.body.name.trim(),req.params.id]);res.json({id:Number(req.params.id),name:req.body.name.trim()})}catch(e){next(e)}});
router.delete('/:id',auth,admin,async(req,res,next)=>{try{await pool.execute('DELETE FROM categories WHERE id=?',[req.params.id]);res.status(204).end()}catch(e){next(e)}});
export default router;
