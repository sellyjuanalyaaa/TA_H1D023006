import io
import csv
import re
from functools import wraps
from flask import Blueprint, request, jsonify, session, make_response, current_app
from extensions import db
from services.split import split_data, label_jenis_data
from services.cv_cache import (
    get_cached_cv,
    get_or_compute_cv,
    get_job_status,
    start_recompute_job,
)
from services.analisis import deteksi_outlier_semua, hitung_adf_semua

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


# ─── Decorator: wajib login admin ─────────────────────────────────────────────
def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('is_admin'):
            return jsonify({'error': 'Unauthorized. Silakan login terlebih dahulu.'}), 401
        return f(*args, **kwargs)
    return decorated


def get_models():
    from models.kecamatan import Kecamatan
    from models.data_penduduk import DataPenduduk
    return Kecamatan, DataPenduduk


# ═══════════════════════════════════════════════════════════════════════════════
# DATA PENDUDUK
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/data-penduduk', methods=['GET'])
@admin_required
def get_all_data():
    Kecamatan, DataPenduduk = get_models()
    kecamatan_id = request.args.get('kecamatan_id', type=int)
    query = DataPenduduk.query.order_by(
        DataPenduduk.kecamatan_id, DataPenduduk.tahun, DataPenduduk.semester
    )
    if kecamatan_id:
        query = query.filter_by(kecamatan_id=kecamatan_id)
    data = query.all()
    labels = label_jenis_data(data)
    result = []
    for d in data:
        row = d.to_dict()
        row['jenis_data'] = labels.get(d.id, 'training')
        result.append(row)
    return jsonify({'success': True, 'data': result})


def _parse_int_strict(val):
    if isinstance(val, bool) or val is None:
        raise ValueError
    if isinstance(val, int):
        return val
    if isinstance(val, str):
        s = val.strip()
        if re.fullmatch(r'-?\d+', s):
            return int(s)
    raise ValueError


def _validasi_data_penduduk(semester, tahun, jumlah_penduduk):
    try:
        sem = _parse_int_strict(semester)
        if sem not in (1, 2):
            raise ValueError
    except ValueError:
        return None, 'Semester harus 1 atau 2'

    try:
        thn = _parse_int_strict(tahun)
        if thn < 2000 or thn > 2100:
            raise ValueError
    except ValueError:
        return None, 'Tahun harus bilangan bulat antara 2000 sampai 2100'

    try:
        jp = _parse_int_strict(jumlah_penduduk)
        if jp <= 0:
            raise ValueError
    except ValueError:
        return None, 'Jumlah penduduk harus bilangan bulat > 0'

    return (sem, thn, jp), None


@admin_bp.route('/data-penduduk', methods=['POST'])
@admin_required
def tambah_data():
    Kecamatan, DataPenduduk = get_models()
    body = request.get_json() or {}
    required = ['kecamatan_id', 'semester', 'tahun', 'jumlah_penduduk']
    for field in required:
        if field not in body:
            return jsonify({'error': f'Field {field} wajib diisi'}), 400

    try:
        kec_id = _parse_int_strict(body['kecamatan_id'])
    except ValueError:
        return jsonify({'error': 'kecamatan_id tidak valid'}), 400

    parsed, err = _validasi_data_penduduk(
        body['semester'], body['tahun'], body['jumlah_penduduk']
    )
    if err:
        return jsonify({'error': err}), 400
    semester, tahun, jumlah_penduduk = parsed

    existing = DataPenduduk.query.filter_by(
        kecamatan_id=kec_id,
        semester=semester,
        tahun=tahun
    ).first()
    if existing:
        return jsonify({'error': 'Data untuk kecamatan, semester, dan tahun tersebut sudah ada'}), 409

    kec = Kecamatan.query.get(kec_id)
    baru = DataPenduduk(
        kecamatan_id=kec_id,
        nama_kecamatan=kec.nama_kecamatan if kec else None,
        periode=f"sem{semester}-{tahun}",
        semester=semester,
        tahun=tahun,
        jumlah_penduduk=jumlah_penduduk,
        jenis_data='testing',
    )
    db.session.add(baru)
    db.session.commit()
    start_recompute_job(current_app._get_current_object(), [baru.kecamatan_id])
    return jsonify({'success': True, 'message': 'Data berhasil ditambahkan', 'data': baru.to_dict()}), 201


