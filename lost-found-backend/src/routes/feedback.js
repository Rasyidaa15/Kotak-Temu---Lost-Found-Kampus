import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';
import { text } from '../utils/validation.js';
const router=Router();
router.post('/',auth,async(req,res,next)=>{try{const rating=Number(req.body.rating);if(!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({error:'rating must be 1-5'});if(req.body.comment!==undefined&&!text(String(req.body.comment),5000))return res.status(400).json({error:'Komentar tidak valid'});if(req.body.item_id!==undefined&&!/^\d+$/.test(String(req.body.item_id)))return res.status(400).json({error:'item_id must be an integer'});const [r]=await pool.execute('INSERT INTO feedback(user_id,item_id,rating,comment) VALUES(?,?,?,?)',[req.user.id,req.body.item_id||null,rating,req.body.comment?.trim()||null]);res.status(201).json({id:r.insertId,rating})}catch(e){next(e)}});
export default router;
