
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { signUser, publicUser } from '../utils/auth.js';
import { auth } from '../middleware/auth.js';
import { normalizePhone, validatePhone } from '../utils/phone.js';

const router = Router();

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

// Mendapatkan data akun yang sedang login
router.get('/me', auth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, name, phone, email, role, is_active, created_at
       FROM users
       WHERE id = ? AND is_active = 1`,
      [req.user.id]
    );

    if (!rows.length) {
      return res.status(401).json({
        error: 'User tidak ditemukan atau akun tidak aktif',
      });
    }

    return res.json({ user: rows[0] });
  } catch (error) {
    return next(error);
  }
});

// Registrasi akun baru menggunakan nama, nomor HP, dan kata sandi
router.post('/register', authLimit, async (req, res, next) => {
  try {
    const { name, password } = req.body;
    const rawPhone = req.body.phone ?? req.body.nomor_hp;
    const rawEmail = req.body.email;

    // Validasi nama
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 120
    ) {
      return res.status(400).json({
        error: 'Nama wajib diisi (maksimal 120 karakter)',
      });
    }

    // Validasi kata sandi
    if (
      typeof password !== 'string' ||
      password.length < 6 ||
      password.length > 128
    ) {
      return res.status(400).json({
        error: 'Kata sandi minimal 6 dan maksimal 128 karakter',
      });
    }

    // Nomor HP wajib untuk form registrasi ini
    if (typeof rawPhone !== 'string' || !rawPhone.trim()) {
      return res.status(400).json({
        error: 'Nomor HP wajib diisi',
      });
    }

    const phoneValidation = validatePhone(rawPhone);

    if (!phoneValidation.valid) {
      return res.status(400).json({
        error: phoneValidation.error,
      });
    }

    const normalizedPhone = phoneValidation.phone;

    // Email opsional, tetapi harus valid jika diberikan
    let normalizedEmail = null;

    if (rawEmail !== undefined && rawEmail !== null && rawEmail !== '') {
      if (typeof rawEmail !== 'string') {
        return res.status(400).json({
          error: 'Format email tidak valid',
        });
      }

      const trimmedEmail = rawEmail.trim();

      if (trimmedEmail) {
        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ||
          trimmedEmail.length > 255
        ) {
          return res.status(400).json({
            error: 'Format email tidak valid',
          });
        }

        normalizedEmail = trimmedEmail.toLowerCase();
      }
    }

    // Pastikan nomor HP belum digunakan
    const [existingPhone] = await pool.execute(
      'SELECT id FROM users WHERE phone = ? LIMIT 1',
      [normalizedPhone]
    );

    if (existingPhone.length > 0) {
      return res.status(409).json({
        error: 'Nomor HP sudah terdaftar. Silakan masuk.',
      });
    }

    // Periksa duplikasi email hanya jika email diberikan
    if (normalizedEmail) {
      const [existingEmail] = await pool.execute(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [normalizedEmail]
      );

      if (existingEmail.length > 0) {
        return res.status(409).json({
          error: 'Email sudah terdaftar. Silakan gunakan email lain.',
        });
      }
    }

    // Hash kata sandi sebelum disimpan
    const passwordHash = await bcrypt.hash(password, 12);
    const cleanName = name.trim();

    // Kolom email boleh NULL untuk akun yang mendaftar dengan nomor HP
    const [result] = await pool.execute(
      `INSERT INTO users (name, phone, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [cleanName, normalizedPhone, normalizedEmail, passwordHash]
    );

    const user = {
      id: result.insertId,
      name: cleanName,
      phone: normalizedPhone,
      email: normalizedEmail,
      role: 'user',
      is_active: 1,
    };

    // Langsung login setelah registrasi berhasil
    const token = signUser(user);

    return res.status(201).json({
      user: publicUser(user),
      token,
      autoLogin: true,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Nomor HP atau email sudah terdaftar',
      });
    }

    return next(error);
  }
});

// Login menggunakan nomor HP atau email akun lama
router.post('/login', authLimit, async (req, res, next) => {
  try {
    const { password } = req.body;
    const rawIdentifier =
      req.body.identifier ?? req.body.phone ?? req.body.email;

    if (
      typeof rawIdentifier !== 'string' ||
      !rawIdentifier.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        error: 'Nomor HP/email dan kata sandi wajib diisi',
      });
    }

    const identifier = rawIdentifier.trim();
    let rows;

    if (identifier.includes('@')) {
      // Login dengan email untuk akun lama
      [rows] = await pool.execute(
        `SELECT *
         FROM users
         WHERE email = ? AND is_active = 1
         LIMIT 1`,
        [identifier.toLowerCase()]
      );
    } else {
      // Login dengan nomor HP
      const normalized = normalizePhone(identifier);
      const searchKey = normalized || identifier;

      [rows] = await pool.execute(
        `SELECT *
         FROM users
         WHERE (phone = ? OR email = ?) AND is_active = 1
         LIMIT 1`,
        [searchKey, identifier.toLowerCase()]
      );
    }

    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        error: 'Nomor HP/email atau kata sandi salah',
      });
    }

    return res.json({
      user: publicUser(user),
      token: signUser(user),
    });
  } catch (error) {
    return next(error);
  }
});

// Mengganti kata sandi
router.patch('/password', auth, async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    if (
      typeof current_password !== 'string' ||
      typeof new_password !== 'string' ||
      new_password.length < 6 ||
      new_password.length > 128
    ) {
      return res.status(400).json({
        error:
          'Kata sandi saat ini dan kata sandi baru (6-128 karakter) wajib diisi',
      });
    }

    const [rows] = await pool.execute(
      `SELECT password_hash
       FROM users
       WHERE id = ? AND is_active = 1`,
      [req.user.id]
    );

    const user = rows[0];

    if (
      !user ||
      !(await bcrypt.compare(current_password, user.password_hash))
    ) {
      return res.status(401).json({
        error: 'Kata sandi saat ini tidak cocok',
      });
    }

    const passwordHash = await bcrypt.hash(new_password, 12);

    await pool.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, req.user.id]
    );

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

// Memperbarui nama dan/atau nomor HP
router.patch('/profile', auth, async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const updates = [];
    const args = [];

    if (name !== undefined) {
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        name.trim().length > 120
      ) {
        return res.status(400).json({
          error: 'Nama tidak valid (1-120 karakter)',
        });
      }

      updates.push('name = ?');
      args.push(name.trim());
    }

    if (phone !== undefined) {
      if (typeof phone !== 'string' || !phone.trim()) {
        return res.status(400).json({
          error: 'Nomor HP wajib diisi',
        });
      }

      const validation = validatePhone(phone);

      if (!validation.valid) {
        return res.status(400).json({
          error: validation.error,
        });
      }

      const [existing] = await pool.execute(
        'SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1',
        [validation.phone, req.user.id]
      );

      if (existing.length > 0) {
        return res.status(409).json({
          error: 'Nomor HP sudah digunakan oleh akun lain',
        });
      }

      updates.push('phone = ?');
      args.push(validation.phone);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        error: 'Tidak ada data yang diubah',
      });
    }

    args.push(req.user.id);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      args
    );

    const [rows] = await pool.execute(
      `SELECT id, name, phone, email, role, is_active, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    return res.json({ user: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
