# RuangPulih — Direktori Layanan & Pelacakan Bantuan Mahasiswa

**RuangPulih** adalah aplikasi web responsif yang berfungsi memusatkan informasi layanan dukungan mahasiswa (akademik, finansial, dan bantuan sosial) serta mempermudah pelacakan alur pengajuan bantuan secara transparan di lingkungan **UIN Sunan Gunung Djati Bandung**.

> **Catatan Batasan Proyek:**
> - RuangPulih bertindak sebagai **media informasi dan alur birokrasi pengajuan bantuan** (pintu masuk informasi terpadu menuju unit layanan resmi kampus).
> - Aplikasi ini **bukan** penyalur dana langsung, **bukan** layanan diagnosis psikologis otomatis, dan **bukan** layanan tanggap darurat (*emergency*).
> - Sistem menerapkan prinsip **minimalisasi data**: pengguna dilarang memasukkan riwayat medis atau detail informasi kesehatan mental ke dalam formulir.

---

## Fitur Utama

### Portal Mahasiswa (Publik — Tanpa Login)
- **Direktori 7 Layanan Kampus:** Pencarian instan dan filter kategori (*Semua*, *Finansial*, *Akademik*, *Bantuan Sosial*) mencakup Bantuan Beasiswa, Bantuan Dana Darurat, Program Bantuan Pendidikan, Konseling Birokrasi, Konsultasi Akademik, Pendampingan Sosial, dan Aksesibilitas Kampus.
- **Informasi Prosedur & Kontak Resmi:** Alur pengajuan terstruktur, dokumen prasyarat, serta kontak resmi Humas & Kemahasiswaan UIN Sunan Gunung Djati Bandung.
- **Pengajuan Bantuan Minimal:** Formulir pengajuan dengan validasi input, persetujuan privasi data, dan pembuatan nomor referensi unik (`RP-2026-XXX`).
- **Pelacakan Status dengan Milestone (`01 — 04`):** Visualisasi progres pengajuan secara *real-time* mulai dari **01 Diajukan** → **02 Diproses** → **03 Diterima / Ditolak** → **04 Selesai**, lengkap dengan tampilan alasan penolakan apabila ajuan ditolak pengelola.
- **Mode Terang & Gelap (*Light / Dark Mode*):** Tombol pengalih tema responsif di navigasi atas dengan penyimpanan preferensi otomatis di browser.

### Dasbor Pengelola (Khusus Admin Terautentikasi)
- **Autentikasi & Proteksi Rute:** Halaman masuk khusus pengelola menggunakan Supabase Auth (`ProtectedRoute`).
- **Ringkasan Statistik:** Pemantauan jumlah layanan aktif, kategori, total ajuan masuk bulan berjalan, dan ajuan menunggu verifikasi.
- **Manajemen Ajuan & Catatan Penolakan:** Pembaruan status berkode warna (`Diajukan`, `Diproses`, `Diterima`, `Ditolak`, `Selesai`), dialog wajib isi/edit alasan penolakan saat status diubah ke `Ditolak`, pratinjau detail formulir pemohon, serta penghapusan data ajuan.
- **Kelola Layanan & Log Audit:** Pengelolaan status aktif/konten direktori layanan serta pencatatan riwayat aktivitas admin (`audit_logs`).

---

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS v4 (Custom Light & Deep Forest Dark Theme)
- **Routing:** React Router DOM
- **Icons:** Lucide React
- **Backend & Database:** Supabase (PostgreSQL, Authentication, Row Level Security)
- **Deployment:** Vercel

---

## Struktur Folder Proyek

```text
ruang-pulih/
├── public/                     # Aset statis publik
├── src/
│   ├── components/             # Komponen UI reusable
│   │   ├── HelpModal.tsx           # Modal panduan & kontak resmi UIN SGD Bandung
│   │   ├── Navbar.tsx              # Header navigasi responsif & toggle Dark Mode
│   │   ├── ProtectedRoute.tsx      # Proteksi halaman khusus Admin
│   │   ├── ServiceCard.tsx         # Kartu tampilan item layanan di direktori
│   │   └── StatusBadge.tsx         # Badge label status pengajuan berkode warna
│   ├── lib/
│   │   └── supabase.ts             # Konfigurasi koneksi client Supabase
│   ├── pages/                  # Halaman utama aplikasi
│   │   ├── admin/                  # Halaman khusus Dasbor Pengelola/Admin
│   │   │   ├── AdminDashboard.tsx      # Statistik, manajemen status, detail & hapus ajuan
│   │   │   ├── AuditLog.tsx            # Catatan riwayat aktivitas admin
│   │   │   └── ManageServices.tsx      # Tambah & edit informasi layanan
│   │   ├── AccessDenied.tsx        # Halaman peringatan akses terbatas (non-admin)
│   │   ├── Home.tsx                # Beranda, pencarian & filter direktori layanan
│   │   ├── Login.tsx               # Halaman masuk pengelola dengan toggle sandi
│   │   ├── RequestForm.tsx         # Formulir pengajuan bantuan minimal
│   │   ├── RequestSuccess.tsx      # Konfirmasi nomor referensi (RP-2026-XXX)
│   │   ├── ServiceDetail.tsx       # Detail layanan, alur resmi & dokumen prasyarat
│   │   └── TrackStatus.tsx         # Pelacakan progres milestone 01–04 & catatan admin
│   ├── types/
│   │   └── database.ts             # Definisi tipe TypeScript & data awal 7 layanan
│   ├── App.tsx                 # Pengaturan rute halaman (React Router)
│   ├── index.css               # Konfigurasi Tailwind CSS & override Dark Mode
│   └── main.tsx                # Entry point aplikasi
├── .env                        # Variabel environment lokal (tidak di-commit)
├── .gitignore                  # Daftar file yang diabaikan Git
├── index.html                  # Dokumen HTML utama & inisialisasi tema
├── package.json                # Daftar dependensi proyek
└── vite.config.ts              # Konfigurasi Vite & Tailwind plugin