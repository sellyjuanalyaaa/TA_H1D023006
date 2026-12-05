import io
import csv
from functools import wraps
from flask import Blueprint, request, jsonify, session, make_response
from extensions import db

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
    return jsonify({'success': True, 'data': [d.to_dict() for d in data]})


@admin_bp.route('/data-penduduk', methods=['POST'])
@admin_required
def tambah_data():
    Kecamatan, DataPenduduk = get_models()
    body = request.get_json()
    required = ['kecamatan_id', 'semester', 'tahun', 'jumlah_penduduk']
    for field in required:
        if field not in body:
            return jsonify({'error': f'Field {field} wajib diisi'}), 400

    existing = DataPenduduk.query.filter_by(
        kecamatan_id=body['kecamatan_id'],
        semester=body['semester'],
        tahun=body['tahun']
    ).first()
    if existing:
        return jsonify({'error': 'Data untuk kecamatan, semester, dan tahun tersebut sudah ada'}), 409

    baru = DataPenduduk(
        kecamatan_id=body['kecamatan_id'],
        semester=body['semester'],
        tahun=body['tahun'],
        jumlah_penduduk=body['jumlah_penduduk'],
        jenis_data=body.get('jenis_data', 'testing'),
    )
    db.session.add(baru)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data berhasil ditambahkan', 'data': baru.to_dict()}), 201


@admin_bp.route('/data-penduduk/<int:id>', methods=['PUT'])
@admin_required
def update_data(id):
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    body = request.get_json()
    if 'jumlah_penduduk' in body:
        record.jumlah_penduduk = body['jumlah_penduduk']
    if 'semester' in body:
        record.semester = body['semester']
    if 'tahun' in body:
        record.tahun = body['tahun']
    if 'jenis_data' in body:
        record.jenis_data = body['jenis_data']
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data berhasil diperbarui', 'data': record.to_dict()})


@admin_bp.route('/data-penduduk/<int:id>', methods=['DELETE'])
@admin_required
def hapus_data(id):
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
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
    from services.prediksi import prediksi_arima, prediksi_des

    kec = Kecamatan.query.get_or_404(kecamatan_id)
    training_records = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id, jenis_data='training')\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
    testing_records = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id, jenis_data='testing')\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

    if not training_records or not testing_records:
        return jsonify({'error': 'Data training/testing tidak ditemukan'}), 404

    training = [r.jumlah_penduduk for r in training_records]
    testing  = [r.jumlah_penduduk for r in testing_records]

    try:
        hasil_arima = prediksi_arima(training, testing, n_forecast=0)
        hasil_des   = prediksi_des(training, testing, n_forecast=0)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    return jsonify({
        'success': True,
        'kecamatan': kec.nama_kecamatan,
        'jumlah_data': len(training) + len(testing),
        'split': {'training': len(training), 'testing': len(testing)},
        'evaluasi': {
            'ARIMA': hasil_arima['evaluasi'],
            'DES':   hasil_des['evaluasi']
        },
        'model_terbaik': (
            'ARIMA' if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE'] else 'DES'
        )
    })


