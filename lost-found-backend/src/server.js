import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'node:url';
import { env, validateEnv } from './config/env.js';
import { pool } from './config/db.js';
import { checkSchema } from './utils/schemaCheck.js';
import { runMigrations } from './utils/migrate.js';
import authRoutes from './routes/auth.js';
import categoryRoutes from './routes/categories.js';
import itemRoutes from './routes/items.js';
import claimRoutes from './routes/claims.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import lostReportRoutes from './routes/lostReports.js';
import chatRoutes from './routes/chat.js';
import feedbackRoutes from './routes/feedback.js';
import aiRoutes from './routes/ai.js';
import {notFound,errorHandler} from './middleware/errors.js';
const app=express();
const root=path.dirname(fileURLToPath(import.meta.url));
app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'}}));
app.use(cors({origin:env.frontendUrl}));
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({extended:true}));
app.use(morgan('combined'));
// Batas global per IP. Foto (/uploads) dan /health tidak dihitung. Atur lewat RATE_LIMIT_MAX di .env.
const globalMax=Number(process.env.RATE_LIMIT_MAX)||(env.nodeEnv==='production'?600:3000);
app.use(rateLimit({windowMs:15*60*1000,max:globalMax,standardHeaders:true,legacyHeaders:false,skip:(req)=>req.path.startsWith('/uploads/')||req.path==='/health',message:{error:'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.'}}));
// Berkas unggahan tidak lagi disajikan sebagai direktori statis terbuka.
// Foto barang/laporan hanya publik setelah disetujui; bukti klaim hanya untuk pemilik/admin.
app.get('/uploads/:filename', async (req, res, next) => {
  try {
    const filename = path.basename(req.params.filename || '');
    if (!filename || filename !== req.params.filename) return res.status(404).end();
    let actor = null;
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
    if (token) { try { actor = jwt.verify(token, env.jwtSecret); } catch {} }
    const relativePath = `/uploads/${filename}`;
    const [items] = await pool.execute('SELECT finder_id AS owner_id, moderation_status FROM items WHERE image_path=? LIMIT 1', [relativePath]);
    const [reports] = await pool.execute('SELECT owner_id, moderation_status FROM lost_reports WHERE image_path=? LIMIT 1', [relativePath]);
    const [claims] = await pool.execute('SELECT claimant_id AS owner_id, moderation_status FROM claims WHERE evidence_path=? LIMIT 1', [relativePath]);
    const record = items[0] ? { ...items[0], kind: 'public' } : reports[0] ? { ...reports[0], kind: 'public' } : claims[0] ? { ...claims[0], kind: 'private' } : null;
    if (!record) return res.status(404).end();
    const isAdmin = actor?.role === 'admin';
    const isOwner = actor && Number(actor.id) === Number(record.owner_id);
    if (record.kind === 'private' && !isAdmin && !isOwner) return res.status(404).end();
    if (record.kind === 'public' && record.moderation_status !== 'approved' && !isAdmin && !isOwner) return res.status(404).end();
    const filePath = path.resolve(root, '../uploads', filename);
    if (!fs.existsSync(filePath)) return res.status(404).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  } catch (error) { next(error); }
});
app.get('/',(req,res)=>res.json({service:'lost-found-api',status:'ok',health:'/health',api:'/api'}));
app.get('/health',async(req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',service:'lost-found-api',database:'ok'})}catch{res.status(503).json({status:'error',service:'lost-found-api',database:'unavailable'})}});
app.use('/api/auth',authRoutes);app.use('/api/categories',categoryRoutes);app.use('/api/items',itemRoutes);app.use('/api/claims',claimRoutes);app.use('/api/notifications',notificationRoutes);app.use('/api/admin',adminRoutes);app.use('/api/lost-reports',lostReportRoutes);app.use('/api/chat',chatRoutes);app.use('/api/feedback',feedbackRoutes);app.use('/api/ai',aiRoutes);
app.use(notFound);app.use(errorHandler);
let server;
async function start(){
  validateEnv();
  if(env.autoMigrate){
    try{await runMigrations(env.db)}catch(error){console.error('[migrate] GAGAL:',error.message)}
  }
  server=app.listen(env.port,()=>{console.log(`API running on http://localhost:${env.port}`);checkSchema()});
}
async function shutdown(){if(!server)process.exit(0);server.close(async()=>{await pool.end();process.exit(0)})}
process.on('SIGTERM',shutdown);
process.on('SIGINT',shutdown);
start();
export default app;