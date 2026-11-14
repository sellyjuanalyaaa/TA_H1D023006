from extensions import db

class KomposisiPekerjaan(db.Model):
    __tablename__ = 'komposisi_pekerjaan_kabupaten'

    id              = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kategori        = db.Column(db.String(100), nullable=False)
    jenis_kelamin_l = db.Column(db.Integer, default=0)
    jenis_kelamin_p = db.Column(db.Integer, default=0)
    total           = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            'id'        : self.id,
            'kategori'  : self.kategori,
            'laki_laki' : self.jenis_kelamin_l,
            'perempuan' : self.jenis_kelamin_p,
            'total'     : self.total,
        }