@admin_bp.route('/data-penduduk/<int:id>', methods=['PUT'])
@admin_required
def update_data(id):
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    body = request.get_json() or {}

    semester_raw = body['semester'] if 'semester' in body else record.semester
    tahun_raw = body['tahun'] if 'tahun' in body else record.tahun
    jp_raw = body['jumlah_penduduk'] if 'jumlah_penduduk' in body else record.jumlah_penduduk

    parsed, err = _validasi_data_penduduk(semester_raw, tahun_raw, jp_raw)
    if err:
        return jsonify({'error': err}), 400
    semester, tahun, jumlah_penduduk = parsed

    duplicate = DataPenduduk.query.filter(
        DataPenduduk.kecamatan_id == record.kecamatan_id,
        DataPenduduk.semester == semester,
        DataPenduduk.tahun == tahun,
        DataPenduduk.id != record.id,
    ).first()
    if duplicate:
        return jsonify({'error': 'Data untuk kecamatan, semester, dan tahun tersebut sudah ada'}), 409

    record.semester = semester
    record.tahun = tahun
    record.jumlah_penduduk = jumlah_penduduk
    record.periode = f"sem{record.semester}-{record.tahun}"
    db.session.commit()
    start_recompute_job(current_app._get_current_object(), [record.kecamatan_id])
    return jsonify({'success': True, 'message': 'Data berhasil diperbarui', 'data': record.to_dict()})


