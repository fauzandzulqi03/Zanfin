# Zanfin

**Zanfin** adalah aplikasi manajemen keuangan pribadi berbasis Android yang dirancang **offline-first** menggunakan React Native, Expo, dan SQLite. Dilengkapi dengan fitur **Perintah Suara (Voice Input)** berbahasa Indonesia untuk mencatat pemasukan, pengeluaran, transfer antar kantong, hingga piutang secara cepat dan akurat tanpa bergantung pada koneksi internet.

---

## Fitur Utama

- **Perintah Suara (Offline Voice Input)**
  - Mencatat transaksi cukup lewat suara dalam bahasa Indonesia sehari-hari.
  - Dilengkapi modal konfirmasi sebelum disimpan untuk memastikan nominal, kategori, dan kantong sudah sesuai.
  - Mendukung pengenalan ucapan lokal (*on-device speech recognition*) dengan normalisasi angka dan kosakata transaksi.
- **Manajemen Kantong (Pocket Allocation)**
  - Pisahkan dana ke berbagai kantong seperti **Tunai**, **E-Wallet** (Dana, GoPay, OVO, ShopeePay), maupun **Rekening Bank**.
  - Mendukung transfer antar kantong, *top up*, dan tarik tunai dengan validasi saldo sumber secara real-time.
- **Pencatatan Piutang Terintegrasi**
  - Catat pinjaman yang diberikan ke orang lain beserta validasi kecukupan saldo otomatis.
  - Kelola pembayaran cicilan maupun pelunasan penuh yang langsung menyinkronkan saldo kantong dan riwayat mutasi.
  - Riwayat pelunasan tersusun otomatis dari transaksi yang paling baru lunas.
- **Mutasi & Riwayat Real-Time**
  - Pantau arus kas masuk dan keluar secara langsung di halaman utama tanpa perlu memuat ulang aplikasi.
- **100% Offline & Backup Lokal**
  - Seluruh data keuangan tersimpan aman di perangkat menggunakan SQLite, lengkap dengan fitur ekspor/impor (*backup & restore*).

---

## Contoh Perintah Suara

| Jenis Transaksi | Contoh Ucapan |
| :--- | :--- |
| **Pengeluaran** | *"Beli makan siang 25 ribu pakai tunai"* |
| **Pemasukan** | *"Terima gaji 3 juta masuk BCA"* |
| **Transfer / Top Up** | *"Top up Dana 100 ribu"* / *"Pindahin 200 ribu dari BCA ke GoPay"* |
| **Tarik Tunai** | *"Tarik tunai GoPay 150 ribu"* |
| **Piutang Baru** | *"Ratu minjam 500 ribu"* / *"Kasbon Budi 100 ribu"* |
| **Pelunasan Piutang** | *"Ratu bayar hutang 250 ribu"* / *"Ratu lunasin utangnya"* |

---

## Teknologi yang Digunakan

- **Framework:** React Native & Expo
- **Bahasa:** TypeScript
- **Database Lokal:** SQLite (`expo-sqlite`)
- **Speech Recognition:** `expo-speech-recognition` (Android Offline Speech Service)

---

## Instalasi di Android

1. Unduh file `.apk` versi terbaru melalui halaman [**Releases**](https://github.com/fauzandzulqi03/Zanfin/releases).
2. Pasang APK di perangkat Android Anda (aktifkan izin instalasi dari sumber tidak dikenal jika diminta).
3. Buka aplikasi dan langsung mulai catat transaksi tanpa perlu membuat akun atau koneksi internet.
