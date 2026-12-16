"""
Unit & integration tests untuk perbaikan bug nomor 1, 4, 5, 6, dan 13.
Menggunakan database SQLite sementara (tidak menyentuh database MySQL asli).
Jalankan dari folder backend/:
    python -m unittest test_bugs.py -v
"""
import io
import os
import tempfile
import threading
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from flask import Flask
from extensions import db
from models.kecamatan import Kecamatan
from models.data_penduduk import DataPenduduk
from routes.admin import admin_bp
from services import cv_cache
from services.split import split_data


class BugFixTestCase(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_path = os.path.join(self.tmpdir.name, 'test.sqlite3')

        self.app = Flask(__name__)
        self.app.config['TESTING'] = True
        self.app.config['SECRET_KEY'] = 'test-secret-only'
        self.app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
        self.app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
        self.app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {
            'connect_args': {'check_same_thread': False}
        }
        db.init_app(self.app)
        self.app.register_blueprint(admin_bp)

        # Arahkan cache ke folder sementara agar tidak menyentuh cache asli
        self._orig_cache_dir = cv_cache.CACHE_DIR
        self._orig_cache_path = cv_cache.CACHE_PATH
        cv_cache.CACHE_DIR = os.path.join(self.tmpdir.name, 'cache')
        cv_cache.CACHE_PATH = os.path.join(cv_cache.CACHE_DIR, 'evaluasi_cv.json')

        with self.app.app_context():
            db.create_all()
            db.session.add_all([
                Kecamatan(id=1, nama_kecamatan='Kedungreja'),
                Kecamatan(id=2, nama_kecamatan='Kesugihan'),
            ])
            db.session.commit()

        self.client = self.app.test_client()
        with self.client.session_transaction() as sess:
            sess['is_admin'] = True

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.engine.dispose()
        cv_cache.CACHE_DIR = self._orig_cache_dir
        cv_cache.CACHE_PATH = self._orig_cache_path
        self.tmpdir.cleanup()

    # ── Bug #1: Validasi & periode ganda pada tambah_data & update_data ───────
    def test_01_tambah_dan_update_validasi_dan_duplikat(self):
        with patch('routes.admin.start_recompute_job'):
            # Input tidak valid harus ditolak 400
            invalid_payloads = [
                {'kecamatan_id': 1, 'semester': 3, 'tahun': 2025, 'jumlah_penduduk': 95000},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 1999, 'jumlah_penduduk': 95000},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 2101, 'jumlah_penduduk': 95000},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 0},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': -10},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 95000.5},
                {'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': '95000.0'},
            ]
            for payload in invalid_payloads:
                res = self.client.post('/api/admin/data-penduduk', json=payload)
                self.assertEqual(res.status_code, 400, f'Harusnya 400 untuk {payload}')

            # Tambah 2 baris valid
            r1 = self.client.post('/api/admin/data-penduduk', json={
                'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 94000
            })
            self.assertEqual(r1.status_code, 201)
            id1 = r1.get_json()['data']['id']

            r2 = self.client.post('/api/admin/data-penduduk', json={
                'kecamatan_id': 1, 'semester': 2, 'tahun': 2025, 'jumlah_penduduk': 94500
            })
            self.assertEqual(r2.status_code, 201)
            id2 = r2.get_json()['data']['id']

            # Duplikat saat POST -> 409
            r_dup = self.client.post('/api/admin/data-penduduk', json={
                'kecamatan_id': 1, 'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 94100
            })
            self.assertEqual(r_dup.status_code, 409)

            # Edit baris sendiri dengan periode sama -> 200
            r_self = self.client.put(f'/api/admin/data-penduduk/{id1}', json={
                'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 94200
            })
            self.assertEqual(r_self.status_code, 200)

            # Edit baris id2 menabrak periode id1 -> 409
            r_edit_dup = self.client.put(f'/api/admin/data-penduduk/{id2}', json={
                'semester': 1, 'tahun': 2025, 'jumlah_penduduk': 94600
            })
            self.assertEqual(r_edit_dup.status_code, 409)

            # Edit dengan nilai tidak valid -> 400
            r_edit_bad = self.client.put(f'/api/admin/data-penduduk/{id2}', json={
                'semester': 4, 'tahun': 2025, 'jumlah_penduduk': 94600
            })
            self.assertEqual(r_edit_bad.status_code, 400)

            r_edit_float = self.client.put(f'/api/admin/data-penduduk/{id2}', json={
                'jumlah_penduduk': 94600.5
            })
            self.assertEqual(r_edit_float.status_code, 400)

    # ── Bug #4: Template CSV hanya baris header tanpa data contoh ─────────────
    def test_04_template_csv_hanya_header(self):
        res = self.client.get('/api/admin/template/data-penduduk-csv')
        self.assertEqual(res.status_code, 200)
        text = res.data.decode('utf-8-sig')
        lines = [ln for ln in text.splitlines() if ln.strip()]
        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0], 'Kecamatan,Semester,Tahun,Jumlah Penduduk,Jenis Data')

    # ── Bug #5: Import CSV jumlah penduduk (polos & ribuan valid, tolak desimal)
    def test_05_import_csv_format_jumlah_penduduk(self):
        csv_content = (
            'Kecamatan,Semester,Tahun,Jumlah Penduduk\n'
            'Kedungreja,1,2026,95200\n'
            'Kesugihan,1,2026,144.500\n'
            'Kedungreja,2,2026,95200.0\n'
            'Kesugihan,2,2026,"95200,5"\n'
        ).encode('utf-8')

        with patch('routes.admin.start_recompute_job'):
            res = self.client.post(
                '/api/admin/import/data-penduduk-csv',
                data={'file': (io.BytesIO(csv_content), 'uji_format.csv')},
                content_type='multipart/form-data',
            )
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body['ditambahkan'], 2)
        self.assertEqual(len(body['gagal']), 2)
        self.assertIn('Baris 4', body['gagal'][0])
        self.assertIn('95200.0', body['gagal'][0])
        self.assertIn('Baris 5', body['gagal'][1])
        self.assertIn('95200,5', body['gagal'][1])

        with self.app.app_context():
            r_k2 = DataPenduduk.query.filter_by(kecamatan_id=2, tahun=2026, semester=1).first()
            self.assertIsNotNone(r_k2)
            self.assertEqual(r_k2.jumlah_penduduk, 144500)

    # ── Bug #6: Tolak deret dengan semester bolong di split_data & _ordered_records
    def test_06_split_dan_cv_cache_tolak_semester_bolong(self):
        # Buat 15 periode berurutan 2018-S1 s.d. 2025-S1, lalu hapus 2020-S2 (indeks 5)
        records = []
        for i in range(15):
            tahun = 2018 + (i // 2)
            semester = (i % 2) + 1
            records.append(SimpleNamespace(tahun=tahun, semester=semester, jumlah_penduduk=50000 + i * 100))

        # Deret lengkap harus lulus
        tr, te = split_data(records)
        self.assertEqual(len(tr), 11)
        self.assertEqual(len(te), 4)
        self.assertEqual(len(cv_cache._ordered_records(records)), 15)

        # Hapus Semester 2 Tahun 2020 -> harus ditolak dengan pesan menyebut periode hilang
        gapped = [r for r in records if not (r.tahun == 2020 and r.semester == 2)]
        with self.assertRaises(ValueError) as ctx_split:
            split_data(gapped)
        self.assertIn('Semester 2 Tahun 2020', str(ctx_split.exception))

        with self.assertRaises(ValueError) as ctx_cache:
            cv_cache._ordered_records(gapped)
        self.assertIn('Semester 2 Tahun 2020', str(ctx_cache.exception))

    # ── Bug #13: Permintaan hitung ulang saat job berjalan harus diantrekan ───
    def test_13_cv_cache_antrean_saat_job_berjalan(self):
        gate = threading.Event()
        started_first = threading.Event()
        processed = []

        def fake_compute(kec_id, records, h=4, min_latih=10):
            processed.append(kec_id)
            if kec_id == 1:
                started_first.set()
                gate.wait(timeout=5)
            return {'kecamatan_id': kec_id}

        with patch.object(cv_cache, 'compute_and_cache_cv', side_effect=fake_compute):
            started1, st1 = cv_cache.start_recompute_job(self.app, [1])
            self.assertTrue(started1)
            self.assertTrue(st1['running'])
            self.assertTrue(started_first.wait(timeout=5), 'Worker pertama tidak mulai tepat waktu')

            # Panggil lagi saat job sedang berjalan -> harus masuk antrean, bukan dibuang
            started2, st2 = cv_cache.start_recompute_job(self.app, [2])
            self.assertFalse(started2)
            self.assertTrue(st2['running'])
            self.assertTrue(st2['queued'])
            self.assertEqual(st2['antrean'], 1)

            gate.set()

            # Tunggu sampai worker menyelesaikan batch pertama + antrean
            deadline = time.time() + 5
            while cv_cache.get_job_status()['running'] and time.time() < deadline:
                time.sleep(0.05)

        final_st = cv_cache.get_job_status()
        self.assertFalse(final_st['running'])
        self.assertFalse(final_st['queued'])
        self.assertEqual(processed, [1, 2])


if __name__ == '__main__':
    unittest.main()
