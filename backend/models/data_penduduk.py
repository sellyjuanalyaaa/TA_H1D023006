from extensions import db 

class DataPenduduk(db.Model):
    __tablename__ = 'data_penduduk'

    id               = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kecamatan_id     = db.Column(db.Integer, db.ForeignKey('kecamatan.id'), nullable=False)
    nama_kecamatan   = db.Column(db.String(100))
    periode          = db.Column(db.String(20), nullable=False)
    tahun            = db.Column(db.Integer, nullable=False)
    semester         = db.Column(db.Integer, nullable=False)
    jumlah_penduduk  = db.Column(db.Integer, nullable=False)
    jenis_data       = db.Column(db.Enum('training', 'testing'), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'kecamatan_id': self.kecamatan_id,
            'nama_kecamatan': self.nama_kecamatan,
            'periode': self.periode,
            'tahun': self.tahun,
            'semester': self.semester,
            'jumlah_penduduk': self.jumlah_penduduk,
            'jenis_data': self.jenis_data
        }