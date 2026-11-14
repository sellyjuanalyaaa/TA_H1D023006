from flask import Blueprint, jsonify, request
from models.data_penduduk import DataPenduduk

data_penduduk_bp = Blueprint('data_penduduk', __name__)

@data_penduduk_bp.route('/api/data-penduduk', methods=['GET'])
def get_all_data():
    kecamatan_id = request.args.get('kecamatan_id')
    jenis_data = request.args.get('jenis_data')
    
    query = DataPenduduk.query
    
    if kecamatan_id:
        query = query.filter_by(kecamatan_id=kecamatan_id)
    if jenis_data:
        query = query.filter_by(jenis_data=jenis_data)
    
    data = query.order_by(DataPenduduk.kecamatan_id, DataPenduduk.tahun, DataPenduduk.semester).all()
    return jsonify([d.to_dict() for d in data])

@data_penduduk_bp.route('/api/data-penduduk/<int:kecamatan_id>', methods=['GET'])
def get_by_kecamatan(kecamatan_id):
    data = DataPenduduk.query.filter_by(kecamatan_id=kecamatan_id)\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
    return jsonify([d.to_dict() for d in data])