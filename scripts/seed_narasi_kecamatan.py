r"""
Migrasi kolom profil & seed data Narasi Kecamatan se-Kabupaten Cilacap Tahun 2025
ke tabel `kecamatan` di database MySQL.

Jalankan sekali dengan:
    .\venv\Scripts\python.exe seed_narasi_kecamatan.py
"""
from sqlalchemy import text
from app import app
from extensions import db
from models.kecamatan import Kecamatan

NEW_COLUMNS = [
    ("kode_wilayah", "VARCHAR(20) NULL"),
    ("penduduk_2025", "INT NULL"),
    ("jumlah_kk", "INT NULL"),
    ("jumlah_desa_kel", "INT NULL"),
    ("tipe_desa_kel", "VARCHAR(20) NULL"),
    ("jumlah_rt", "INT NULL"),
    ("jumlah_rw", "INT NULL"),
    ("alamat_kantor", "VARCHAR(255) NULL"),
    ("daftar_desa", "TEXT NULL"),
    ("narasi_penduduk", "TEXT NULL"),
    ("narasi_pemerintahan", "TEXT NULL"),
]

PROFIL_KECAMATAN = [
    {
        "nama": "Kedungreja",
        "kode_wilayah": "33.1.01",
        "penduduk_2025": 94556,
        "jumlah_kk": 31457,
        "luas_wilayah_km2": 82.01,
        "jumlah_desa_kel": 11,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 480,
        "jumlah_rw": 93,
        "alamat_kantor": "Jalan Raya Kedungreja Nomor 14 Kedungreja",
        "daftar_desa": "Tambakreja, Bumireja, Ciklapa, Kedungreja, Tambaksari, Rejamulya, Sidanegara, Kaliwungu, Jatisari, Bangunreja, Bojongsari",
        "narasi_penduduk": "Penduduk Kecamatan Kedungreja sampai dengan bulan Desember Tahun 2025 adalah 94.556 jiwa dengan jumlah kepala keluarga 31.457 dan luas wilayah 82,01 Km².",
        "narasi_pemerintahan": "Kecamatan Kedungreja terdiri dari 11 Desa dengan jumlah RT sebanyak 480 dan RW sebanyak 93, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Kedungreja yang beralamat di Jalan Raya Kedungreja Nomor 14 Kedungreja.",
    },
    {
        "nama": "Kesugihan",
        "kode_wilayah": "33.1.02",
        "penduduk_2025": 143939,
        "jumlah_kk": 47969,
        "luas_wilayah_km2": 89.10,
        "jumlah_desa_kel": 16,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 690,
        "jumlah_rw": 156,
        "alamat_kantor": "Jalan Raya Kesugihan",
        "daftar_desa": "Menganti, Slarang, Kesugihan, Kalisabuk, Karangandri, Kuripan, Dondong, Planjan, Ciwuni, Karangjengkol, Keleng, Pesanggrahan, Bulupayung, Kuripan Kidul, Jangrana, Kesugihan Kidul",
        "narasi_penduduk": "Penduduk Kecamatan Kesugihan sampai dengan bulan Desember Tahun 2025 adalah 143.939 jiwa dengan jumlah kepala keluarga 47.969 dan luas wilayah 89,10 Km².",
        "narasi_pemerintahan": "Kecamatan Kesugihan terdiri dari 16 Desa dengan jumlah RT sebanyak 690 dan RW sebanyak 156, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Kesugihan yang beralamat di Jalan Raya Kesugihan.",
    },
    {
        "nama": "Adipala",
        "kode_wilayah": "33.1.03",
        "penduduk_2025": 101285,
        "jumlah_kk": 34124,
        "luas_wilayah_km2": 74.65,
        "jumlah_desa_kel": 16,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 515,
        "jumlah_rw": 118,
        "alamat_kantor": "Jalan Raya Adipala Nomor 14 Adipala",
        "daftar_desa": "Welahan Wetan, Glempang Pasir, Pedasong, Karangbenda, Karanganyar, Bunton, Wlahar, Penggalang, Adipala, Adireja Kulon, Adireja Wetan, Adiraja, Doplang, Kalikudi, Karangsari, Gombolharjo",
        "narasi_penduduk": "Penduduk Kecamatan Adipala sampai dengan bulan Desember Tahun 2025 adalah 101.285 jiwa dengan jumlah kepala keluarga 34.124 dan luas wilayah 74,65 Km².",
        "narasi_pemerintahan": "Kecamatan Adipala terdiri dari 16 Desa dengan jumlah RT sebanyak 515 dan RW sebanyak 118, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Adipala yang beralamat di Jalan Raya Adipala Nomor 14 Adipala.",
    },
    {
        "nama": "Binangun",
        "kode_wilayah": "33.1.04",
        "penduduk_2025": 73572,
        "jumlah_kk": 25011,
        "luas_wilayah_km2": 53.73,
        "jumlah_desa_kel": 17,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 363,
        "jumlah_rw": 114,
        "alamat_kantor": "Jalan Jendral Sudirman Nomor 2 Binangun",
        "daftar_desa": "Jati, Kepudang, Jepara Kulon, Widarapayung Kulon, Jepara Wetan, Bangkal, Binangun, Widarapayung Wetan, Alangamba, Pasuruhan, Sidaurip, Pagubugan, Pesawahan, Kemojing, Karangnangka, Sidayu, Pagubugan Kulon",
        "narasi_penduduk": "Penduduk Kecamatan Binangun sampai dengan bulan Desember Tahun 2025 adalah 73.572 jiwa dengan jumlah kepala keluarga 25.011 dan luas wilayah 53,73 Km².",
        "narasi_pemerintahan": "Kecamatan Binangun terdiri dari 17 Desa dengan jumlah RT sebanyak 363 dan RW sebanyak 114, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Binangun yang beralamat di Jalan Jendral Sudirman Nomor 2 Binangun.",
    },
    {
        "nama": "Nusawungu",
        "kode_wilayah": "33.1.05",
        "penduduk_2025": 93034,
        "jumlah_kk": 32104,
        "luas_wilayah_km2": 66.98,
        "jumlah_desa_kel": 17,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 452,
        "jumlah_rw": 119,
        "alamat_kantor": "Jalan Jendral Sudirman Nomor 66 Nusawungu",
        "daftar_desa": "Karangtawang, Karangpakis, Banjarsari, Jetis, Banjareja, Kedungbenda, Klumprit, Karangsembung, Purwodadi, Nusawangkal, Karangputat, Banjarwaru, Danasri Kidul, Nusawungu, Danasri Lor, Danasri, Sikanco",
        "narasi_penduduk": "Penduduk Kecamatan Nusawungu sampai dengan bulan Desember Tahun 2025 adalah 93.034 jiwa dengan jumlah kepala keluarga 32.104 dan luas wilayah 66,98 Km².",
        "narasi_pemerintahan": "Kecamatan Nusawungu terdiri dari 17 Desa dengan jumlah RT sebanyak 452 dan RW sebanyak 119, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Nusawungu yang beralamat di Jalan Jendral Sudirman Nomor 66 Nusawungu.",
    },
    {
        "nama": "Kroya",
        "kode_wilayah": "33.1.06",
        "penduduk_2025": 121821,
        "jumlah_kk": 40655,
        "luas_wilayah_km2": 61.68,
        "jumlah_desa_kel": 17,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 551,
        "jumlah_rw": 111,
        "alamat_kantor": "Jalan Jendral Sudirman Nomor 246 Kroya",
        "daftar_desa": "Sikampuh, Pekuncen, Ayamalas, Pesanggrahan, Kroya, Karangmanggu, Pucung Kidul, Mergawati, Pucung Lor, Bajing, Gentasari, Kedawung, Mujur, Buntu, Karangturi, Bajing Kulon, Mujur Lor",
        "narasi_penduduk": "Penduduk Kecamatan Kroya sampai dengan bulan Desember Tahun 2025 adalah 121.821 jiwa dengan jumlah kepala keluarga 40.655 dan luas wilayah 61,68 Km².",
        "narasi_pemerintahan": "Kecamatan Kroya terdiri dari 17 Desa dengan jumlah RT sebanyak 551 dan RW sebanyak 111, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Kroya yang beralamat di Jalan Jendral Sudirman Nomor 246 Kroya.",
    },
    {
        "nama": "Maos",
        "kode_wilayah": "33.1.07",
        "penduduk_2025": 48763,
        "jumlah_kk": 17058,
        "luas_wilayah_km2": 34.30,
        "jumlah_desa_kel": 10,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 266,
        "jumlah_rw": 66,
        "alamat_kantor": "Jalan Raya Maos Nomor 118 Maos",
        "daftar_desa": "Karangkemiri, Karangrena, Maos Kidul, Maos Lor, Kalijaran, Mernek, Penisihan, Glempang, Karangreja, Klapagada",
        "narasi_penduduk": "Penduduk Kecamatan Maos sampai dengan bulan Desember Tahun 2025 adalah 48.763 jiwa dengan jumlah kepala keluarga 17.058 dan luas wilayah 34,30 Km².",
        "narasi_pemerintahan": "Kecamatan Maos terdiri dari 10 Desa dengan jumlah RT sebanyak 266 dan RW sebanyak 66, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Maos yang beralamat di Jalan Raya Maos Nomor 118 Maos.",
    },
    {
        "nama": "Jeruklegi",
        "kode_wilayah": "33.1.08",
        "penduduk_2025": 82869,
        "jumlah_kk": 27465,
        "luas_wilayah_km2": 99.41,
        "jumlah_desa_kel": 13,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 441,
        "jumlah_rw": 84,
        "alamat_kantor": "Jalan Raya Jeruklegi Nomor 55 Jeruklegi",
        "daftar_desa": "Tritih Wetan, Sumingkir, Jeruklegi Wetan, Brebeg, Jeruklegi Kulon, Cilibang, Mandala, Karangkemiri, Jambusari, Prapagan, Sawangan, Citepus, Tririh Lor",
        "narasi_penduduk": "Penduduk Kecamatan Jeruklegi sampai dengan bulan Desember Tahun 2025 adalah 82.869 jiwa dengan jumlah kepala keluarga 27.465 dan luas wilayah 99,41 Km².",
        "narasi_pemerintahan": "Kecamatan Jeruklegi terdiri dari 13 Desa dengan jumlah RT sebanyak 441 dan RW sebanyak 84, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Jeruklegi yang beralamat di Jalan Raya Jeruklegi Nomor 55 Jeruklegi.",
    },
    {
        "nama": "Kawunganten",
        "kode_wilayah": "33.1.09",
        "penduduk_2025": 91372,
        "jumlah_kk": 30532,
        "luas_wilayah_km2": 138.09,
        "jumlah_desa_kel": 12,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 468,
        "jumlah_rw": 80,
        "alamat_kantor": "Jalan Raya Kawunganten Nomor 196 Kawunganten",
        "daftar_desa": "Grugu, Bringkeng, Ujungmanik, Kubangkangkung, Bojong, Mentasan, Kalijeruk, Kawunganten, Sarwadadi, Kawunganten Lor, Babakan, Sidaurip",
        "narasi_penduduk": "Penduduk Kecamatan Kawunganten sampai dengan bulan Desember Tahun 2025 adalah 91.372 jiwa dengan jumlah kepala keluarga 30.532 dan luas wilayah 138,09 Km².",
        "narasi_pemerintahan": "Kecamatan Kawunganten terdiri dari 12 Desa dengan jumlah RT sebanyak 468 dan RW sebanyak 80, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Kawunganten yang beralamat di Jalan Raya Kawunganten Nomor 196 Kawunganten.",
    },
    {
        "nama": "Gandrungmangu",
        "kode_wilayah": "33.1.10",
        "penduduk_2025": 117529,
        "jumlah_kk": 39638,
        "luas_wilayah_km2": 119.26,
        "jumlah_desa_kel": 14,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 584,
        "jumlah_rw": 88,
        "alamat_kantor": "Jalan Pertiwi Nomor 1 Gandrungmangu",
        "daftar_desa": "Gandrungmangu, Gandrungmanis, Cisumur, Karanganyar, Cinangsi, Karanggitung, Rungkang, Sidaurip, Gintungreja, Layansari, Bulusari, Muktisari, Wringinharjo, Kertajaya",
        "narasi_penduduk": "Penduduk Kecamatan Gandrungmangu sampai dengan bulan Desember Tahun 2025 adalah 117.529 jiwa dengan jumlah kepala keluarga 39.638 dan luas wilayah 119,26 Km².",
        "narasi_pemerintahan": "Kecamatan Gandrungmangu terdiri dari 14 Desa dengan jumlah RT sebanyak 584 dan RW sebanyak 88, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Gandrungmangu yang beralamat di Jalan Pertiwi Nomor 1 Gandrungmangu.",
    },
    {
        "nama": "Sidareja",
        "kode_wilayah": "33.1.11",
        "penduduk_2025": 66162,
        "jumlah_kk": 22298,
        "luas_wilayah_km2": 49.31,
        "jumlah_desa_kel": 10,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 293,
        "jumlah_rw": 54,
        "alamat_kantor": "Jalan Gatot Subroto Nomor 6 Sidareja",
        "daftar_desa": "Tinggarjaya, Sidareja, Sidamulya, Kunci, Karanggedang, Penyarang, Tegalsari, Margasari, Gunungreja, Sudagaran",
        "narasi_penduduk": "Penduduk Kecamatan Sidareja sampai dengan bulan Desember Tahun 2025 adalah 66.162 jiwa dengan jumlah kepala keluarga 22.298 dan luas wilayah 49,31 Km².",
        "narasi_pemerintahan": "Kecamatan Sidareja terdiri dari 10 Desa dengan jumlah RT sebanyak 293 dan RW sebanyak 54, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Sidareja yang beralamat di Jalan Gatot Subroto Nomor 6 Sidareja.",
    },
    {
        "nama": "Karangpucung",
        "kode_wilayah": "33.1.12",
        "penduduk_2025": 84771,
        "jumlah_kk": 29059,
        "luas_wilayah_km2": 124.74,
        "jumlah_desa_kel": 14,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 418,
        "jumlah_rw": 107,
        "alamat_kantor": "Jalan Raya Karangpucung Karangpucung",
        "daftar_desa": "Cidadap, Pengaweran, Gunung Telu, Sindangbarang, Karangpucung, Ciporos, Tayem, Bengbulang, Surusunda, Babakan, Ciruyung, Pamulihan, Tayemtimur, Sidamulya",
        "narasi_penduduk": "Penduduk Kecamatan Karangpucung sampai dengan bulan Desember Tahun 2025 adalah 84.771 jiwa dengan jumlah kepala keluarga 29.059 dan luas wilayah 124,74 Km².",
        "narasi_pemerintahan": "Kecamatan Karangpucung terdiri dari 14 Desa dengan jumlah RT sebanyak 418 dan RW sebanyak 107, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Karangpucung yang beralamat di Jalan Raya Karangpucung Karangpucung.",
    },
    {
        "nama": "Cimanggu",
        "kode_wilayah": "33.1.13",
        "penduduk_2025": 110228,
        "jumlah_kk": 38061,
        "luas_wilayah_km2": 163.35,
        "jumlah_desa_kel": 15,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 446,
        "jumlah_rw": 107,
        "alamat_kantor": "Jalan Raya Cimanggu Nomor 27 Cimanggu",
        "daftar_desa": "Panimbang, Bantarmanggu, Bantarpanjang, Cimanggu, Cilempuyang, Negarajati, Cisalak, Cibalung, Karangsari, Kutabima, Pesahangan, Cijati, Karangreja, Rejodadi, Mandala",
        "narasi_penduduk": "Penduduk Kecamatan Cimanggu sampai dengan bulan Desember Tahun 2025 adalah 110.228 jiwa dengan jumlah kepala keluarga 38.061 dan luas wilayah 163,35 Km².",
        "narasi_pemerintahan": "Kecamatan Cimanggu terdiri dari 15 Desa dengan jumlah RT sebanyak 446 dan RW sebanyak 107, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Cimanggu yang beralamat di Jalan Raya Cimanggu Nomor 27 Cimanggu.",
    },
    {
        "nama": "Majenang",
        "kode_wilayah": "33.1.14",
        "penduduk_2025": 149550,
        "jumlah_kk": 51941,
        "luas_wilayah_km2": 167.60,
        "jumlah_desa_kel": 17,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 781,
        "jumlah_rw": 167,
        "alamat_kantor": "Jalan Diponegoro Nomor 58 Majenang",
        "daftar_desa": "Pahoenjean, Salebu, Cibeunying, Jenang, Sindangsari, Cilopadang, Bener, Boja, Ujungbarang, Pangadengan, Sepatnunggal, Sadabumi, Sadahayu, Mulyadadi, Pandangjaya, Pandangsari, Mulyasari",
        "narasi_penduduk": "Penduduk Kecamatan Majenang sampai dengan bulan Desember Tahun 2025 adalah 149.550 jiwa dengan jumlah kepala keluarga 51.941 dan luas wilayah 167,60 Km².",
        "narasi_pemerintahan": "Kecamatan Majenang terdiri dari 17 Desa dengan jumlah RT sebanyak 781 dan RW sebanyak 167, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Majenang yang beralamat di Jalan Diponegoro Nomor 58 Majenang.",
    },
    {
        "nama": "Wanareja",
        "kode_wilayah": "33.1.15",
        "penduduk_2025": 113037,
        "jumlah_kk": 40859,
        "luas_wilayah_km2": 195.92,
        "jumlah_desa_kel": 16,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 665,
        "jumlah_rw": 182,
        "alamat_kantor": "Jalan Gatot Subroto Nomor 38 Wanareja",
        "daftar_desa": "Tarisi, Bantar, Wanareja, Limbangan, Malabar, Majingklak, Madura, Tambaksari, Palugon, Cigintung, Jambu, Adimulya, Sidamulya, Cilongkrang, Purwasari, Madusari",
        "narasi_penduduk": "Penduduk Kecamatan Wanareja sampai dengan bulan Desember Tahun 2025 adalah 113.037 jiwa dengan jumlah kepala keluarga 40.859 dan luas wilayah 195,92 Km².",
        "narasi_pemerintahan": "Kecamatan Wanareja terdiri dari 16 Desa dengan jumlah RT sebanyak 665 dan RW sebanyak 182, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Wanareja yang beralamat di Jalan Gatot Subroto Nomor 38 Wanareja.",
    },
    {
        "nama": "Dayeuhluhur",
        "kode_wilayah": "33.1.16",
        "penduduk_2025": 51157,
        "jumlah_kk": 20304,
        "luas_wilayah_km2": 191.73,
        "jumlah_desa_kel": 14,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 388,
        "jumlah_rw": 118,
        "alamat_kantor": "Jalan Raya Dayeuhluhur Nomor 17 Dayeuhluhur",
        "daftar_desa": "Panulisan, Mentenggeng, Ciwalen, Dayeuhluhur, Hanum, Datar, Bingkeng, Bolang, Kutaagung, Cijeruk, Cilumping, Sumpinghayu, Panulisan Barat, Panulisan Timur",
        "narasi_penduduk": "Penduduk Kecamatan Dayeuhluhur sampai dengan bulan Desember Tahun 2025 adalah 51.157 jiwa dengan jumlah kepala keluarga 20.304 dan luas wilayah 191,73 Km².",
        "narasi_pemerintahan": "Kecamatan Dayeuhluhur terdiri dari 14 Desa dengan jumlah RT sebanyak 388 dan RW sebanyak 118, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Dayeuhluhur yang beralamat di Jalan Raya Dayeuhluhur Nomor 17 Dayeuhluhur.",
    },
    {
        "nama": "Sampang",
        "kode_wilayah": "33.1.17",
        "penduduk_2025": 45572,
        "jumlah_kk": 15544,
        "luas_wilayah_km2": 28.89,
        "jumlah_desa_kel": 10,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 229,
        "jumlah_rw": 72,
        "alamat_kantor": "Jalan Raya Karangtengah Sampang",
        "daftar_desa": "Karangtengah, Brani, Sampang, Sidasari, Paketingan, Ketanggung, Nusajati, Karangjati, Paberasan, Karangasem",
        "narasi_penduduk": "Penduduk Kecamatan Sampang sampai dengan bulan Desember Tahun 2025 adalah 45.572 jiwa dengan jumlah kepala keluarga 15.544 dan luas wilayah 28,89 Km².",
        "narasi_pemerintahan": "Kecamatan Sampang terdiri dari 10 Desa dengan jumlah RT sebanyak 229 dan RW sebanyak 72, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Sampang yang beralamat di Jalan Raya Karangtengah Sampang.",
    },
    {
        "nama": "Cipari",
        "kode_wilayah": "33.1.18",
        "penduduk_2025": 70218,
        "jumlah_kk": 23837,
        "luas_wilayah_km2": 107.53,
        "jumlah_desa_kel": 11,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 393,
        "jumlah_rw": 54,
        "alamat_kantor": "Jalan Ahmad Yani Nomor 42 Cipari",
        "daftar_desa": "Caruy, Sagaralangu, Pegadingan, Cisuru, Cipari, Serang, Mulyadadi, Mekarsari, Kutasari, Karangreja, Sidasari",
        "narasi_penduduk": "Penduduk Kecamatan Cipari sampai dengan bulan Desember Tahun 2025 adalah 70.218 jiwa dengan jumlah kepala keluarga 23.837 dan luas wilayah 107,53 Km².",
        "narasi_pemerintahan": "Kecamatan Cipari terdiri dari 11 Desa dengan jumlah RT sebanyak 393 dan RW sebanyak 54, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Cipari yang beralamat di Jalan Ahmad Yani Nomor 42 Cipari.",
    },
    {
        "nama": "Patimuan",
        "kode_wilayah": "33.1.19",
        "penduduk_2025": 52920,
        "jumlah_kk": 18728,
        "luas_wilayah_km2": 78.68,
        "jumlah_desa_kel": 7,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 322,
        "jumlah_rw": 79,
        "alamat_kantor": "Jalan Kauman Nomor 10 Patimuan",
        "daftar_desa": "Patimuan, Rawaapu, Sidamukti, Purwodadi, Cinyawang, Bulupayung, Cimrutu",
        "narasi_penduduk": "Penduduk Kecamatan Patimuan sampai dengan bulan Desember Tahun 2025 adalah 52.920 jiwa dengan jumlah kepala keluarga 18.728 dan luas wilayah 78,68 Km².",
        "narasi_pemerintahan": "Kecamatan Patimuan terdiri dari 7 Desa dengan jumlah RT sebanyak 322 dan RW sebanyak 79, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Patimuan yang beralamat di Jalan Kauman Nomor 10 Patimuan.",
    },
    {
        "nama": "Bantarsari",
        "kode_wilayah": "33.1.20",
        "penduduk_2025": 79714,
        "jumlah_kk": 26856,
        "luas_wilayah_km2": 99.49,
        "jumlah_desa_kel": 8,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 414,
        "jumlah_rw": 67,
        "alamat_kantor": "Jalan Raya Bantarsari Nomor 1 Bantarsari",
        "daftar_desa": "Binangun, Bantarsari, Cikedondong, Kedungwadas, Citembong, Kamulyan, Rawajaya, Bulaksari",
        "narasi_penduduk": "Penduduk Kecamatan Bantarsari sampai dengan bulan Desember Tahun 2025 adalah 79.714 jiwa dengan jumlah kepala keluarga 26.856 dan luas wilayah 99,49 Km².",
        "narasi_pemerintahan": "Kecamatan Bantarsari terdiri dari 8 Desa dengan jumlah RT sebanyak 414 dan RW sebanyak 67, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Bantarsari yang beralamat di Jalan Raya Bantarsari Nomor 1 Bantarsari.",
    },
    {
        "nama": "Cilacap Selatan",
        "kode_wilayah": "33.1.21",
        "penduduk_2025": 84867,
        "jumlah_kk": 29192,
        "luas_wilayah_km2": 8.04,
        "jumlah_desa_kel": 5,
        "tipe_desa_kel": "Kelurahan",
        "jumlah_rt": 440,
        "jumlah_rw": 73,
        "alamat_kantor": "Jalan Pramuka Nomor 7 Cilacap",
        "daftar_desa": "Sidakaya, Cilacap, Tambakreja, Tegalkamulyan, Tegalreja",
        "narasi_penduduk": "Penduduk Kecamatan Cilacap Selatan sampai dengan bulan Desember Tahun 2025 adalah 84.867 jiwa dengan jumlah kepala keluarga 29.192 dan luas wilayah 8,04 Km².",
        "narasi_pemerintahan": "Kecamatan Cilacap Selatan terdiri dari 5 Kelurahan dengan jumlah RT sebanyak 440 dan RW sebanyak 73, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Cilacap Selatan yang beralamat di Jalan Pramuka Nomor 7 Cilacap.",
    },
    {
        "nama": "Cilacap Tengah",
        "kode_wilayah": "33.1.22",
        "penduduk_2025": 90424,
        "jumlah_kk": 30907,
        "luas_wilayah_km2": 51.00,
        "jumlah_desa_kel": 5,
        "tipe_desa_kel": "Kelurahan",
        "jumlah_rt": 417,
        "jumlah_rw": 80,
        "alamat_kantor": "Jalan Kalimantan Nomor 32 Cilacap",
        "daftar_desa": "Lomanis, Gunungsimping, Sidanegara, Donan, Kutawaru",
        "narasi_penduduk": "Penduduk Kecamatan Cilacap Tengah sampai dengan bulan Desember Tahun 2025 adalah 90.424 jiwa dengan jumlah kepala keluarga 30.907 dan luas wilayah 51,00 Km².",
        "narasi_pemerintahan": "Kecamatan Cilacap Tengah terdiri dari 5 Kelurahan dengan jumlah RT sebanyak 417 dan RW sebanyak 80, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Cilacap Tengah yang beralamat di Jalan Kalimantan Nomor 32 Cilacap.",
    },
    {
        "nama": "Cilacap Utara",
        "kode_wilayah": "33.1.23",
        "penduduk_2025": 86354,
        "jumlah_kk": 29038,
        "luas_wilayah_km2": 29.72,
        "jumlah_desa_kel": 5,
        "tipe_desa_kel": "Kelurahan",
        "jumlah_rt": 351,
        "jumlah_rw": 70,
        "alamat_kantor": "Jalan Tentara Pelajar Nomor 32 Cilacap",
        "daftar_desa": "Mertasinga, Gumilir, Karangtalun, Tritih Kulon, Kebonmanis",
        "narasi_penduduk": "Penduduk Kecamatan Cilacap Utara sampai dengan bulan Desember Tahun 2025 adalah 86.354 jiwa dengan jumlah kepala keluarga 29.038 dan luas wilayah 29,72 Km².",
        "narasi_pemerintahan": "Kecamatan Cilacap Utara terdiri dari 5 Kelurahan dengan jumlah RT sebanyak 351 dan RW sebanyak 70, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Cilacap Utara yang beralamat di Jalan Tentara Pelajar Nomor 32 Cilacap.",
    },
    {
        "nama": "Kampung Laut",
        "kode_wilayah": "33.1.24",
        "penduduk_2025": 16703,
        "jumlah_kk": 5512,
        "luas_wilayah_km2": 134.07,
        "jumlah_desa_kel": 4,
        "tipe_desa_kel": "Desa",
        "jumlah_rt": 127,
        "jumlah_rw": 39,
        "alamat_kantor": "Jalan Pramuka Nomor 7 Kampung Laut",
        "daftar_desa": "Ujunggagak, Ujungalang, Panikel, Klaces",
        "narasi_penduduk": "Penduduk Kecamatan Kampung Laut sampai dengan bulan Desember Tahun 2025 adalah 16.703 jiwa dengan jumlah kepala keluarga 5.512 dan luas wilayah 134,07 Km².",
        "narasi_pemerintahan": "Kecamatan Kampung Laut terdiri dari 4 Desa dengan jumlah RT sebanyak 127 dan RW sebanyak 39, instansi pelaksanaan dalam urusan kependudukan adalah Kecamatan Kampung Laut yang beralamat di Jalan Pramuka Nomor 7 Kampung Laut.",
    },
]


