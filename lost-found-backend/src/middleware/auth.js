import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export function auth(req, res, next) { const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null; if (!token) return res.status(401).json({error:'Silakan masuk terlebih dahulu'}); try { req.user = jwt.verify(token, env.jwtSecret); next(); } catch { return res.status(401).json({error:'Sesi tidak valid atau sudah berakhir, silakan masuk lagi'}); } }
export function admin(req, res, next) { if (req.user?.role !== 'admin') return res.status(403).json({error:'Hanya admin yang boleh mengakses ini'}); next(); }
