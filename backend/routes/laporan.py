from flask import Blueprint, request, make_response, jsonify
from services.laporan_pdf import generate_laporan_pdf

laporan_bp = Blueprint('laporan', __name__)


@laporan_bp.route('/api/laporan/pdf', methods=['GET'])
def unduh_laporan_pdf():
    kecamatan_id = request.args.get('kecamatan_id', type=int)
    n_forecast = request.args.get('n_forecast', 6, type=int)
    try:
        pdf_bytes, filename = generate_laporan_pdf(
            kecamatan_id=kecamatan_id,
            n_forecast=n_forecast,
        )
    except Exception as e:
        return jsonify({'error': f'Gagal membuat laporan PDF: {str(e)}'}), 500

    response = make_response(pdf_bytes)
    response.headers['Content-Disposition'] = f'attachment; filename={filename}'
    response.headers['Content-Type'] = 'application/pdf'
    return response
