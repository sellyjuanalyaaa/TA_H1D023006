from flask import Blueprint, jsonify, request
from models.data_penduduk import DataPenduduk
from services.prediksi import prediksi_arima, prediksi_des

prediksi_bp = Blueprint('prediksi', __name__)

@prediksi_bp.route('/api/prediksi/<int:kecamatan_id>', methods=['GET'])
def get_prediksi(kecamatan_id):
    metode = request.args.get('metode', 'arima').lower()
    n_forecast = int(request.args.get('n_forecast', 4))

    # Ambil data training
    training = DataPenduduk.query.filter_by(
        kecamatan_id=kecamatan_id,
        jenis_data='training'
    ).order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

    # Ambil data testing
    testing = DataPenduduk.query.filter_by(
        kecamatan_id=kecamatan_id,
        jenis_data='testing'
    ).order_by(DataPenduduk.tahun, DataPenduduk.semester).all()

    if not training or not testing:
        return jsonify({'error': 'Data tidak ditemukan'}), 404

    data_training = [d.jumlah_penduduk for d in training]
    data_testing = [d.jumlah_penduduk for d in testing]

    # Jalankan prediksi sesuai metode
    if metode == 'arima':
        hasil = prediksi_arima(data_training, data_testing, n_forecast)
    elif metode == 'des':
        hasil = prediksi_des(data_training, data_testing, n_forecast)
    else:
        return jsonify({'error': 'Metode tidak valid. Gunakan arima atau des'}), 400

    # Tambahkan info periode prediksi
    periode_training = [f"Sem{d.semester}-{d.tahun}" for d in training]
    periode_testing = [f"Sem{d.semester}-{d.tahun}" for d in testing]

    # Generate periode forecast dinamis dari data testing terakhir
    last = testing[-1]
    last_tahun = last.tahun
    last_sem = last.semester
    periode_forecast = []
    for i in range(n_forecast):
        last_sem += 1
        if last_sem > 2:
            last_sem = 1
            last_tahun += 1
        periode_forecast.append(f"Sem{last_sem}-{last_tahun}")

    hasil['kecamatan_id'] = kecamatan_id
    hasil['periode_training'] = periode_training
    hasil['periode_testing'] = periode_testing
    hasil['periode_forecast'] = periode_forecast
    hasil['data_training'] = data_training
    hasil['data_testing'] = data_testing

    return jsonify(hasil)