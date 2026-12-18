import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const uploadDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
});
const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const magicBytes = {
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]]
};

export const upload = multer({storage, limits:{fileSize: env.uploadLimit}, fileFilter: (req,file,cb) => cb(null, allowed.has(file.mimetype))});

export async function validateMagicBytes(filePath, expectedMime) {
  const signatures = magicBytes[expectedMime];
  if (!signatures) return true;
  const handle = await fs.open(filePath, 'r');
  const buffer = Buffer.alloc(12);
  try { await handle.read(buffer, 0, buffer.length, 0); }
  finally { await handle.close(); }
  return signatures.some((signature) => signature.every((byte, i) => buffer[i] === byte));
}

export async function validateUploadedFile(file) {
  if (!file) return;
  if (await validateMagicBytes(file.path, file.mimetype)) return;
  await fs.rm(file.path, {force:true});
  const error = new Error('Invalid file type');
  error.status = 400;
  throw error;
}
