# Portal Pendaftaran Bantuan UKT Yatim (BUKTY) — Dompet Dhuafa × GREAT Edunesia

Portal pendaftaran online, panel seleksi administrasi & wawancara multi-panelis, serta halaman pengumuman resmi program **Bantuan UKT Yatim (BUKTY)** untuk mahasiswa aktif D4/S1 PTN di **13 provinsi target**.

## Arsitektur & Teknologi
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, Lucide Icons, Sentry (`@sentry/browser` opsional)
- **Backend / Edge API:** Cloudflare Pages Functions (`/functions/api/*`)
- **Database:** Cloudflare D1 (`DB`) dengan migrasi berversi (`/migrations`)
- **Object Storage:** Cloudflare R2 (`FILES`) dengan proteksi autentikasi cookie sesi & validasi MIME/magic-byte
- **Shared Domain Engine:** `/shared/buktyScoring.js` (single source of truth untuk frontend & worker)
- **Quality & Testing:** ESLint 9, Vitest (`npm test`), GitHub Actions CI

---

## Persiapan Environment Variables & Secrets

1. **Secrets Backend Cloudflare Pages (`.dev.vars` untuk lokal / Dashboard Cloudflare untuk produksi):**
   Salin `.dev.vars.example` menjadi `.dev.vars`:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
   Variabel yang digunakan:
   - `ADMIN_PASSWORD` *(Wajib)*: Kata sandi login **Admin Utama** pada `#admin`. Endpoint login mengembalikan HTTP `503` jika belum disetel.
   - `SESSION_SECRET` *(Disarankan)*: Secret HMAC-SHA256 untuk menandatangani cookie sesi `HttpOnly` (buat via `openssl rand -hex 32`).
   - `API_INDONESIA_KEY` *(Opsional)*: API key `api.co.id` untuk fitur pencarian perguruan tinggi (`/api/kampus`).
   - `GOOGLE_SHEET_WEBHOOK` *(Opsional)*: URL Google Apps Script Web App untuk sinkronisasi otomatis ke Google Sheets.

2. **Environment Frontend (`.env`, opsional):**
   Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   - `VITE_SENTRY_DSN` *(Opsional)*: DSN Sentry browser untuk pelaporan error produksi.

> **Keamanan:** Jangan pernah meng-commit file `.dev.vars` atau `.env` ke Git. Seluruh preset kandidat & daftar kata sandi default tidak pernah dibundel ke client.

---

## Manajemen Database (Cloudflare D1 Migrations)

Skema database dikelola melalui migrasi berversi di direktori `migrations/` (tanpa runtime `CREATE`/`ALTER TABLE` pada request API):
- `migrations/0001_initial_schema.sql`: Skema baseline tabel `registrations`, `announcements`, `panelists`
- `migrations/0002_indexes_and_security.sql`: Pembersihan indeks duplikat, penambahan indeks `nik`, `nim`, `email`, `(status_seleksi, id DESC)`, dan tabel ternormalisasi `announcement_files`

Jalankan migrasi secara lokal maupun produksi:
```bash
# Lokal (Wrangler D1)
npx wrangler d1 migrations apply bukty-db --local

# Produksi (Cloudflare D1)
npx wrangler d1 migrations apply bukty-db --remote
```

Untuk membuat seed atau mereset akun panelis dengan kata sandi acak yang sudah di-hash PBKDF2-SHA256 (100.000 iterasi):
```bash
# Hasilkan SQL untuk 11 akun panelis dan simpan ke file sementara
node scripts/hash-panelist-passwords.mjs 11 > seed-panelists.sql

# Terapkan ke D1 lokal atau remote (lalu hapus file SQL sementara setelah mencatat kredensialnya)
npx wrangler d1 execute bukty-db --local --file=seed-panelists.sql
# atau untuk produksi:
npx wrangler d1 execute bukty-db --remote --file=seed-panelists.sql
```

Untuk mem-backup database D1 dan berkas R2 secara berkala:
```bash
./scripts/backup-d1.sh bukty-db ./backups
```

---

## Perintah Pengembangan, Pengujian & Build

```bash
# Instal dependensi
npm install

# Menjalankan server pengembangan Vite
npm run dev

# Menjalankan static lint (ESLint pada src/, functions/, shared/)
npm run lint

# Menjalankan seluruh unit & integration tests (Vitest)
npm test

# Build bundel produksi ke dist/
npm run build
```

## Rute Portal
- `/` — Halaman utama informasi, persyaratan 13 dokumen, jadwal seleksi, dan formulir pendaftaran
- `/#pengumuman` — Pengumuman lolos seleksi administrasi (dilindungi gating jadwal di server; `/#bypasspengumuman` membutuhkan sesi cookie Admin)
- `/#pantukhir` — Pengumuman penerima akhir BUKTY dengan pencarian & paginasi server-side (`/#bypasspantukhir` membutuhkan sesi cookie Admin)
- `/#admin` — Portal login & dashboard Admin Utama / Panelis Wawancara
