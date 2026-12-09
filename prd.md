```markdown
# Product Requirements Document (PRD) — Zanfin

## 1. Informasi Umum Proyek
- **Nama Aplikasi:** Zanfin
- **Platform Target:** Android (`.apk` via Cloud EAS Build & Live Preview via Expo Go)
- **Jenis Aplikasi:** Aplikasi Manajemen Keuangan Pribadi & Dompet Multi-Kantong (*Offline-First*)
- **Bahasa Antarmuka:** Bahasa Indonesia (Format mata uang Rupiah / `Rp`)
- **Prinsip Pengembangan:** Ringan tanpa ketergantungan Android Studio/Emulator lokal; seluruh kompilasi native ditangani oleh Expo & EAS Cloud.

---

## 2. Tech Stack & Arsitektur Teknis
- **Framework Utama:** React Native + Expo (Managed Workflow) dengan **TypeScript**
- **Navigasi:** Expo Router (Bottom Tab Navigation + Modal/Bottom Sheet)
- **Styling & Tipografi:** NativeWind (Tailwind CSS untuk React Native) + Font **Plus Jakarta Sans** (`@expo-google-fonts/plus-jakarta-sans`)
- **Ikonografi:** `lucide-react-native` + Aset lokal kustom (`assets/logos/` untuk logo Dana, GoPay, Ovo, ShopeePay, Bank, Tunai, dll.)
- **Penyimpanan Data Lokal (Offline-First):**
  - `expo-sqlite` untuk data relasional (Kantong, Transaksi/Mutasi, Piutang)
  - `@react-native-async-storage/async-storage` untuk status onboarding dan preferensi aplikasi
- **Media & Utilitas Tambahan:** `expo-image-picker` (opsional lampiran foto struk/bukti transaksi)
- **Build & Deployment:**
  - Development Preview: **Expo Go** via Wi-Fi / Tunnel di perangkat fisik Android
  - Production/Installable APK: **EAS Build** (`preview` profile menghasilkan `.apk` langsung dari cloud)

---

## 3. Struktur Folder & Aset Proyek
```text
zanfin/
├── app/                      # Routing layar utama (Expo Router)
│   ├── (tabs)/               # Navigasi tab bawah utama
│   │   ├── index.tsx         # Layar Beranda
│   │   ├── kantong.tsx       # Layar Manajemen Kantong
│   │   ├── mutasi.tsx        # Layar Riwayat Mutasi
│   │   └── piutang.tsx       # Layar Catatan Piutang
│   ├── onboarding.tsx        # Layar sambutan & setup kantong awal
│   └── settings.tsx          # Layar pengaturan aplikasi
├── assets/
│   ├── logos/                # Logo e-wallet & bank (Dana.png, Gopay.png, Ovo.webp, Shopeepay.jpg, dll.)
│   └── fonts/                # Plus Jakarta Sans
├── design_ref/               # Referensi desain UI final (export HTML/mockup acuan)
├── src/
│   ├── components/           # Komponen UI reusable (PocketAvatar, TransactionCard, CatatSheet)
│   ├── db/                   # Skema SQLite, migrasi, dan query helper
│   ├── theme/                # Token warna, spasi, dan tipografi sesuai design_ref
│   └── utils/                # Formatter Rupiah, tanggal Indonesia, kalkulasi saldo
├── prd.md                    # Dokumen spesifikasi utama ini
└── package.json

