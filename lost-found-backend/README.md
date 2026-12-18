# Lost & Found Backend

Express/MySQL API for lost and found items.

## Run

```bash
npm install
npm run dev
```

Default API: `http://localhost:4000`

Set `.env` from `.env.example`. Keep secrets outside Git.

## Menjalankan migrasi database (WAJIB sebelum pertama kali jalan)
```
npm install
copy .env.example .env      (lalu isi .env)
npm run migrate
npm run dev
```
`npm run migrate` menjalankan `schema.sql`, `phase2-3` sampai `phase8` secara berurutan dan mencatatnya di tabel
`schema_migrations`. Aman dijalankan berulang, tidak menghapus data, dan kompatibel dengan MariaDB (XAMPP) maupun MySQL 8.
Database lama yang dibuat manual dari `schema.sql` dikenali otomatis. Alternatif: `AUTO_MIGRATE=true` di `.env`.
Jika muncul `Unknown column 'received_at'` atau `'moderation_score'`, artinya migrasi belum dijalankan.

## Konfigurasi AI
- Chatbot: isi `CHAT_PROVIDER_URL`, `CHAT_PROVIDER_API_KEY`, `CHAT_MODEL` (kunci dibuat di Google AI Studio). `mock` hanya untuk pengujian.
- Moderasi foto: `MODERATION_MODE=ai|manual|off`. Foto dikirim ke penyedia AI untuk diperiksa. Jika AI mati/ragu, foto ditahan untuk admin (fail closed).
- Admin pertama: daftar lewat aplikasi, lalu jalankan SQL: `UPDATE users SET role='admin' WHERE phone='628xxxxxxxxxx';`

## Pengujian
`npm test` menjalankan semua tes tanpa database. Tes integrasi alur lengkap (`test/e2e.test.js`) hanya jalan bila
`TEST_DB_NAME` diisi dengan database KHUSUS TEST, contoh Windows: `set TEST_DB_NAME=lost_found_test && npm test`.
OTP/WhatsApp untuk verifikasi nomor HP belum ada dan dapat menjadi pengembangan lanjutan.

## Database

Apply initial schema, then phase migrations in order:

```bash
mysql -u root -p lost_found < database/schema.sql
mysql -u root -p lost_found < database/phase2-3.sql
mysql -u root -p lost_found < database/phase4.sql
mysql -u root -p lost_found < database/phase5.sql
mysql -u root -p lost_found < database/phase6.sql
mysql -u root -p lost_found < database/phase7.sql
mysql -u root -p lost_found < database/phase8.sql
```

`phase4.sql` creates `admin_audit_logs`. `phase5.sql` creates `item_handoffs`, `feedback`, and `password_reset_tokens`. `phase6.sql` adds `ai_data` and AI log support. `phase7.sql` adds nomor HP and makes email optional. `phase8.sql` adds moderasi foto dan penanda penerimaan fisik barang. Jalankan migrasi satu kali sesuai urutan; cadangkan database terlebih dahulu.

## Main endpoints

- `GET /health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/categories`
- `GET /api/items`
- `GET /api/items?page=1&limit=20`
- `POST /api/items` with multipart field `photo`
- `POST /api/ai/analyze-image` with multipart field `photo` or JSON `image_url`
- `POST /api/claims` with multipart field `evidence`
- `POST /api/lost-reports` with multipart field `photo`
- `POST /api/chat`
- `PATCH /api/auth/password`
- `POST /api/feedback`
- `GET /api/admin/items`
- `GET /api/admin/audit-logs`
- `GET /api/admin/ai-logs`
- `POST /api/admin/handoffs` with multipart field `evidence`

Use `Authorization: Bearer ***` on protected routes.

## Response contracts

Without pagination parameters, `GET /api/items` keeps returning an array for frontend compatibility.
With `page` or `limit`, response is:

```json
{"data":[],"page":1,"limit":20,"total":0}
```

Statuses:

- Items: `found`, `pending_claim`, `claimed`, `returned`
- Claims: `pending`, `approved`, `rejected`
- Lost reports: `open`, `matched`, `closed`

Public item responses never include `secret_features`. Claim secret data is restricted to the claimant and admin routes.

## Verify

```bash
npm test
```

Current suite covers public field protection, route ordering, matching, AI Module validation, chatbot auth, pagination validation, auth session endpoint, admin endpoints, audit migrations, magic bytes, auth limiter, change password endpoint, handoff endpoint, feedback route, graceful shutdown, and claim business rules.

## Known limits

AI Module connects via external API key (`AI_MODULE_API_KEY`). Chat requires `CHAT_ENABLED=true` plus provider URL, key, and model. Foto yang diunggah dikirim ke penyedia AI vision untuk pemeriksaan; jika moderasi tidak tersedia, foto ditahan untuk pemeriksaan admin (tidak langsung dipublikasikan). Berkas unggahan tidak disajikan sebagai folder statis: foto publik hanya dapat diakses setelah disetujui, sedangkan bukti klaim dilindungi. Gunakan `.env.example` sebagai acuan konfigurasi lokal dan jangan pernah membagikan `.env`. OTP/WhatsApp/SMS belum tersedia; pengembangan lanjutan bisa menambahkan verifikasi nomor melalui layanan yang sesuai.
