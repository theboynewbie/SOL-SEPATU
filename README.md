# SolBersih | Aplikasi Kasir Cuci Sepatu

Aplikasi kasir (POS) dan operasional bisnis cuci sepatu berbasis **Next.js App Router**, **TypeScript**, dan **Tailwind CSS v4**. Dirancang responsif untuk desktop dan mobile, dengan mode gelap/terang dan REST API (`/api/...`) yang siap dikembangkan untuk aplikasi Android (APK).

## Fitur Utama

- **Dashboard**: ringkasan kas terkumpul, sepatu aktif, pelanggan, order siap diambil/terlambat, tren omzet (7/14 hari), distribusi kategori layanan, perbandingan tagihan vs terbayar mingguan, layanan paling laku, dan tabel antrean terbaru.
- **Transaksi Baru (Kasir)**: multi-pasang sepatu per order, pilihan bahan, catatan kondisi awal, upload foto sebelum, add-on, diskon, status bayar (Lunas / DP / Nanti), metode bayar (QRIS / Tunai / Transfer), cetak nota thermal, dan kirim nota ke WhatsApp.
- **Antrean Order**: tampilan Papan (Kanban) dan Daftar, filter status termasuk *Terlambat*, prioritas *Express*, update status progres, dan detail order dengan foto sebelum/sesudah.
- **Pengambilan & Pelunasan**: daftar order *Siap Diambil*, tombol *Lunasi & Serahkan*, link notifikasi WhatsApp, dan cetak nota.
- **Layanan & Harga**: tambah, **edit**, aktif/nonaktifkan, dan hapus layanan atau add-on.
- **Pelanggan**: rekap otomatis dari riwayat transaksi.
- **Pengeluaran**: pencatatan biaya operasional harian.
- **Laporan**: ringkasan kas masuk, pengeluaran, kas bersih, piutang, breakdown metode bayar, dan export CSV.
- **Pengaturan**: nama toko, alamat, nomor WA, catatan kaki struk, template pesan WA, muat ulang data contoh, dan kosongkan data.

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## API Routes

- `GET /api/health`
- `GET /api/orders` & `POST /api/orders`
- `GET / PATCH / DELETE /api/orders/[id]`
- `GET /api/services`

> Catatan: Versi awal menyimpan data contoh di memori server (`src/lib/server-store.ts`) dan `localStorage` browser untuk simulasi preview. Untuk produksi di Vercel, sambungkan ke Postgres (mis. Neon / Supabase dari Vercel Marketplace) dan simpan foto ke Vercel Blob.
