from flask import Blueprint, jsonify
from models.kecamatan import Kecamatan
from models.data_penduduk import DataPenduduk
from models.demografis_usia import DemografisUsia
from models.komposisi_agama import KomposisiAgama
from services.split import label_jenis_data

kecamatan_bp = Blueprint('kecamatan', __name__)

@kecamatan_bp.route('/api/kecamatan', methods=['GET'])
def get_all_kecamatan():
    data = Kecamatan.query.order_by(Kecamatan.id).all()
    return jsonify([k.to_dict() for k in data])

@kecamatan_bp.route('/api/kecamatan/<int:id>', methods=['GET'])
def get_kecamatan(id):
    data = Kecamatan.query.get_or_404(id)
    return jsonify(data.to_dict())

@kecamatan_bp.route('/api/kecamatan/<int:id>/profil', methods=['GET'])
def get_kecamatan_profil(id):
    kec = Kecamatan.query.get_or_404(id)
    history = DataPenduduk.query.filter_by(kecamatan_id=id)\
        .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
    labels = label_jenis_data(history)
    demografis = DemografisUsia.query.filter_by(kecamatan_id=id).first()
    agama = KomposisiAgama.query.filter_by(kecamatan_id=id).first()

    return jsonify({
        'kecamatan': kec.to_dict(),
        'history_penduduk': [
            {
                'id': h.id,
                'tahun': h.tahun,
                'semester': h.semester,
                'periode': f'Sem{h.semester}-{h.tahun}',
                'jumlah_penduduk': h.jumlah_penduduk,
                'jenis_data': labels.get(h.id, 'training'),
            }
            for h in history
        ],
        'demografis': demografis.to_dict() if demografis else None,
        'agama': agama.to_dict() if agama else None,
    })