@admin_bp.route('/data-penduduk/<int:id>', methods=['DELETE'])
@admin_required
def hapus_data(id):
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    kec_id = record.kecamatan_id
    db.session.delete(record)
    db.session.commit()
    start_recompute_job(current_app._get_current_object(), [kec_id])
    return jsonify({'success': True, 'message': 'Data berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# DINAMIKA KEPENDUDUKAN
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/dinamika', methods=['GET'])
@admin_required
def get_all_dinamika():
    from models.dinamika_kependudukan import DinamikaKependudukan
    kecamatan_id = request.args.get('kecamatan_id', type=int)
    query = DinamikaKependudukan.query.order_by(
        DinamikaKependudukan.kecamatan_id, DinamikaKependudukan.tahun
    )
    if kecamatan_id:
        query = query.filter_by(kecamatan_id=kecamatan_id)
    data = query.all()
    return jsonify({'success': True, 'data': [d.to_dict() for d in data]})


@admin_bp.route('/dinamika', methods=['POST'])
@admin_required
def tambah_dinamika():
    from models.dinamika_kependudukan import DinamikaKependudukan
    body = request.get_json()
    if not body.get('kecamatan_id') or not body.get('tahun'):
        return jsonify({'error': 'kecamatan_id dan tahun wajib diisi'}), 400

    existing = DinamikaKependudukan.query.filter_by(
        kecamatan_id=body['kecamatan_id'], tahun=body['tahun']
    ).first()
    if existing:
        return jsonify({'error': 'Data dinamika untuk kecamatan dan tahun ini sudah ada'}), 409

    baru = DinamikaKependudukan(
        kecamatan_id=body['kecamatan_id'],
        tahun=body['tahun'],
        kelahiran=body.get('kelahiran', 0),
        kematian=body.get('kematian', 0),
        migrasi_masuk=body.get('migrasi_masuk', 0),
        migrasi_keluar=body.get('migrasi_keluar', 0),
    )
    db.session.add(baru)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data dinamika berhasil ditambahkan', 'data': baru.to_dict()}), 201


@admin_bp.route('/dinamika/<int:id>', methods=['PUT'])
@admin_required
def update_dinamika(id):
    from models.dinamika_kependudukan import DinamikaKependudukan
    record = DinamikaKependudukan.query.get_or_404(id)
    body = request.get_json()
    for field in ['kelahiran', 'kematian', 'migrasi_masuk', 'migrasi_keluar', 'tahun']:
        if field in body:
            setattr(record, field, body[field])
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data dinamika berhasil diperbarui', 'data': record.to_dict()})


@admin_bp.route('/dinamika/<int:id>', methods=['DELETE'])
@admin_required
def hapus_dinamika(id):
    from models.dinamika_kependudukan import DinamikaKependudukan
    record = DinamikaKependudukan.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data dinamika berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# KOMPOSISI AGAMA
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/agama', methods=['GET'])
@admin_required
def get_all_agama():
    from models.komposisi_agama import KomposisiAgama
    data = KomposisiAgama.query.order_by(KomposisiAgama.kecamatan_id).all()
    result = []
    for d in data:
        row = d.to_dict()
        row['id'] = d.id
        result.append(row)
    return jsonify({'success': True, 'data': result})


@admin_bp.route('/agama', methods=['POST'])
@admin_required
def tambah_agama():
    from models.komposisi_agama import KomposisiAgama
    body = request.get_json()
    if not body.get('kecamatan_id'):
        return jsonify({'error': 'kecamatan_id wajib diisi'}), 400

    existing = KomposisiAgama.query.filter_by(kecamatan_id=body['kecamatan_id']).first()
    if existing:
        return jsonify({'error': 'Data agama untuk kecamatan ini sudah ada. Gunakan Edit.'}), 409

    baru = KomposisiAgama(
        kecamatan_id=body['kecamatan_id'],
        islam=body.get('islam', 0),
        kristen=body.get('kristen', 0),
        katolik=body.get('katolik', 0),
        hindu=body.get('hindu', 0),
        budha=body.get('budha', 0),
        khonghucu=body.get('khonghucu', 0),
        kepercayaan=body.get('kepercayaan', 0),
        total=body.get('total', 0),
    )
    db.session.add(baru)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data agama berhasil ditambahkan'}), 201


@admin_bp.route('/agama/<int:id>', methods=['PUT'])
@admin_required
def update_agama(id):
    from models.komposisi_agama import KomposisiAgama
    record = KomposisiAgama.query.get_or_404(id)
    body = request.get_json()
    for field in ['islam', 'kristen', 'katolik', 'hindu', 'budha', 'khonghucu', 'kepercayaan', 'total']:
        if field in body:
            setattr(record, field, body[field])
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data agama berhasil diperbarui'})


@admin_bp.route('/agama/<int:id>', methods=['DELETE'])
@admin_required
def hapus_agama(id):
    from models.komposisi_agama import KomposisiAgama
    record = KomposisiAgama.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data agama berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# DEMOGRAFIS USIA
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/usia', methods=['GET'])
@admin_required
def get_all_usia():
    from models.demografis_usia import DemografisUsia
    data = DemografisUsia.query.order_by(DemografisUsia.kecamatan_id).all()
    result = []
    for d in data:
        row = d.to_dict()
        row['id'] = d.id
        result.append(row)
    return jsonify({'success': True, 'data': result})


@admin_bp.route('/usia', methods=['POST'])
@admin_required
def tambah_usia():
    from models.demografis_usia import DemografisUsia
    body = request.get_json()
    if not body.get('kecamatan_id'):
        return jsonify({'error': 'kecamatan_id wajib diisi'}), 400

    existing = DemografisUsia.query.filter_by(kecamatan_id=body['kecamatan_id']).first()
    if existing:
        return jsonify({'error': 'Data usia untuk kecamatan ini sudah ada. Gunakan Edit.'}), 409

    baru = DemografisUsia(
        kecamatan_id=body['kecamatan_id'],
        usia_muda=body.get('usia_muda', 0),
        usia_produktif=body.get('usia_produktif', 0),
        usia_lansia=body.get('usia_lansia', 0),
        total=body.get('total', 0),
        jenis_kelamin_l=body.get('jenis_kelamin_l', 0),
        jenis_kelamin_p=body.get('jenis_kelamin_p', 0),
    )
    db.session.add(baru)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data demografis usia berhasil ditambahkan'}), 201


@admin_bp.route('/usia/<int:id>', methods=['PUT'])
@admin_required
def update_usia(id):
    from models.demografis_usia import DemografisUsia
    record = DemografisUsia.query.get_or_404(id)
    body = request.get_json()
    for field in ['usia_muda', 'usia_produktif', 'usia_lansia', 'total', 'jenis_kelamin_l', 'jenis_kelamin_p']:
        if field in body:
            setattr(record, field, body[field])
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data demografis usia berhasil diperbarui'})


@admin_bp.route('/usia/<int:id>', methods=['DELETE'])
@admin_required
def hapus_usia(id):
    from models.demografis_usia import DemografisUsia
    record = DemografisUsia.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data demografis usia berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# KOMPOSISI PEKERJAAN
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/pekerjaan', methods=['GET'])
@admin_required
def get_all_pekerjaan():
    from models.komposisi_pekerjaan import KomposisiPekerjaan
    data = KomposisiPekerjaan.query.order_by(KomposisiPekerjaan.kategori).all()
    return jsonify({'success': True, 'data': [d.to_dict() for d in data]})


@admin_bp.route('/pekerjaan', methods=['POST'])
@admin_required
def tambah_pekerjaan():
    from models.komposisi_pekerjaan import KomposisiPekerjaan
    body = request.get_json()
    if not body.get('kategori', '').strip():
        return jsonify({'error': 'Kategori wajib diisi'}), 400

    existing = KomposisiPekerjaan.query.filter_by(kategori=body['kategori']).first()
    if existing:
        return jsonify({'error': f"Kategori '{body['kategori']}' sudah ada"}), 409

    baru = KomposisiPekerjaan(
        kategori=body['kategori'],
        jenis_kelamin_l=body.get('jenis_kelamin_l', 0),
        jenis_kelamin_p=body.get('jenis_kelamin_p', 0),
        total=body.get('total', 0),
    )
    db.session.add(baru)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Kategori pekerjaan berhasil ditambahkan'}), 201


@admin_bp.route('/pekerjaan/<int:id>', methods=['PUT'])
@admin_required
def update_pekerjaan(id):
    from models.komposisi_pekerjaan import KomposisiPekerjaan
    record = KomposisiPekerjaan.query.get_or_404(id)
    body = request.get_json()
    for field in ['kategori', 'jenis_kelamin_l', 'jenis_kelamin_p', 'total']:
        if field in body:
            setattr(record, field, body[field])
    db.session.commit()
    return jsonify({'success': True, 'message': 'Kategori pekerjaan berhasil diperbarui'})


@admin_bp.route('/pekerjaan/<int:id>', methods=['DELETE'])
@admin_required
def hapus_pekerjaan(id):
    from models.komposisi_pekerjaan import KomposisiPekerjaan
    record = KomposisiPekerjaan.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Kategori pekerjaan berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# EVALUASI MODEL
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/evaluasi/<int:kecamatan_id>', methods=['GET'])
@admin_required
def evaluasi_model(kecamatan_id):
    Kecamatan, DataPenduduk = get_models()

    kec = Kecamatan.query.get_or_404(kecamatan_id)
    records = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id).all()

    try:
        entry = get_or_compute_cv(kecamatan_id, records)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    cv = entry['hasil']
    return jsonify({
        'success': True,
        'kecamatan': kec.nama_kecamatan,
        'jumlah_data': entry['jumlah_data'],
        'jumlah_fold': cv['jumlah_fold'],
        'per_fold': cv['per_fold'],
        'evaluasi': {
            'ARIMA': cv['rata_rata']['ARIMA'],
            'DES':   cv['rata_rata']['DES'],
        },
        'model_terbaik': cv['model_terbaik'],
        'updated_at': entry.get('updated_at'),
    })


@admin_bp.route('/evaluasi-semua', methods=['GET'])
@admin_required
def evaluasi_semua_model():
    Kecamatan, DataPenduduk = get_models()

    semua_kecamatan = Kecamatan.query.order_by(Kecamatan.id).all()
    hasil = []
    terhitung = 0

    for kec in semua_kecamatan:
        records = DataPenduduk.query.filter_by(kecamatan_id=kec.id).all()
        entry = get_cached_cv(kec.id, records)
        if entry is None:
            hasil.append({
                'kecamatan_id': kec.id,
                'nama_kecamatan': kec.nama_kecamatan,
                'jumlah_data': len(records),
                'jumlah_fold': None,
                'evaluasi': None,
                'model_terbaik': None,
                'belum_dihitung': True,
            })
            continue

        cv = entry['hasil']
        terhitung += 1
        hasil.append({
            'kecamatan_id': kec.id,
            'nama_kecamatan': kec.nama_kecamatan,
            'jumlah_data': entry['jumlah_data'],
            'jumlah_fold': cv['jumlah_fold'],
            'per_fold': cv.get('per_fold', []),
            'evaluasi': {
                'ARIMA': cv['rata_rata']['ARIMA'],
                'DES':   cv['rata_rata']['DES'],
            },
            'model_terbaik': cv['model_terbaik'],
            'belum_dihitung': False,
            'updated_at': entry.get('updated_at'),
        })

    return jsonify({
        'success': True,
        'total': len(hasil),
        'terhitung': terhitung,
        'belum_dihitung_total': len(hasil) - terhitung,
        'data': hasil,
    })


@admin_bp.route('/evaluasi-cv/hitung-ulang', methods=['POST'])
@admin_required
def hitung_ulang_evaluasi_cv():
    body = request.get_json(silent=True) or {}
    kecamatan_id = body.get('kecamatan_id') or request.args.get('kecamatan_id', type=int)
    if kecamatan_id is not None:
        try:
            kecamatan_id = int(kecamatan_id)
        except (TypeError, ValueError):
            return jsonify({'error': 'kecamatan_id tidak valid'}), 400
        kecamatan_ids = [kecamatan_id]
    else:
        kecamatan_ids = None

    started, status = start_recompute_job(current_app._get_current_object(), kecamatan_ids)
    if not started:
        return jsonify({
            'success': True,
            'already_running': True,
            'queued': True,
            'message': 'Proses hitung ulang sedang berjalan. Permintaan Anda dimasukkan ke antrean dan akan dijalankan berikutnya.',
            'status': status,
        }), 202

    return jsonify({
        'success': True,
        'already_running': False,
        'message': 'Hitung ulang evaluasi Time Series Cross-Validation dimulai di latar belakang.',
        'status': status,
    }), 202


@admin_bp.route('/evaluasi-cv/status', methods=['GET'])
@admin_required
def status_evaluasi_cv():
    return jsonify({
        'success': True,
        'status': get_job_status(),
    })


@admin_bp.route('/analisis/outlier', methods=['GET'])
@admin_required
def analisis_outlier():
    Kecamatan, DataPenduduk = get_models()
    kec_list = Kecamatan.query.order_by(Kecamatan.id).all()
    all_records = DataPenduduk.query.order_by(
        DataPenduduk.kecamatan_id, DataPenduduk.tahun, DataPenduduk.semester
    ).all()
    hasil = deteksi_outlier_semua(kec_list, all_records)
    return jsonify({'success': True, **hasil})


@admin_bp.route('/analisis/adf', methods=['GET'])
@admin_required
def analisis_adf():
    Kecamatan, DataPenduduk = get_models()
    kec_list = Kecamatan.query.order_by(Kecamatan.id).all()
    all_records = DataPenduduk.query.order_by(
        DataPenduduk.kecamatan_id, DataPenduduk.tahun, DataPenduduk.semester
    ).all()
    hasil = hitung_adf_semua(kec_list, all_records)
    return jsonify({'success': True, **hasil})


# ═══════════════════════════════════════════════════════════════════════════════
# UNDUH CSV
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/unduh/data-penduduk-csv', methods=['GET'])
@admin_required
def unduh_data_csv():
    Kecamatan, DataPenduduk = get_models()
    kecamatan_id = request.args.get('kecamatan_id', type=int)

    query = db.session.query(DataPenduduk, Kecamatan)\
        .join(Kecamatan, DataPenduduk.kecamatan_id == Kecamatan.id)\
        .order_by(Kecamatan.nama_kecamatan, DataPenduduk.tahun, DataPenduduk.semester)

    if kecamatan_id:
        query = query.filter(DataPenduduk.kecamatan_id == kecamatan_id)

    rows = query.all()
    labels = label_jenis_data([dp for dp, _ in rows])
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['ID', 'Kecamatan', 'Semester', 'Tahun', 'Jumlah Penduduk', 'Jenis Data'])
    for dp, kec in rows:
        writer.writerow([dp.id, kec.nama_kecamatan, dp.semester, dp.tahun,
                         dp.jumlah_penduduk, labels.get(dp.id, 'training')])

    output.seek(0)
    response = make_response(output.getvalue().encode('utf-8-sig'))
    response.headers['Content-Disposition'] = 'attachment; filename=data_penduduk_cilacap.csv'
    response.headers['Content-Type'] = 'text/csv; charset=utf-8'
    return response


