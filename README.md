# Aplikasi Jadwal Shift Toko

Aplikasi web sederhana untuk membuat dan menampilkan jadwal shift bulanan karyawan toko.

## Fitur

- **Tampilan publik**: Tabel jadwal bulanan dengan sticky header dan nama karyawan
- **Admin mode**: Login dengan PIN, edit override, kelola pola & karyawan
- **Pola shift**: Siklus 6 hari berulang per karyawan (P/P/P/P/OFF)
- **Override manual**: Perubahan untuk hari tertentu tanpa menggeser pola
- **Perubahan pola**: Versi baru mulai tanggal tertentu
- **Mobile-first design**: Optimalkan untuk penggunaan di HP

## Tech Stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **Styling**: Tailwind CSS
- **Database**: PostgreSQL (Neon)
- **ORM**: Drizzle ORM
- **Authentication**: PIN + cookie session
- **Hosting**: Vercel

## Setup Lokal

### Prasyarat

- Node.js 18+ dan npm
- PostgreSQL database (lokal atau Neon)

### Langkah Setup

1. **Clone atau download proyek**
   ```bash
   git clone <repository-url>
   cd shift-schedule-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Setup environment variables**
   - Copy `.env.example` ke `.env.local`
   ```bash
   cp .env.example .env.local
   ```
   - Isi variabel berikut di `.env.local`:
     ```
     DATABASE_URL=postgresql://username:password@host:port/database
     ADMIN_PIN_HASH= # Hash PIN admin (gunakan bcrypt)
     SESSION_SECRET=your_session_secret_here_at_least_32_characters
     ```

4. **Setup database**
   - Buat database PostgreSQL
   - Update `DATABASE_URL` di `.env.local`
   - Generate dan jalankan migrasi:
   ```bash
   npm run db:generate
   npm run db:push
   ```

5. **Setup PIN admin**
   - Generate hash untuk PIN (contoh: "1234"):
   ```bash
   node -e "const bcrypt = require('bcrypt'); bcrypt.hash('1234', 10).then(console.log)"
   ```
   - Copy hasil hash ke `ADMIN_PIN_HASH` di `.env.local`

6. **Jalankan aplikasi**
   ```bash
   npm run dev
   ```
   - Buka http://localhost:3000

## Deployment ke Vercel

### 1. Setup Neon Database

1. Buat akun di [neon.tech](https://neon.tech)
2. Buat project baru
3. Copy connection string dari dashboard Neon
4. Update `DATABASE_URL` di environment variables Vercel

### 2. Deploy ke Vercel

1. Push code ke GitHub repository
2. Buat project baru di [vercel.com](https://vercel.com)
3. Connect ke GitHub repository
4. Configure environment variables:
   - `DATABASE_URL`: connection string Neon
   - `ADMIN_PIN_HASH`: hash PIN admin
   - `SESSION_SECRET`: secret untuk session cookie
5. Deploy

## Cara Penggunaan

### Untuk Admin (COS)

1. **Login**: Klik "Masuk Admin" di halaman utama, masukkan PIN
2. **Mengatur Pola**:
   - Buka "Atur Pola" dari menu admin
   - Pilih karyawan
   - Isi pola 6 hari (Pagi/Siang/Off)
   - Set tanggal mulai siklus
   - Set tanggal berlaku
3. **Edit Hari**:
   - Klik sel jadwal di mode admin
   - Pilih shift (Pagi/Siang/Off)
   - Tambah catatan opsional
   - Simpan
4. **Hapus Override**: Klik "Kembalikan ke pola" di dialog edit

### Untuk Karyawan (Viewer)

1. **Lihat Jadwal**:
   - Buka link aplikasi di HP
   - Scroll horizontal untuk lihat semua tanggal
   - Kolom nama tetap terlihat saat digeser
   - Hari ini disorot
   - Klik sel dengan catatan untuk lihat detail

## Model Data

### Employees
- `id`, `name`, `sort_order`, `active`

### Patterns (riwayat versi)
- `id`, `employee_id`, `effective_from`, `cycle_start_date`, `pattern[]`

### Overrides
- `id`, `employee_id`, `date`, `shift`, `note`

## Algoritma Penentuan Shift

1. **Cek override** untuk (karyawan, tanggal)
2. **Cek pola** yang berlaku pada tanggal tersebut
3. **Hitung posisi** dalam siklus: `((date - cycle_start_date) mod 6)`
4. **Ambil shift** dari pola di posisi tersebut

## Testing

```bash
# Run shift calculator tests
npm test
```

## Screenshot

![Tampilan Jadwal Shift](screenshot.png)

## Catatan Pengembangan

### Asumsi
- Satu toko, satu admin, satu PIN
- Siklus selalu 6 hari (5 kerja + 1 off)
- Tidak ada penanganan libur nasional khusus
- Tidak ada validasi jumlah minimal orang per shift

### Batasan
- Tidak ada ekspor PDF
- Tidak ada notifikasi WhatsApp
- Tidak ada absensi masuk/pulang

## Kontribusi

1. Fork repository
2. Buat feature branch
3. Commit changes
4. Push ke branch
5. Buat Pull Request

## Lisensi

MIT