def run():
    with app.app_context():
        # 1. Pastikan semua kolom baru ada di tabel kecamatan
        existing_cols = {
            row[0]
            for row in db.session.execute(text("SHOW COLUMNS FROM kecamatan")).fetchall()
        }
        for col_name, col_def in NEW_COLUMNS:
            if col_name not in existing_cols:
                db.session.execute(
                    text(f"ALTER TABLE kecamatan ADD COLUMN {col_name} {col_def}")
                )
                print(f"[ALTER] Kolom '{col_name}' ditambahkan.")
        db.session.commit()

        # 2. Seed data profil untuk 24 kecamatan
        updated = 0
        for item in PROFIL_KECAMATAN:
            kec = Kecamatan.query.filter(
                db.func.lower(Kecamatan.nama_kecamatan) == item["nama"].lower()
            ).first()
            if not kec:
                print(f"[SKIP] Kecamatan '{item['nama']}' tidak ditemukan di DB.")
                continue

            kec.kode_wilayah = item["kode_wilayah"]
            kec.penduduk_2025 = item["penduduk_2025"]
            kec.jumlah_kk = item["jumlah_kk"]
            kec.luas_wilayah_km2 = item["luas_wilayah_km2"]
            kec.jumlah_desa_kel = item["jumlah_desa_kel"]
            kec.tipe_desa_kel = item["tipe_desa_kel"]
            kec.jumlah_rt = item["jumlah_rt"]
            kec.jumlah_rw = item["jumlah_rw"]
            kec.alamat_kantor = item["alamat_kantor"]
            kec.daftar_desa = item["daftar_desa"]
            kec.narasi_penduduk = item["narasi_penduduk"]
            kec.narasi_pemerintahan = item["narasi_pemerintahan"]
            updated += 1

        db.session.commit()
        print(f"[DONE] Berhasil memperbarui profil {updated}/24 kecamatan.")


if __name__ == "__main__":
    run()
