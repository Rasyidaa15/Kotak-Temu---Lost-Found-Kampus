USE lost_found;

-- Phase 7: Migrasi autentikasi berbasis Nomor HP (bukan email)
-- 1. Tambah kolom phone (VARCHAR 20, UNIQUE, NULL)
-- 2. Ubah email menjadi NULL (opsional, tetap UNIQUE jika diisi)

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL UNIQUE AFTER email;
ALTER TABLE users MODIFY COLUMN email VARCHAR(190) NULL;
