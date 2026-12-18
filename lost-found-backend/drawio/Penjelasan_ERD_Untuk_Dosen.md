# Penjelasan ERD Database - Aplikasi Lost and Found

Database backend terdiri dari 12 tabel yang saling terintegrasi untuk mendukung fitur pelaporan barang temuan, pencarian, klaim, AI yolo/chat, dan admin audit. 

## 1. Tabel Utama (Core)
- **`users`**: Menyimpan data pengguna (user biasa & admin), autentikasi (password_hash), dan role.
- **`categories`**: Data master kategori barang (Elektronik, Dokumen, dsb.).
- **`items`**: Data barang yang **ditemukan** (Found Items). Memiliki FK ke `users` (finder_id) dan `categories`. Menyimpan deskripsi publik dan fitur rahasia untuk validasi klaim.

## 2. Fitur Klaim Barang & Serah Terima (Claiming)
- **`claims`**: Bukti klaim pengguna terhadap suatu barang. FK ke `items` dan `users` (claimant_id). Status: pending, approved, rejected.
- **`item_handoffs`**: Bukti dokumentasi saat barang fisik diserahkan kepada pemilk sah. Terhubung ke `items`, `claims`, dan `users` (admin_id).

## 3. Fitur Laporan Kehilangan & AI Matching
- **`lost_reports`**: Data barang yang **hilang** dilaporkan pengguna. Terhubung ke `users` (owner) dan `categories`.
- **`item_matches`**: Tabel relasi many-to-many (jembatan) hasil pencocokan sistem antara `items` (barang temuan) dan `lost_reports` (laporan hilang) lengkap dengan skor kemiripan (score).
- **`ai_logs`**: Log interaksi sistem AI (YOLO Image Recognition, Chatbot). Menyimpan request/response JSON untuk riwayat/audit.

## 4. Fitur Pendukung (Utility)
- **`notifications`**: Sistem notifikasi ke user (ex: barang Anda ditemukan, klaim disetujui).
- **`feedback`**: Penilaian & komentar user setelah interaksi (ex: setelah serah terima).
- **`password_reset_tokens`**: Menyimpan token unik untuk fitur lupa password.
- **`admin_audit_logs`**: Mencatat semua tindakan penting yang dilakukan admin (Action Trail) untuk mencegah penyalahgunaan wewenang.

## Relasi (Foreign Keys) Penting:
- **One-to-Many `users` -> `items`**: 1 user (finder) bisa menemukan banyak barang.
- **One-to-Many `users` -> `lost_reports`**: 1 user (owner) bisa melaporkan banyak kehilangan.
- **Many-to-Many `items` <-> `lost_reports`**: Melalui tabel `item_matches`. 1 barang temuan bisa mirip dengan banyak laporan, begitu juga sebaliknya.
- **One-to-Many `items` -> `claims`**: 1 barang bisa diklaim oleh banyak orang (sebelum divalidasi).
- **One-to-One `claims` -> `item_handoffs`**: 1 klaim yang di-approve hanya memiliki 1 bukti serah terima fisik.
