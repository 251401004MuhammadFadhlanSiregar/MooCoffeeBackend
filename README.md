# Backend Admin Moo Coffee

Folder ini berisi aplikasi Node.js untuk dashboard admin di `https://moocoffee.my.id/admin`.

## Isi folder

- `app.js` - titik masuk aplikasi
- `db.js` - koneksi database dan pembuatan tabel
- `routes/auth.js` - login, setup admin pertama, logout, dan sesi
- `routes/pos.js` - kasir, menu, riwayat transaksi, halaman struk
- `routes/printer.js` - halaman Printer & pengaturan struk
- `lib/receiptSettings.js` - baca/simpan data struk (nama kedai, alamat, footer)
- `public/escpos.js` - pembuat struk format ESC/POS (+ pratinjau teks)
- `public/printer.js` - deteksi & kirim data ke printer USB / Bluetooth / Serial
- `views/pages.js` - tampilan HTML sederhana
- `public/admin.css` - gaya tampilan krem/cokelat
- `sql/schema.sql` - skema tabel database

## Variabel .env yang dibutuhkan

Salin `.env.example` menjadi `.env`, lalu isi nilainya:

- `DB_HOST` - biasanya `localhost`
- `DB_USER` - user database backend
- `DB_PASSWORD` - password database backend (jangan dibagikan)
- `DB_NAME` - nama database backend
- `PORT` - port aplikasi (di cPanel biasanya diatur otomatis)
- `NODE_ENV` - `production` di server

Di server, file `.env` asli hanya ada di folder backend di luar `public_html`, izinnya `600`, dan tidak masuk git.

## Menjalankan lokal

1. Install dependensi: `npm install`
2. Buat file `.env` dari `.env.example` dan isi kredensial database lokal.
3. Jalankan: `npm start`
4. Buka `http://localhost:3000/admin`

## Restart dari cPanel

1. Masuk cPanel, cari menu **Setup Node.js App**.
2. Pada aplikasi **Moo Coffee Admin** (URL `moocoffee.my.id/admin`), klik **Restart**.
3. Tunggu sebentar, lalu buka kembali `https://moocoffee.my.id/admin`.

## Cetak struk ke printer thermal

Menu **Printer** (`/admin/printer`) dipakai untuk:

1. Mengisi data struk (nama kedai, alamat, telepon, pesan bawah). Disimpan di tabel `receipt_settings`.
2. Menghubungkan printer. Browser menampilkan jendela pilih perangkat; setelah diizinkan, printer USB/Serial dikenali otomatis.
3. Memilih lebar kertas (58 mm / 80 mm), cetak uji, dan mengaktifkan cetak otomatis setelah checkout.

Jalur sambungan (Chrome atau Edge, wajib HTTPS atau localhost):

- **USB** (WebUSB) - di Windows perlu driver WinUSB (Zadig) untuk printer tersebut.
- **Bluetooth** (Web Bluetooth) - hanya printer BLE.
- **Serial** (Web Serial) - printer Bluetooth klasik yang sudah di-pairing di sistem (jadi port COM) atau USB-serial.

Printer tersambung ke perangkat kasir, jadi pilihan printer dan lebar kertas disimpan di browser perangkat itu (bukan di database). Bila browser tidak mendukung, tombol **Cetak via Browser** di halaman struk tetap bisa dipakai.

## Setup admin pertama

Bila tabel `admin_users` masih kosong, halaman `/admin` menampilkan form **Buat akun admin pertama**. Isi username dan password (minimal 8 karakter) langsung di website. Setelah satu akun dibuat, form setup tidak bisa dipakai lagi dan halaman menampilkan form login biasa.

## Keamanan singkat

- Password admin disimpan sebagai hash bcrypt (cost 12).
- Token sesi acak; di database hanya disimpan hash SHA-256-nya.
- Cookie sesi memakai `httpOnly`, `SameSite=Lax`, dan `Secure` di production.
- Percobaan login dibatasi: maksimal 5 kali gagal per 15 menit per IP/username.
- Semua query database memakai parameter (`?`), bukan gabungan string dari input pengguna.

## Repo GitHub: MooCoffeeBackend

Repo private: https://github.com/251401004MuhammadFadhlanSiregar/MooCoffeeBackend
Teman tim: clone repo ini, kerjakan di branch fitur, push, buat pull request.
Jangan commit file `.env` atau `node_modules/`; keduanya sudah diabaikan `.gitignore`.
Server: di folder backend ini jalankan `git pull`, lalu restart aplikasi Node dari cPanel.
