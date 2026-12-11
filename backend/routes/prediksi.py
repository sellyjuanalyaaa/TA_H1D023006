from flask import Blueprint, jsonify, request
from models.data_penduduk import DataPenduduk
from services.prediksi import prediksi_arima, prediksi_des
from services.split import split_data
from services.cv_cache import get_or_compute_cv
from services.analisis import deteksi_outlier_kecamatan

prediksi_bp = Blueprint('prediksi', __name__)

@prediksi_bp.route('/api/prediksi/<int:kecamatan_id>', methods=['GET'])
def get_prediksi(kecamatan_id):
    metode = request.args.get('metode', 'arima').lower()
    n_forecast = int(request.args.get('n_forecast', 4))

    records = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id).all()
    if not records:
        return jsonify({'error': 'Data tidak ditemukan'}), 404

    try:
        training, testing = split_data(records)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400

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

    hasil['evaluasi_split'] = hasil['evaluasi']
    try:
        cv = get_or_compute_cv(kecamatan_id, records)['hasil']
        metode_key = 'ARIMA' if metode == 'arima' else 'DES'
        hasil['evaluasi'] = cv['rata_rata'][metode_key]
        hasil['evaluasi_cv'] = cv['rata_rata']
        hasil['jumlah_fold'] = cv['jumlah_fold']
        hasil['model_terbaik_cv'] = cv['model_terbaik']
        hasil['evaluasi_per_fold'] = [
            {
                'fold': f['fold'],
                'n_latih': f['n_latih'],
                'n_uji': f['n_uji'],
                'MAE': f[metode_key]['MAE'],
                'RMSE': f[metode_key]['RMSE'],
                'MAPE': f[metode_key]['MAPE'],
                'orde_arima': f.get('orde_arima'),
                'alpha': f.get('alpha'),
                'beta': f.get('beta'),
            }
            for f in cv.get('per_fold', [])
        ]
    except ValueError:
        hasil['evaluasi_per_fold'] = []

    outlier_info = deteksi_outlier_kecamatan(records)
    hasil['outlier_periodes'] = sorted(set(outlier_info['selisih'] + outlier_info['level']))
    hasil['outlier_detail'] = outlier_info['detail']

    hasil['kecamatan_id'] = kecamatan_id
    hasil['periode_training'] = periode_training
    hasil['periode_testing'] = periode_testing
    hasil['periode_forecast'] = periode_forecast
    hasil['data_training'] = data_training
    hasil['data_testing'] = data_testing

    return jsonify(hasil)
