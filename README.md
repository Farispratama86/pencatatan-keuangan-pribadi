# CatatUang — Aplikasi Pengelola Keuangan Harian & Budget Bulanan

Aplikasi web pencatat uang keluar, uang masuk, pindah saldo antar-kantong, serta pelacak **budget bulanan** (sisa vs minus) dengan dukungan sinkronisasi **TiDB Cloud** (via Vercel Serverless Functions), penyimpanan struk **Cloudinary**, serta **Mode Demo Portofolio** yang terpisah aman dari data pribadi pemilik.

## Fitur Utama
- **Catat Transaksi Cepat:** Uang Keluar, Uang Masuk, dan Pindah Saldo antar kantong (`Cash`, `QRIS`, `Transfer Bank`) dengan pilihan kategori, quick-amount, dan tanggal/jam 24 jam WIB (mendukung backdate & edit transaksi).
- **Budget Bulanan Dinamis:** Input budget bulanan, otomatis bertambah saat ada uang masuk, menghitung total pengeluaran 1 bulan, menampilkan status **Aman / Hampir Habis / Minus**, serta estimasi limit harian.
- **Tagihan & Transaksi Rutin:** Template biaya/pemasukan rutin bulanan 1-klik.
- **Mode Demo vs Mode Pemilik (`OWNER_PIN`):**
  - Pengunjung publik otomatis masuk ke **Mode Demo** (`localStorage` terpisah, disertai tombol *Isi Data Contoh*), sementara endpoint `/api/transactions` dan `/api/budgets` terkunci (`401 Unauthorized`) sampai pemilik login memakai `OWNER_PIN`.
- **Backup & Sinkronisasi Offline Aman:** Antrean sinkronisasi lokal agar catatan offline tidak tertimpa, plus ekspor/impor backup JSON dan ekspor CSV bulanan.

## Setup Lokal & Deploy ke GitHub / Vercel
1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env`:
   - Isi `DATABASE_URL` dari menu **Connect -> Serverless Driver** di TiDB Cloud (opsional).
   - Isi `OWNER_PIN` dengan PIN/password rahasia Anda agar database pribadi tidak bisa dibuka oleh pengunjung publik.
   - Isi `SESSION_SECRET` dengan string acak panjang (opsional, disarankan di produksi).
3. Jalankan skema SQL di TiDB Cloud:
   - Buka **SQL Editor** di cluster TiDB Cloud Anda, lalu jalankan isi file `schema.sql`.
4. Jalankan secara lokal:
   - Frontend + API Vercel sekaligus: `npx vercel dev`
   - Frontend saja (mode Lokal): `npm run dev`

## Keamanan Upload ke GitHub & Portofolio
- File `.env`, `.env.local`, `.vercel`, `node_modules`, dan `dist` sudah dikecualikan di `.gitignore`. Pastikan `.env` tidak pernah ikut di-commit (`git status` sebelum `git commit`).
- Untuk deployment portofolio publik di Vercel:
  - **Jika hanya untuk demo:** Kosongkan `DATABASE_URL` (app otomatis berjalan di Mode Demo lokal browser pengunjung).
  - **Jika terhubung ke TiDB pribadi Anda:** Wajib atur `OWNER_PIN` (dan `SESSION_SECRET`) di Vercel **Settings -> Environment Variables** agar pengunjung portofolio hanya melihat Mode Demo.
