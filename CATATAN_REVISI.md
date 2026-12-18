# Catatan Revisi Kotak Temu

## Perubahan yang diterapkan
- Revisi 1: chatbot tetap mencari data barang dari database, memakai hasil publik yang tidak memuat ciri rahasia/ID penemu, mencoba ulang provider, dan memberikan fallback database yang jujur; pencatatan jumlah hasil dan mode tetap aktif.
- Revisi 2: komponen DatePicker reusable sudah digunakan pada pencarian, laporan temuan/kehilangan, edit laporan, dan pengelolaan barang.
- Revisi 3: alur daftar/masuk berbasis nomor HP, helper normalisasi nomor, dukungan transisi login email untuk akun admin lama, dan perubahan kata sandi tersedia. Email lama tetap dipertahankan di database hanya untuk kompatibilitas.
- Revisi 4: riwayat mencakup barang temuan, laporan kehilangan dan kecocokan, serta klaim; filter, status, format tanggal, dan pengeditan laporan tersedia.
- Revisi 5: halaman feedback/admin, statistik laporan kehilangan dan kecocokan, pengelolaan nomor HP dan reset sandi admin, serta validasi unggahan tersedia. Foto tidak disajikan sebagai folder statis terbuka.
- Revisi 6: notifikasi klaim untuk admin, notifikasi hasil klaim/serah terima, polling notifikasi, halaman audit/laporan kehilangan/feedback, penonaktifan akun tanpa menghapus riwayat, dan konfirmasi barang diterima admin sebelum klaim disetujui.
- Revisi 7: moderasi foto untuk laporan temuan, laporan kehilangan, dan bukti klaim; jika provider moderasi tidak tersedia/error, foto ditahan untuk tinjauan admin. Foto yang belum disetujui tidak dikirim sebagai URL publik; admin memiliki endpoint berotorisasi untuk meninjaunya.

## Pengaturan awal
1. Salin `lost-found-backend/.env.example` menjadi `lost-found-backend/.env` dan isi konfigurasi lokal sendiri. File `.env` tidak disertakan dalam ZIP.
2. Buat API key baru melalui Google AI Studio bila key sebelumnya pernah dipakai/terpapar. Isi `CHAT_PROVIDER_API_KEY` dan `AI_MODULE_API_KEY` pada `.env` lokal.
3. Jalankan migrasi database berurutan: `schema.sql`, `phase2-3.sql`, `phase4.sql`, `phase5.sql`, `phase6.sql`, `phase7.sql`, `phase8.sql`.
4. Backend: `npm install`, lalu `npm test` dan `npm run dev`.
5. Frontend: `npm install`, lalu `npm run build` dan `npm run dev`.

## Verifikasi saat paket disiapkan
- Backend: `JWT_SECRET=test-secret-for-tests npm test` — 52/52 test lulus.
- Frontend: 47 file JavaScript/JSX lolos pemeriksaan sintaks.
- Build Vite belum bisa diverifikasi di lingkungan penyusunan paket ini karena `node_modules` dari arsip asal berisi dependensi Rollup khusus Windows, sedangkan lingkungan ini Linux. Paket tidak menyertakan `node_modules`; jalankan `npm install` di mesin tujuan sebelum `npm run build`.

Catatan: tampilan lintas ukuran layar dan integrasi provider AI/database produksi tetap perlu diuji pada lingkungan lokal dengan database dan API key milik pengguna, karena kredensial dan database produksi tidak tersedia untuk pengujian di sini.

## Perbaikan v7
- Migrasi otomatis: `npm run migrate` (atau `AUTO_MIGRATE=true`), dicatat di `schema_migrations`, aman diulang, kompatibel MariaDB/MySQL 8. Ini memperbaiki error 500 `Unknown column received_at / moderation_score`.
- Foto milik pemilik (laporan temuan, laporan kehilangan, bukti klaim) kini bisa dilihat pemilik/admin lewat komponen `SecureImage` (memakai token). Tautan bukti klaim di halaman admin sebelumnya selalu 404.
- `GET /api/lost-reports/:id` sebelumnya terbuka tanpa login; kini hanya pemilik dan admin.
- `MODERATION_MODE=ai|manual|off`; URL "mock" tidak lagi dipakai sebagai endpoint moderasi.
- `env.js`: angka rusak jatuh ke default (tidak NaN), validasi startup, timeout chat default 20 detik.
- Chat hanya memakai mode mock bila `CHAT_PROVIDER_URL=mock` secara eksplisit.
- Pesan error backend diterjemahkan ke Bahasa Indonesia.
- Tes baru: `test/revisi8.test.js` (migrasi, env, moderasi) dan `test/e2e.test.js` (alur lengkap, hanya jalan bila `TEST_DB_NAME` diisi).
