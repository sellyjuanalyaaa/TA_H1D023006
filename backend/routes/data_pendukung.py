from flask import Blueprint, jsonify
from models.demografis_usia import DemografisUsia
from models.komposisi_agama import KomposisiAgama
from models.komposisi_pekerjaan import KomposisiPekerjaan
from models.kecamatan import Kecamatan

data_pendukung_bp = Blueprint('data_pendukung', __name__)


@data_pendukung_bp.route('/api/demografis/<int:kecamatan_id>', methods=['GET'])
def get_demografis(kecamatan_id):
    kecamatan = Kecamatan.query.get(kecamatan_id)
    if not kecamatan:
        return jsonify({'error': 'Kecamatan tidak ditemukan'}), 404

    data = DemografisUsia.query.filter_by(kecamatan_id=kecamatan_id).first()
    if not data:
        return jsonify({'error': 'Data demografis tidak ditemukan'}), 404

    result = data.to_dict()
    result['nama_kecamatan'] = kecamatan.nama_kecamatan
    return jsonify(result)


@data_pendukung_bp.route('/api/agama/<int:kecamatan_id>', methods=['GET'])
def get_agama(kecamatan_id):
    kecamatan = Kecamatan.query.get(kecamatan_id)
    if not kecamatan:
        return jsonify({'error': 'Kecamatan tidak ditemukan'}), 404

    data = KomposisiAgama.query.filter_by(kecamatan_id=kecamatan_id).first()
    if not data:
        return jsonify({'error': 'Data agama tidak ditemukan'}), 404

    result = data.to_dict()
    result['nama_kecamatan'] = kecamatan.nama_kecamatan
    return jsonify(result)


@data_pendukung_bp.route('/api/pekerjaan', methods=['GET'])
def get_pekerjaan():
    data = KomposisiPekerjaan.query.order_by(KomposisiPekerjaan.id).all()
    return jsonify([d.to_dict() for d in data])