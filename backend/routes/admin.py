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


# ─── Import model (lazy import supaya tidak circular) ─────────────────────────
def get_models():
    from models.kecamatan import Kecamatan
    from models.data_penduduk import DataPenduduk
    return Kecamatan, DataPenduduk


# ═══════════════════════════════════════════════════════════════════════════════
# KELOLA DATA PENDUDUK
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/data-penduduk', methods=['GET'])
@admin_required
def get_all_data():
    """Ambil semua data penduduk (semua kecamatan, semua periode)."""
    Kecamatan, DataPenduduk = get_models()
    kecamatan_id = request.args.get('kecamatan_id', type=int)

    query = DataPenduduk.query.order_by(
        DataPenduduk.kecamatan_id,
        DataPenduduk.tahun,
        DataPenduduk.semester
    )
    if kecamatan_id:
        query = query.filter_by(kecamatan_id=kecamatan_id)

    data = query.all()
    return jsonify({
        'success': True,
        'data': [d.to_dict() for d in data]
    })


@admin_bp.route('/data-penduduk', methods=['POST'])
@admin_required
def tambah_data():
    """Tambah satu baris data penduduk."""
    Kecamatan, DataPenduduk = get_models()
    body = request.get_json()

    required = ['kecamatan_id', 'semester', 'tahun', 'jumlah_penduduk']
    for field in required:
        if field not in body:
            return jsonify({'error': f'Field {field} wajib diisi'}), 400

    # Cek duplikat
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
        jumlah_penduduk=body['jumlah_penduduk']
    )
    db.session.add(baru)
    db.session.commit()

    return jsonify({'success': True, 'message': 'Data berhasil ditambahkan', 'data': baru.to_dict()}), 201


@admin_bp.route('/data-penduduk/<int:id>', methods=['PUT'])
@admin_required
def update_data(id):
    """Edit data penduduk berdasarkan ID."""
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    body = request.get_json()

    if 'jumlah_penduduk' in body:
        record.jumlah_penduduk = body['jumlah_penduduk']
    if 'semester' in body:
        record.semester = body['semester']
    if 'tahun' in body:
        record.tahun = body['tahun']

    db.session.commit()
    return jsonify({'success': True, 'message': 'Data berhasil diperbarui', 'data': record.to_dict()})


@admin_bp.route('/data-penduduk/<int:id>', methods=['DELETE'])
@admin_required
def hapus_data(id):
    """Hapus data penduduk berdasarkan ID."""
    Kecamatan, DataPenduduk = get_models()
    record = DataPenduduk.query.get_or_404(id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({'success': True, 'message': 'Data berhasil dihapus'})


# ═══════════════════════════════════════════════════════════════════════════════
# TRIGGER UPDATE / EVALUASI MODEL
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/evaluasi/<int:kecamatan_id>', methods=['GET'])
@admin_required
def evaluasi_model(kecamatan_id):
    """
    Jalankan ulang ARIMA dan DES untuk satu kecamatan,
    kembalikan metrik evaluasi (MAPE, MAE, RMSE) kedua metode.
    """
    Kecamatan, DataPenduduk = get_models()
    from services.prediksi import prediksi_arima, prediksi_des

    kec = Kecamatan.query.get_or_404(kecamatan_id)
    records = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id)\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

    if len(records) < 6:
        return jsonify({'error': 'Data tidak cukup (minimal 6 periode)'}), 400

    data_values = [r.jumlah_penduduk for r in records]
    split = int(len(data_values) * 0.8)
    training = data_values[:split]
    testing = data_values[split:]

    try:
        hasil_arima = prediksi_arima(training, testing, n_forecast=0)
        hasil_des = prediksi_des(training, testing, n_forecast=0)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    return jsonify({
        'success': True,
        'kecamatan': kec.nama_kecamatan,
        'jumlah_data': len(data_values),
        'split': {'training': len(training), 'testing': len(testing)},
        'evaluasi': {
            'ARIMA': hasil_arima['evaluasi'],
            'DES': hasil_des['evaluasi']
        },
        'model_terbaik': (
            'ARIMA' if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE'] else 'DES'
        )
    })


