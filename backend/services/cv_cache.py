"""
Cache JSON dan pekerja latar belakang (background thread) untuk hasil
Time Series Cross-Validation (evaluasi_cv) per kecamatan.

Kunci cache: str(kecamatan_id)
Validasi kesegaran: SHA-256 dari urutan [(tahun, semester, jumlah_penduduk), ...].
Jika data penduduk kecamatan berubah, tanda tangan berubah sehingga cache otomatis basi.
"""
import hashlib
import json
import os
import threading
from datetime import datetime

from services.prediksi import evaluasi_cv

CACHE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'cache'))
CACHE_PATH = os.path.join(CACHE_DIR, 'evaluasi_cv.json')

_CACHE_LOCK = threading.Lock()
_JOB_LOCK = threading.Lock()

_JOB_STATE = {
    'running': False,
    'target': None,
    'total': 0,
    'selesai': 0,
    'gagal': 0,
    'sedang_diproses': None,
    'mulai': None,
    'selesai_pada': None,
    'pesan': 'Belum ada proses hitung ulang yang dijalankan.',
}


def _ordered_records(records):
    ordered = sorted(records, key=lambda r: (r.tahun, r.semester))
    seen = set()
    for r in ordered:
        key = (r.tahun, r.semester)
        if key in seen:
            raise ValueError(
                f'Periode ganda terdeteksi: Semester {r.semester} Tahun {r.tahun}.'
            )
        seen.add(key)
    return ordered


def compute_signature(records):
    ordered = sorted(records, key=lambda r: (r.tahun, r.semester))
    payload = [(int(r.tahun), int(r.semester), int(r.jumlah_penduduk)) for r in ordered]
    raw = json.dumps(payload, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(raw).hexdigest()


def _read_cache_unlocked():
    if not os.path.exists(CACHE_PATH):
        return {}
    try:
        with open(CACHE_PATH, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _write_cache_unlocked(data):
    os.makedirs(CACHE_DIR, exist_ok=True)
    tmp_path = f'{CACHE_PATH}.{os.getpid()}.{threading.get_ident()}.tmp'
    with open(tmp_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, CACHE_PATH)


def get_cached_cv(kecamatan_id, records):
    """Kembalikan entry cache jika ada dan tanda tangan data cocok; selain itu None."""
    if not records:
        return None
    sig = compute_signature(records)
    with _CACHE_LOCK:
        cache = _read_cache_unlocked()
        entry = cache.get(str(kecamatan_id))
    if not entry or entry.get('signature') != sig:
        return None
    return entry


def compute_and_cache_cv(kecamatan_id, records, h=4, min_latih=10):
    """Hitung evaluasi_cv dari records, simpan ke cache JSON, lalu kembalikan entry-nya."""
    ordered = _ordered_records(records)
    values = [int(r.jumlah_penduduk) for r in ordered]
    hasil = evaluasi_cv(values, h=h, min_latih=min_latih)
    entry = {
        'kecamatan_id': int(kecamatan_id),
        'signature': compute_signature(ordered),
        'jumlah_data': len(values),
        'updated_at': datetime.now().isoformat(timespec='seconds'),
        'hasil': hasil,
    }
    with _CACHE_LOCK:
        cache = _read_cache_unlocked()
        cache[str(kecamatan_id)] = entry
        _write_cache_unlocked(cache)
    return entry


def get_or_compute_cv(kecamatan_id, records, h=4, min_latih=10):
    """Baca dari cache jika masih segar; jika tidak ada/basi, hitung dan simpan."""
    entry = get_cached_cv(kecamatan_id, records)
    if entry is not None:
        return entry
    return compute_and_cache_cv(kecamatan_id, records, h=h, min_latih=min_latih)


def get_job_status():
    with _JOB_LOCK:
        return dict(_JOB_STATE)


def start_recompute_job(app, kecamatan_ids=None):
    """
    Jalankan hitung ulang cache evaluasi_cv di thread latar belakang.
    - kecamatan_ids=None: hitung ulang seluruh kecamatan.
    - kecamatan_ids=[id1, ...]: hitung ulang kecamatan tertentu saja.
    Mengembalikan (started: bool, status: dict).
    """
    with _JOB_LOCK:
        if _JOB_STATE['running']:
            return False, dict(_JOB_STATE)
        _JOB_STATE.update({
            'running': True,
            'target': 'semua' if kecamatan_ids is None else list(kecamatan_ids),
            'total': 0 if kecamatan_ids is None else len(kecamatan_ids),
            'selesai': 0,
            'gagal': 0,
            'sedang_diproses': None,
            'mulai': datetime.now().isoformat(timespec='seconds'),
            'selesai_pada': None,
            'pesan': 'Menghitung ulang evaluasi Time Series Cross-Validation...',
        })
        initial_status = dict(_JOB_STATE)

    def _worker():
        from models.kecamatan import Kecamatan
        from models.data_penduduk import DataPenduduk

        try:
            with app.app_context():
                if kecamatan_ids is None:
                    kec_list = Kecamatan.query.order_by(Kecamatan.id).all()
                else:
                    kec_list = Kecamatan.query.filter(
                        Kecamatan.id.in_(kecamatan_ids)
                    ).order_by(Kecamatan.id).all()

                with _JOB_LOCK:
                    _JOB_STATE['total'] = len(kec_list)

                for kec in kec_list:
                    with _JOB_LOCK:
                        _JOB_STATE['sedang_diproses'] = kec.nama_kecamatan
                    try:
                        records = DataPenduduk.query.filter_by(kecamatan_id=kec.id).all()
                        compute_and_cache_cv(kec.id, records)
                        with _JOB_LOCK:
                            _JOB_STATE['selesai'] += 1
                    except Exception:
                        with _JOB_LOCK:
                            _JOB_STATE['gagal'] += 1

            with _JOB_LOCK:
                _JOB_STATE['running'] = False
                _JOB_STATE['sedang_diproses'] = None
                _JOB_STATE['selesai_pada'] = datetime.now().isoformat(timespec='seconds')
                _JOB_STATE['pesan'] = (
                    f"Selesai menghitung {_JOB_STATE['selesai']}/{_JOB_STATE['total']} kecamatan"
                    + (f" ({_JOB_STATE['gagal']} gagal)." if _JOB_STATE['gagal'] else '.')
                )
        except Exception as e:
            with _JOB_LOCK:
                _JOB_STATE['running'] = False
                _JOB_STATE['sedang_diproses'] = None
                _JOB_STATE['selesai_pada'] = datetime.now().isoformat(timespec='seconds')
                _JOB_STATE['pesan'] = f'Terjadi kesalahan saat menghitung ulang: {e}'

    thread = threading.Thread(target=_worker, daemon=True)
    thread.start()
    return True, initial_status
