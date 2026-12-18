import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';
import { upload, validateUploadedFile } from '../middleware/upload.js';
import { analyzeImageWithAi, parseAiData } from '../utils/aiModule.js';
import { env } from '../config/env.js';

const router = Router();
const aiLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });

router.post('/analyze-image', auth, aiLimit, upload.single('photo'), async (req, res, next) => {
  try {
    let imagePath = '';
    let localFile = null;
    if (req.file) {
      await validateUploadedFile(req.file);
      imagePath = req.file.path.replaceAll('\\', '/').replace(/^.*uploads\//, '/uploads/');
      localFile = req.file; // { path: absolute disk path, mimetype }
    } else if (req.body.image_url && typeof req.body.image_url === 'string') {
      imagePath = req.body.image_url.trim();
    } else {
      return res.status(400).json({ error: 'Unggah foto atau sertakan URL gambar' });
    }

    const result = await analyzeImageWithAi({ localFile, imageUrl: localFile ? null : imagePath }, env);

    await pool.execute(
      'INSERT INTO ai_logs(user_id, kind, input_data, output_data) VALUES (?, ?, ?, ?)',
      [req.user.id, 'ai_module', JSON.stringify({ image_path: imagePath }), JSON.stringify(result)]
    );

    res.json({
      status: 'success',
      image_path: imagePath,
      ai_data: result
    });
  } catch (err) {
    next(err);
  }
});

router.post('/parse-data', auth, (req, res, next) => {
  try {
    const aiData = parseAiData(req.body.ai_data);
    res.json({ ai_data: aiData });
  } catch (err) {
    next(err);
  }
});

export default router;
