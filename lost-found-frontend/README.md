# Lost & Found — Frontend (React + Vite + Tailwind)

Frontend ini dibuat untuk nyambung langsung ke backend Express/MySQL di
`lost-found-backend`. Semua endpoint di `src/api/*.js` mengikuti persis route
yang ada di `src/routes/*.js` backend.

## Menjalankan

1. Pastikan backend Nandy sudah jalan di `http://localhost:4000` (`npm run dev` di folder backend).
2. Di folder frontend ini:
   ```bash
   npm install
   cp .env.example .env
   npm run dev
   ```
3. Buka `http://localhost:5173`. Backend sudah set `FRONTEND_URL=http://localhost:5173` di CORS, jadi harusnya langsung nyambung tanpa error CORS.
4. Daftar akun lewat halaman Register, lalu kalau mau jadi admin, jalankan di MySQL:
   ```sql
   UPDATE users SET role='admin' WHERE email='emailmu@example.com';
   ```
   Login ulang setelah itu supaya token JWT membawa role admin yang baru.

## Struktur

```
src/
  api/           axios client + satu file per resource (auth, items, claims, categories, notifications, admin)
  context/       AuthContext (login/register/logout + simpan token) & ToastContext
  components/    komponen reusable (ItemCard, StatusBadge, nav, dll)
  pages/
    Landing, Login, Register
    user/        dashboard user: Lapor, Cari, Detail+Klaim, Riwayat, Notifikasi, Profil
    admin/       dashboard admin: Statistik, Verifikasi Klaim, Kelola Barang/Kategori/User
```

## Yang SUDAH tersambung penuh ke backend

- Register & login (JWT disimpan di localStorage, otomatis terpasang di header `Authorization`)
- Lapor barang ditemukan (termasuk upload foto, ciri khusus rahasia)
- Cari barang dengan filter kategori/warna/lokasi/tanggal
- Detail barang + ajukan klaim (dengan bukti pendukung opsional)
- Riwayat: laporan saya & klaim saya
- Notifikasi + tandai dibaca
- Admin: statistik, verifikasi klaim (approve/reject + catatan), kelola kategori, kelola user (ubah role/aktif), ubah status barang manual

## Yang BELUM ada di backend (jangan kaget kalau belum jalan)

Diagram alur sistem menyebut beberapa fitur AI yang **belum ada route-nya**
di `lost-found-backend` saat ini. Di UI, bagian-bagian ini sudah dikasih
komponen `<ComingSoon>` supaya jelas mana yang beneran jalan:

1. **Scan kamera / YOLO auto-fill** di form lapor barang — backend cuma
   terima upload foto biasa (`upload.single('photo')`), belum ada endpoint
   deteksi objek yang mengembalikan nama/kategori/warna otomatis.
2. **AI Chatbot pencarian** di tab cari barang — belum ada route untuk itu,
   yang ada baru filter manual lewat query string `GET /api/items`.
3. **AI Monitoring** di admin (log deteksi YOLO, chat log, feedback) — tabel
   `ai_logs` sudah ada di `database/schema.sql`, tapi belum ada route
   `/api/admin/ai-logs` atau semacamnya untuk membacanya.
4. **Lihat semua barang termasuk yang sudah "claimed"/"returned" di admin** —
   `GET /api/items` sengaja difilter hanya `found` dan `pending_claim` di
   backend (biar publik gak lihat barang yang udah kelar). Kalau admin perlu
   lihat semua status, perlu endpoint terpisah, misalnya
   `GET /api/admin/items` tanpa filter status.

Kalau kamu dan Nandy nambahin endpoint-endpoint di atas, tinggal edit file
terkait di `src/api/` dan ganti `<ComingSoon>` dengan komponen aslinya —
struktur komponennya sudah disiapkan supaya gampang di-swap.

## Desain

Konsepnya "tiket klaim barang hilang di loket" — makanya banyak kartu barang
dibikin seperti tiket sobekan (garis putus-putus + lubang perforasi di CSS,
lihat `.ticket` dan `.ticket-tear` di `src/index.css`). Font judul pakai
Fraunces (serif, kesan "cap stempel"), body pakai Inter.