@admin_bp.route('/unduh/prediksi-csv', methods=['GET'])
@admin_required
def unduh_prediksi_csv():
    Kecamatan, DataPenduduk = get_models()
    from services.prediksi import prediksi_arima, prediksi_des

    n_forecast = request.args.get('n_forecast', 6, type=int)
    n_forecast = max(1, min(6, n_forecast))
    semua_kecamatan = Kecamatan.query.order_by(Kecamatan.nama_kecamatan).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Kecamatan', 'Metode', 'Periode', 'Jumlah Prediksi', 'MAPE', 'Terbaik'])

    for kec in semua_kecamatan:
        records = DataPenduduk.query.filter_by(kecamatan_id=kec.id).all()
        try:
            training_records, testing_records = split_data(records)
        except ValueError:
            continue

        training = [r.jumlah_penduduk for r in training_records]
        testing  = [r.jumlah_penduduk for r in testing_records]

        try:
            hasil_arima = prediksi_arima(training, testing, n_forecast=n_forecast)
            hasil_des   = prediksi_des(training, testing, n_forecast=n_forecast)
            cv_entry    = get_or_compute_cv(kec.id, records)
        except Exception:
            continue

        last = testing_records[-1]
        last_tahun = last.tahun
        last_sem = last.semester
        periode_forecast = []
        for _ in range(n_forecast):
            last_sem += 1
            if last_sem > 2:
                last_sem = 1
                last_tahun += 1
            periode_forecast.append(f"Sem{last_sem}-{last_tahun}")

        cv = cv_entry['hasil']
        terbaik = cv['model_terbaik']

        for metode_nama, hasil in [('ARIMA', hasil_arima), ('DES', hasil_des)]:
            mape = cv['rata_rata'][metode_nama]['MAPE']
            for periode, nilai in zip(periode_forecast, hasil['hasil_prediksi']):
                writer.writerow([kec.nama_kecamatan, metode_nama, periode, round(nilai), mape, terbaik])

    output.seek(0)
    response = make_response(output.getvalue().encode('utf-8-sig'))
    response.headers['Content-Disposition'] = 'attachment; filename=prediksi_penduduk_cilacap.csv'
    response.headers['Content-Type'] = 'text/csv; charset=utf-8'
    return response