```

---

## 4. Fitur Utama & Spesifikasi Layar

### 4.1. Onboarding (Setup Awal)

* Tampil hanya saat aplikasi pertama kali dibuka.
* Memandu pengguna membuat kantong pertama (misal: **Tunai**, **Dana**, **GoPay**, **OVO**, **ShopeePay**) beserta saldo awalnya.

### 4.2. Beranda (`index.tsx`)

* **Kartu Total Saldo:** Menampilkan akumulasi saldo dari seluruh kantong aktif dengan opsi sembunyikan/tampilkan nominal (ikon mata).
* **Ringkasan Arus Kas Bulan Ini:** Total Pemasukan vs Total Pengeluaran bulan berjalan.
* **Daftar Kantong Cepat:** *Horizontal scroll* kartu kantong utama lengkap dengan logo masing-masing (`assets/logos/`) dan saldo terkini.
* **Ringkasan Piutang Aktif:** Indikator total uang yang masih dipinjam orang lain.
* **Transaksi Terakhir:** 5 mutasi terbaru dengan tombol *Lihat Semua* menuju tab Mutasi.

### 4.3. Kantong (`kantong.tsx`)

* Manajemen multi-kantong untuk memisahkan pos keuangan dan sumber dana (e-wallet, rekening bank, uang tunai, tabungan).
* **Tambah / Edit Kantong:** Nama kantong, pilihan logo/avatar dari `assets/logos/` (Dana, GoPay, OVO, ShopeePay, dll.) atau ikon bawaan, warna aksen kartu, dan saldo awal.
* **Transfer Antar Kantong:** Memindahkan saldo dari satu kantong ke kantong lain (misal: Top Up Dana dari Rekening/Tunai) tanpa terhitung sebagai pengeluaran baru.

### 4.4. Catat Transaksi (`CatatSheet` — Bottom Sheet / Modal)

* Diakses cepat melalui tombol aksi utama (`+`) di tengah bilah navigasi bawah.
* **3 Mode Transaksi:**
1. **Pengeluaran** (mengurangi saldo kantong terpilih)
2. **Pemasukan** (menambah saldo kantong terpilih)
3. **Transfer** (memindahkan saldo dari Kantong Asal ke Kantong Tujuan)


* **Field Input:** Nominal (`Rp` dengan pemisah ribuan otomatis), Kantong, Kategori (Makan/Jajan, Transportasi, Tagihan, Gaji/Uang Saku, Lainnya), Catatan singkat, Tanggal & Waktu, serta opsi lampiran foto struk.

### 4.5. Mutasi (`mutasi.tsx`)

* Daftar seluruh riwayat transaksi yang dikelompokkan berdasarkan tanggal.
* **Filter & Pencarian:** Filter berdasarkan tipe (Semua, Masuk, Keluar, Transfer), filter per kantong (misal: khusus transaksi GoPay/Dana/OVO/ShopeePay), dan kolom pencarian catatan/kategori.
* **Detail & Hapus Transaksi:** Ketuk transaksi untuk melihat detail atau menghapusnya (menghapus transaksi otomatis mengembalikan saldo kantong terkait).

### 4.6. Piutang (`piutang.tsx`)

* Mencatat uang yang dipinjam teman atau tagihan yang belum dibayarkan ke pengguna.
* **Data Piutang:** Nama peminjam, nominal, kantong sumber dana saat dipinjamkan, tanggal pinjam, estimasi tanggal kembali, dan catatan.
* **Pelunasan (Sebagian / Lunas):** Saat ditandai lunas atau dicicil, pengguna memilih kantong tujuan penerima dana dan saldo kantong tersebut otomatis bertambah.

### 4.7. Pengaturan (`settings.tsx`)

* Kelola daftar kategori pemasukan/pengeluaran.
* Cadangkan / Ekspor data transaksi ke format JSON/CSV.
* Reset seluruh data lokal (dengan konfirmasi ganda).

---

## 5. Model Data Lokal (SQLite)

1. **`pockets` (Kantong):**
* `id`, `name`, `logo_key` (referensi aset logo seperti `dana`, `gopay`, `ovo`, `shopeepay`, `cash`), `color_hex`, `balance`, `created_at`


2. **`transactions` (Mutasi):**
* `id`, `type` (`income` | `expense` | `transfer`), `amount`, `pocket_id`, `target_pocket_id` (nullable, khusus transfer), `category`, `note`, `receipt_uri` (nullable), `transaction_date`, `created_at`


3. **`receivables` (Piutang):**
* `id`, `borrower_name`, `amount`, `paid_amount`, `source_pocket_id`, `due_date`, `status` (`unpaid` | `partial` | `paid`), `note`, `created_at`
