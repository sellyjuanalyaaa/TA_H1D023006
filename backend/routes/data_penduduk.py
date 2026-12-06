from flask import Blueprint, jsonify, request
from models.data_penduduk import DataPenduduk
from services.split import label_jenis_data

data_penduduk_bp = Blueprint('data_penduduk', __name__)

@data_penduduk_bp.route('/api/data-penduduk', methods=['GET'])
def get_all_data():
    kecamatan_id = request.args.get('kecamatan_id', type=int)
    jenis_data = request.args.get('jenis_data')

    query = DataPenduduk.query
    if kecamatan_id:
        query = query.filter_by(kecamatan_id=kecamatan_id)

    data = query.order_by(DataPenduduk.kecamatan_id, DataPenduduk.tahun, DataPenduduk.semester).all()
    labels = label_jenis_data(data)

    result = []
    for d in data:
        row = d.to_dict()
        row['jenis_data'] = labels.get(d.id, 'training')
        if jenis_data and row['jenis_data'] != jenis_data:
            continue
        result.append(row)
    return jsonify(result)

@data_penduduk_bp.route('/api/data-penduduk/<int:kecamatan_id>', methods=['GET'])
def get_by_kecamatan(kecamatan_id):
    data = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id)\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
    labels = label_jenis_data(data)
    result = []
    for d in data:
        row = d.to_dict()
        row['jenis_data'] = labels.get(d.id, 'training')
        result.append(row)
    return jsonify(result)