@admin_bp.route('/template/data-penduduk-csv', methods=['GET'])
@admin_required
def template_data_csv():
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Kecamatan', 'Semester', 'Tahun', 'Jumlah Penduduk', 'Jenis Data'])

    output.seek(0)
    response = make_response(output.getvalue().encode('utf-8-sig'))
    response.headers['Content-Disposition'] = 'attachment; filename=template_import_data_penduduk.csv'
    response.headers['Content-Type'] = 'text/csv; charset=utf-8'
    return response


@admin_bp.route('/import/data-penduduk-csv', methods=['POST'])
@admin_required
def import_data_csv():
    Kecamatan, DataPenduduk = get_models()

    if 'file' not in request.files:
        return jsonify({'error': 'File CSV wajib diunggah.'}), 400

    file = request.files['file']
    if not file.filename or not file.filename.lower().endswith('.csv'):
        return jsonify({'error': 'Format file harus .csv'}), 400

    raw = file.read()
    try:
        text = raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        text = raw.decode('latin-1')

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        return jsonify({'error': 'File CSV kosong.'}), 400

    # Deteksi pemisah koma atau titik koma (umum dari Excel Indonesia)
    first_line = lines[0]
    delimiter = ';' if first_line.count(';') > first_line.count(',') else ','

    raw_rows = list(csv.reader(io.StringIO(text), delimiter=delimiter))
    raw_rows = [r for r in raw_rows if any((c or '').strip() for c in r)]
    if not raw_rows:
        return jsonify({'error': 'File CSV kosong.'}), 400

    # Deteksi apakah baris pertama merupakan header atau langsung data (tanpa header)
    header_keywords = {'kecamatan', 'nama_kecamatan', 'kecamatan_id', 'semester', 'tahun', 'jumlah penduduk', 'jumlah_penduduk'}
    first_cells_norm = {(c or '').strip().lower() for c in raw_rows[0]}
    has_header = bool(first_cells_norm & header_keywords)

    parsed_rows = []
    if has_header:
        headers = [(c or '').strip().lower() for c in raw_rows[0]]
        for idx, cells in enumerate(raw_rows[1:], start=2):
            norm = {headers[i]: (cells[i] if i < len(cells) else '').strip() for i in range(len(headers))}
            parsed_rows.append((idx, norm))
    else:
        for idx, cells in enumerate(raw_rows, start=1):
            c = [(x or '').strip() for x in cells]
            if len(c) < 4:
                parsed_rows.append((idx, {'kecamatan': c[0] if c else '', 'semester': '', 'tahun': '', 'jumlah_penduduk': ''}))
                continue
            # Deteksi otomatis urutan (kec, sem, tahun, jumlah) vs (kec, tahun, sem, jumlah)
            try:
                v1, v2 = int(c[1]), int(c[2])
                if v1 >= 2000 and v2 in (1, 2):
                    sem_s, thn_s = c[2], c[1]
                else:
                    sem_s, thn_s = c[1], c[2]
            except ValueError:
                sem_s, thn_s = c[1], c[2]
            parsed_rows.append((idx, {
                'kecamatan': c[0],
                'semester': sem_s,
                'tahun': thn_s,
                'jumlah_penduduk': c[3],
            }))

    # Peta nama kecamatan + perbaikan salah ketik umum (mis. "dayeluhur" -> "Dayeuhluhur")
    kec_list = Kecamatan.query.all()
    kec_by_name = {k.nama_kecamatan.strip().lower(): k.id for k in kec_list}
    kec_by_compact = {k.nama_kecamatan.replace(' ', '').lower(): k.id for k in kec_list}
    kec_by_id = {str(k.id): k.id for k in kec_list}
    kec_name_by_id = {k.id: k.nama_kecamatan for k in kec_list}

    typo_aliases = {
        'dayeluhur': 'dayeuhluhur',
        'dayeulohur': 'dayeuhluhur',
        'dayeuh luhur': 'dayeuhluhur',
        'kampunglaut': 'kampung laut',
        'cilacapselatan': 'cilacap selatan',
        'cilacaptengah': 'cilacap tengah',
        'cilacaputara': 'cilacap utara',
        'karang pucung': 'karangpucung',
        'gandrung mangu': 'gandrungmangu',
    }

    ditambahkan = 0
    diperbarui = 0
    gagal = []
    peringatan = []
    typo_fixed = set()
    affected_kec_ids = set()
    imported_periods_by_kec = {}

    if not has_header:
        peringatan.append('Header CSV tidak ditemukan; baris dibaca berdasarkan urutan kolom (Kecamatan, Semester/Tahun, Jumlah Penduduk).')

    for idx, norm in parsed_rows:
        if not any(norm.values()):
            continue

        kec_val = (norm.get('kecamatan') or norm.get('nama_kecamatan') or norm.get('kecamatan_id') or '').strip()
        kec_lower = ' '.join(kec_val.lower().split())
        kec_compact = kec_lower.replace(' ', '')

        kec_id = kec_by_name.get(kec_lower) or kec_by_id.get(kec_val)
        if not kec_id:
            mapped_alias = typo_aliases.get(kec_lower) or typo_aliases.get(kec_compact)
            if mapped_alias:
                kec_id = kec_by_name.get(mapped_alias) or kec_by_compact.get(mapped_alias.replace(' ', ''))
                if kec_id:
                    typo_fixed.add(f'"{kec_val}" -> "{kec_name_by_id[kec_id]}"')
            else:
                kec_id = kec_by_compact.get(kec_compact)

        if not kec_id:
            gagal.append(f'Baris {idx}: Kecamatan "{kec_val}" tidak ditemukan')
            continue

        try:
            semester = int(norm.get('semester', ''))
            if semester not in (1, 2):
                raise ValueError
        except ValueError:
            gagal.append(f'Baris {idx}: Semester harus 1 atau 2')
            continue

        try:
            tahun = int(norm.get('tahun', ''))
            if tahun < 2000 or tahun > 2100:
                raise ValueError
        except ValueError:
            gagal.append(f'Baris {idx}: Tahun tidak valid (harus 2000-2100)')
            continue

        try:
            jp_raw = (norm.get('jumlah penduduk') or norm.get('jumlah_penduduk') or '').strip()
            if not (re.fullmatch(r'\d+', jp_raw) or re.fullmatch(r'\d{1,3}(?:\.\d{3})+', jp_raw)):
                raise ValueError
            jumlah_penduduk = int(jp_raw.replace('.', ''))
            if jumlah_penduduk <= 0:
                raise ValueError
        except ValueError:
            gagal.append(
                f'Baris {idx}: Jumlah Penduduk "{jp_raw}" tidak valid (gunakan angka bulat polos seperti 95200 atau pemisah ribuan seperti 95.200)'
            )
            continue

        imported_periods_by_kec.setdefault(kec_id, set()).add((tahun, semester))

        existing = DataPenduduk.query.filter_by(
            kecamatan_id=kec_id, semester=semester, tahun=tahun
        ).first()
        if existing:
            existing.jumlah_penduduk = jumlah_penduduk
            diperbarui += 1
            affected_kec_ids.add(kec_id)
        else:
            db.session.add(DataPenduduk(
                kecamatan_id=kec_id,
                nama_kecamatan=kec_name_by_id.get(kec_id),
                periode=f"sem{semester}-{tahun}",
                semester=semester,
                tahun=tahun,
                jumlah_penduduk=jumlah_penduduk,
                jenis_data='testing',
            ))
            ditambahkan += 1
            affected_kec_ids.add(kec_id)

    db.session.commit()
    if affected_kec_ids:
        start_recompute_job(current_app._get_current_object(), sorted(affected_kec_ids))

    # Peringatan kualitas data (tanpa menolak impor parsial)
    total_valid = ditambahkan + diperbarui
    expected_full = len(kec_list) * 18
    if total_valid < expected_full:
        peringatan.append(
            f'Impor parsial: {total_valid} baris valid diproses (dataset penuh {len(kec_list)} kecamatan x 18 semester = {expected_full} baris).'
        )
    if typo_fixed:
        peringatan.append('Salah ketik nama kecamatan diperbaiki otomatis: ' + ', '.join(sorted(typo_fixed)))

    kurang_18 = []
    for k in kec_list:
        cnt = DataPenduduk.query.filter_by(kecamatan_id=k.id).count()
        if cnt < 18:
            kurang_18.append(f'{k.nama_kecamatan} ({cnt}/18)')
    if kurang_18:
        peringatan.append('Kecamatan dengan jumlah periode < 18 di database: ' + ', '.join(kurang_18[:10]))

    return jsonify({
        'success': True,
        'message': f'Import selesai: {ditambahkan} ditambahkan, {diperbarui} diperbarui, {len(gagal)} dilewati.',
        'ditambahkan': ditambahkan,
        'diperbarui': diperbarui,
        'gagal': gagal[:20],
        'peringatan': peringatan,
    })