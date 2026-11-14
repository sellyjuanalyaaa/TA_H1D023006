from extensions import db

class DemografisUsia(db.Model):
    __tablename__ = 'demografis_usia'

    id               = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kecamatan_id     = db.Column(db.Integer, db.ForeignKey('kecamatan.id'), nullable=False)
    usia_muda        = db.Column(db.Integer, default=0)
    usia_produktif   = db.Column(db.Integer, default=0)
    usia_lansia      = db.Column(db.Integer, default=0)
    total            = db.Column(db.Integer, default=0)
    jenis_kelamin_l  = db.Column(db.Integer, default=0)
    jenis_kelamin_p  = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            'kecamatan_id'   : self.kecamatan_id,
            'usia_muda'      : self.usia_muda,
            'usia_produktif' : self.usia_produktif,
            'usia_lansia'    : self.usia_lansia,
            'total'          : self.total,
            'laki_laki'      : self.jenis_kelamin_l,
            'perempuan'      : self.jenis_kelamin_p,
        }