from flask import Blueprint, jsonify, request
from models.dinamika_kependudukan import DinamikaKependudukan
from models.kecamatan import Kecamatan
from models.data_penduduk import DataPenduduk

dinamika_bp = Blueprint('dinamika', __name__)


@dinamika_bp.route('/api/dinamika/<int:kecamatan_id>', methods=['GET'])
def get_dinamika(kecamatan_id):
    kecamatan = Kecamatan.query.get(kecamatan_id)
    if not kecamatan:
        return jsonify({'error': 'Kecamatan tidak ditemukan'}), 404

    data_dinamika = DinamikaKependudukan.query.filter_by(
        kecamatan_id=kecamatan_id
    ).order_by(DinamikaKependudukan.tahun).all()

    if not data_dinamika:
        return jsonify({'error': 'Data tidak ditemukan'}), 404

    # Ambil jumlah penduduk akhir tahun (semester 2) dari data_penduduk
    data_penduduk = DataPenduduk.query.filter_by(
        kecamatan_id=kecamatan_id,
        semester=2
    ).order_by(DataPenduduk.tahun).all()

    # Dict: tahun -> jumlah_penduduk
    pop = {d.tahun: d.jumlah_penduduk for d in data_penduduk}
    tahun_sorted = sorted(pop.keys())

    hasil = []
    for d in data_dinamika:
        pertambahan_alami = d.kelahiran - d.kematian
        migrasi_neto      = d.migrasi_masuk - d.migrasi_keluar
        pertambahan_total = pertambahan_alami + migrasi_neto

        jumlah_penduduk = pop.get(d.tahun)

        # Laju pertumbuhan: r = (Pt - Pt-1) / Pt-1 * 100
        idx = tahun_sorted.index(d.tahun) if d.tahun in tahun_sorted else -1
        if idx <= 0 or jumlah_penduduk is None:
            laju = None
        else:
            pt_1 = pop.get(tahun_sorted[idx - 1])
            laju = round((jumlah_penduduk - pt_1) / pt_1 * 100, 2) if pt_1 else None

        hasil.append({
            'tahun'             : d.tahun,
            'kelahiran'         : d.kelahiran,
            'kematian'          : d.kematian,
            'migrasi_masuk'     : d.migrasi_masuk,
            'migrasi_keluar'    : d.migrasi_keluar,
            'pertumbuhan_alami' : pertambahan_alami,
            'migrasi_neto'      : migrasi_neto,
            'pertambahan_total' : pertambahan_total,
            'jumlah_penduduk'   : jumlah_penduduk,
            'laju_pertumbuhan'  : laju,   # r = (Pt - Pt-1) / Pt-1 * 100
        })

    return jsonify({
        'kecamatan_id'  : kecamatan_id,
        'nama_kecamatan': kecamatan.nama_kecamatan,
        'data'          : hasil
    })


@dinamika_bp.route('/api/dinamika', methods=['GET'])
def get_dinamika_all():
    tahun = request.args.get('tahun', type=int)
    query = DinamikaKependudukan.query
    if tahun:
        query = query.filter_by(tahun=tahun)
    data = query.order_by(
        DinamikaKependudukan.kecamatan_id,
        DinamikaKependudukan.tahun
    ).all()
    return jsonify([d.to_dict() for d in data])