@admin_bp.route('/evaluasi-semua', methods=['GET'])
@admin_required
def evaluasi_semua():
    """Jalankan evaluasi untuk semua 24 kecamatan, kembalikan ringkasan."""
    Kecamatan, DataPenduduk = get_models()
    from services.prediksi import prediksi_arima, prediksi_des

    kecamatan_list = Kecamatan.query.all()
    hasil = []

    for kec in kecamatan_list:
        records = DataPenduduk.query.filter_by(kecamatan_id=kec.id)\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        if len(records) < 6:
            hasil.append({
                'kecamatan_id': kec.id,
                'nama': kec.nama_kecamatan,
                'status': 'data_kurang'
            })
            continue

        data_values = [r.jumlah_penduduk for r in records]
        split = int(len(data_values) * 0.8)
        training, testing = data_values[:split], data_values[split:]

        try:
            ev_arima = prediksi_arima(training, testing, n_forecast=0)['evaluasi']
            ev_des = prediksi_des(training, testing, n_forecast=0)['evaluasi']
            terbaik = 'ARIMA' if ev_arima['MAPE'] <= ev_des['MAPE'] else 'DES'
            hasil.append({
                'kecamatan_id': kec.id,
                'nama': kec.nama_kecamatan,
                'jumlah_data': len(data_values),
                'ARIMA': ev_arima,
                'DES': ev_des,
                'model_terbaik': terbaik,
                'status': 'ok'
            })
        except Exception as e:
            hasil.append({
                'kecamatan_id': kec.id,
                'nama': kec.nama_kecamatan,
                'status': 'error',
                'error': str(e)
            })

    return jsonify({'success': True, 'data': hasil})


# ═══════════════════════════════════════════════════════════════════════════════
# UNDUH HASIL PREDIKSI (CSV)
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/unduh/prediksi-csv', methods=['GET'])
@admin_required
def unduh_prediksi_csv():
    """
    Generate CSV berisi hasil prediksi semua kecamatan untuk n semester ke depan.
    Query param: n_forecast (default 6)
    """
    Kecamatan, DataPenduduk = get_models()
    from services.prediksi import prediksi_arima, prediksi_des

    n_forecast = request.args.get('n_forecast', 6, type=int)
    kecamatan_list = Kecamatan.query.all()

    output = io.StringIO()
    writer = csv.writer(output)

    # Header
    writer.writerow([
        'Kecamatan', 'Model Terbaik',
        'MAPE ARIMA (%)', 'MAPE DES (%)',
        *[f'Prediksi Periode +{i+1}' for i in range(n_forecast)]
    ])

    for kec in kecamatan_list:
        records = DataPenduduk.query.filter_by(kecamatan_id=kec.id)\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        if len(records) < 6:
            writer.writerow([kec.nama_kecamatan, 'Data kurang', '-', '-'] + ['-'] * n_forecast)
            continue

        data_values = [r.jumlah_penduduk for r in records]
        split = int(len(data_values) * 0.8)
        training, testing = data_values[:split], data_values[split:]

        try:
            hasil_arima = prediksi_arima(training, testing, n_forecast=n_forecast)
            hasil_des = prediksi_des(training, testing, n_forecast=n_forecast)

            if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE']:
                terbaik = 'ARIMA'
                prediksi = hasil_arima['hasil_prediksi']
            else:
                terbaik = 'DES'
                prediksi = hasil_des['hasil_prediksi']

            writer.writerow([
                kec.nama_kecamatan,
                terbaik,
                round(hasil_arima['evaluasi']['MAPE'], 4),
                round(hasil_des['evaluasi']['MAPE'], 4),
                *[round(p) for p in prediksi]
            ])
        except Exception as e:
            writer.writerow([kec.nama_kecamatan, 'Error', '-', '-'] + ['-'] * n_forecast)

    output.seek(0)
    response = make_response(output.getvalue())
    response.headers['Content-Disposition'] = 'attachment; filename=hasil_prediksi_penduduk.csv'
    response.headers['Content-Type'] = 'text/csv; charset=utf-8'
    return response


@admin_bp.route('/unduh/data-penduduk-csv', methods=['GET'])
@admin_required
def unduh_data_csv():
    """Unduh seluruh data historis penduduk sebagai CSV."""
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
    writer.writerow(['ID', 'Kecamatan', 'Semester', 'Tahun', 'Jumlah Penduduk'])

    for dp, kec in rows:
        writer.writerow([dp.id, kec.nama_kecamatan, dp.semester, dp.tahun, dp.jumlah_penduduk])

    output.seek(0)
    response = make_response(output.getvalue())
    response.headers['Content-Disposition'] = 'attachment; filename=data_penduduk_cilacap.csv'
    response.headers['Content-Type'] = 'text/csv; charset=utf-8'
    return response