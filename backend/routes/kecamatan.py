from flask import Blueprint, jsonify
from models.kecamatan import Kecamatan

kecamatan_bp = Blueprint('kecamatan', __name__)

@kecamatan_bp.route('/api/kecamatan', methods=['GET'])
def get_all_kecamatan():
    data = Kecamatan.query.order_by(Kecamatan.id).all()
    return jsonify([k.to_dict() for k in data])

@kecamatan_bp.route('/api/kecamatan/<int:id>', methods=['GET'])
def get_kecamatan(id):
    data = Kecamatan.query.get_or_404(id)
    return jsonify(data.to_dict())