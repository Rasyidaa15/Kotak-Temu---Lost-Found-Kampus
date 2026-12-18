USE lost_found;

-- Phase 8: Moderasi Foto & Konten oleh AI (Admin Pemutus) & Status Penerimaan Barang Fisik

-- 1. Tabel items: kolom moderasi dan tanggal penyerahan fisik ke admin
ALTER TABLE items ADD COLUMN IF NOT EXISTS moderation_status ENUM('pending','approved','flagged','rejected') NOT NULL DEFAULT 'approved' AFTER ai_data;
ALTER TABLE items ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(255) NULL AFTER moderation_status;
ALTER TABLE items ADD COLUMN IF NOT EXISTS moderation_score DECIMAL(4,3) NULL AFTER moderation_reason;
ALTER TABLE items ADD COLUMN IF NOT EXISTS moderated_by BIGINT UNSIGNED NULL AFTER moderation_score;
ALTER TABLE items ADD COLUMN IF NOT EXISTS moderated_at DATETIME NULL AFTER moderated_by;
ALTER TABLE items ADD COLUMN IF NOT EXISTS received_at DATETIME NULL AFTER moderated_at;

-- 2. Tabel lost_reports: kolom moderasi foto laporan kehilangan
ALTER TABLE lost_reports ADD COLUMN IF NOT EXISTS moderation_status ENUM('pending','approved','flagged','rejected') NOT NULL DEFAULT 'approved' AFTER image_path;
ALTER TABLE lost_reports ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(255) NULL AFTER moderation_status;
ALTER TABLE lost_reports ADD COLUMN IF NOT EXISTS moderation_score DECIMAL(4,3) NULL AFTER moderation_reason;
ALTER TABLE lost_reports ADD COLUMN IF NOT EXISTS moderated_by BIGINT UNSIGNED NULL AFTER moderation_score;
ALTER TABLE lost_reports ADD COLUMN IF NOT EXISTS moderated_at DATETIME NULL AFTER moderated_by;

-- 3. Tabel claims: kolom moderasi foto bukti kepemilikan
ALTER TABLE claims ADD COLUMN IF NOT EXISTS moderation_status ENUM('pending','approved','flagged','rejected') NOT NULL DEFAULT 'approved' AFTER evidence_path;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(255) NULL AFTER moderation_status;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS moderation_score DECIMAL(4,3) NULL AFTER moderation_reason;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS moderated_by BIGINT UNSIGNED NULL AFTER moderation_score;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS moderated_at DATETIME NULL AFTER moderated_by;

-- Data lama otomatis berstatus 'approved' lewat DEFAULT kolom. Migrasi ini aman dijalankan ulang.