@admin_bp.route('/evaluasi-semua', methods=['GET'])
@admin_required
def evaluasi_semua_model():
    Kecamatan, DataPenduduk = get_models()
    from services.prediksi import prediksi_arima, prediksi_des

    semua_kecamatan = Kecamatan.query.order_by(Kecamatan.id).all()
    hasil = []

    for kec in semua_kecamatan:
        training_records = DataPenduduk.query.filter_by(kecamatan_id=kec.id, jenis_data='training')\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        testing_records = DataPenduduk.query.filter_by(kecamatan_id=kec.id, jenis_data='testing')\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

        if not training_records or not testing_records:
            continue

        training = [r.jumlah_penduduk for r in training_records]
        testing  = [r.jumlah_penduduk for r in testing_records]

        try:
            hasil_arima = prediksi_arima(training, testing, n_forecast=0)
            hasil_des   = prediksi_des(training, testing, n_forecast=0)
        except Exception:
            continue

        hasil.append({
            'kecamatan_id': kec.id,
            'nama_kecamatan': kec.nama_kecamatan,
            'evaluasi': {
                'ARIMA': hasil_arima['evaluasi'],
                'DES':   hasil_des['evaluasi']
            },
            'model_terbaik': (
                'ARIMA' if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE'] else 'DES'
            )
        })

    return jsonify({
        'success': True,
        'total': len(hasil),
        'data': hasil
    })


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
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['ID', 'Kecamatan', 'Semester', 'Tahun', 'Jumlah Penduduk', 'Jenis Data'])
    for dp, kec in rows:
        writer.writerow([dp.id, kec.nama_kecamatan, dp.semester, dp.tahun,
                         dp.jumlah_penduduk, dp.jenis_data])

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
        training_records = DataPenduduk.query.filter_by(kecamatan_id=kec.id, jenis_data='training')\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        testing_records = DataPenduduk.query.filter_by(kecamatan_id=kec.id, jenis_data='testing')\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

        if not training_records or not testing_records:
            continue

        training = [r.jumlah_penduduk for r in training_records]
        testing  = [r.jumlah_penduduk for r in testing_records]

        try:
            hasil_arima = prediksi_arima(training, testing, n_forecast=n_forecast)
            hasil_des   = prediksi_des(training, testing, n_forecast=n_forecast)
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

        terbaik = (
            'ARIMA' if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE'] else 'DES'
        )

        for metode_nama, hasil in [('ARIMA', hasil_arima), ('DES', hasil_des)]:
            mape = hasil['evaluasi']['MAPE']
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
    writer.writerow(['Kedungreja', 2, 2026, 95200, 'testing'])
    writer.writerow(['Kesugihan', 2, 2026, 144500, 'testing'])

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

    # Deteksi pemisah koma atau titik koma (umum dari Excel Indonesia)
    first_line = text.splitlines()[0] if text.splitlines() else ''
    delimiter = ';' if first_line.count(';') > first_line.count(',') else ','

    reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
    if not reader.fieldnames:
        return jsonify({'error': 'File CSV kosong atau tidak memiliki header.'}), 400

    # Peta nama kecamatan (normalisasi huruf kecil tanpa spasi ganda)
    kec_list = Kecamatan.query.all()
    kec_by_name = {k.nama_kecamatan.strip().lower(): k.id for k in kec_list}
    kec_by_id = {str(k.id): k.id for k in kec_list}

    ditambahkan = 0
    diperbarui = 0
    gagal = []

    for idx, row in enumerate(reader, start=2):
        # Normalisasi nama kolom (case-insensitive)
        norm = {(k or '').strip().lower(): (v or '').strip() for k, v in row.items()}
        if not any(norm.values()):
            continue

        kec_val = norm.get('kecamatan') or norm.get('kecamatan_id') or ''
        kec_id = kec_by_name.get(kec_val.lower()) or kec_by_id.get(kec_val)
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
            gagal.append(f'Baris {idx}: Tahun tidak valid')
            continue

        try:
            jp_raw = (norm.get('jumlah penduduk') or norm.get('jumlah_penduduk') or '').replace('.', '').replace(',', '')
            jumlah_penduduk = int(jp_raw)
            if jumlah_penduduk <= 0:
                raise ValueError
        except ValueError:
            gagal.append(f'Baris {idx}: Jumlah Penduduk harus angka > 0')
            continue

        jenis_data = (norm.get('jenis data') or norm.get('jenis_data') or 'testing').lower()
        if jenis_data not in ('training', 'testing'):
            gagal.append(f'Baris {idx}: Jenis Data harus training atau testing')
            continue

        existing = DataPenduduk.query.filter_by(
            kecamatan_id=kec_id, semester=semester, tahun=tahun
        ).first()
        if existing:
            existing.jumlah_penduduk = jumlah_penduduk
            existing.jenis_data = jenis_data
            diperbarui += 1
        else:
            db.session.add(DataPenduduk(
                kecamatan_id=kec_id,
                semester=semester,
                tahun=tahun,
                jumlah_penduduk=jumlah_penduduk,
                jenis_data=jenis_data,
            ))
            ditambahkan += 1

    db.session.commit()

    return jsonify({
        'success': True,
        'message': f'Import selesai: {ditambahkan} ditambahkan, {diperbarui} diperbarui, {len(gagal)} dilewati.',
        'ditambahkan': ditambahkan,
        'diperbarui': diperbarui,
        'gagal': gagal[:20],
    })