from extensions import db

class DinamikaKependudukan(db.Model):
    __tablename__ = 'dinamika_kependudukan'

    id              = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kecamatan_id    = db.Column(db.Integer, db.ForeignKey('kecamatan.id'), nullable=False)
    tahun           = db.Column(db.Integer, nullable=False)
    kelahiran       = db.Column(db.Integer, default=0)
    kematian        = db.Column(db.Integer, default=0)
    migrasi_masuk   = db.Column(db.Integer, default=0)
    migrasi_keluar  = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            'id': self.id,
            'kecamatan_id': self.kecamatan_id,
            'tahun': self.tahun,
            'kelahiran': self.kelahiran,
            'kematian': self.kematian,
            'migrasi_masuk': self.migrasi_masuk,
            'migrasi_keluar': self.migrasi_keluar,
            'pertumbuhan_alami': self.kelahiran - self.kematian,
            'migrasi_neto': self.migrasi_masuk - self.migrasi_keluar
        }
