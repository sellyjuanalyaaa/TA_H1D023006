# Sistem Prediksi Pertumbuhan Penduduk Kabupaten Cilacap

Aplikasi web prediksi pertumbuhan penduduk 24 kecamatan di Kabupaten Cilacap menggunakan metode **ARIMA** dan **Double Exponential Smoothing (DES)**, dibangun dengan **Flask + MySQL** (backend) dan **React + Vite + Tailwind CSS** (frontend).

## Prasyarat

- Python 3.10+
- Node.js 20+ dan npm
- MySQL / XAMPP

## 1. Menjalankan Backend (Flask)

```bash
cd backend

# Buat virtual environment
python -m venv venv

# Aktifkan virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install dependensi
pip install -r requirements.txt
```

Salin file konfigurasi contoh dan sesuaikan kredensial database serta admin:

```bash
cp .env.example .env
```

Isi variabel di `backend/.env`:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=db_prediksi_cilacap
SECRET_KEY=isi-dengan-string-acak
ADMIN_USERNAME=admin
ADMIN_PASSWORD=isi-dengan-password-admin
```

Pastikan layanan MySQL aktif dan database `db_prediksi_cilacap` sudah di-import. Jika ingin mengisi kolom profil narasi 24 kecamatan, jalankan sekali:

```bash
python seed_narasi_kecamatan.py
```

Lalu jalankan server Flask:

```bash
python app.py
```

Backend berjalan di `http://localhost:5000`.

## 2. Menjalankan Frontend (React + Vite)

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173`.

## Halaman Utama

- `/` — Dashboard profil Kabupaten Cilacap, daftar 24 kecamatan (beserta potongan peta, narasi, demografi, history, dan prediksi), serta dinamika kependudukan.
- `/prediksi` — Prediksi pertumbuhan penduduk per kecamatan (ARIMA / DES) 6 semester ke depan.
- `/perbandingan` — Perbandingan akurasi (MAE, RMSE, MAPE) dan hasil forecast ARIMA vs DES.
- `/peta` — Peta interaktif persebaran penduduk & laju pertumbuhan 24 kecamatan.
- `/admin` — Panel admin untuk pengelolaan data (akses langsung via URL).
