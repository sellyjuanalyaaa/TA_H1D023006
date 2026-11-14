from extensions import db

class KomposisiAgama(db.Model):
    __tablename__ = 'komposisi_agama'

    id           = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kecamatan_id = db.Column(db.Integer, db.ForeignKey('kecamatan.id'), nullable=False)
    islam        = db.Column(db.Integer, default=0)
    kristen      = db.Column(db.Integer, default=0)
    katolik      = db.Column(db.Integer, default=0)
    hindu        = db.Column(db.Integer, default=0)
    budha        = db.Column(db.Integer, default=0)
    khonghucu    = db.Column(db.Integer, default=0)
    kepercayaan  = db.Column(db.Integer, default=0)
    total        = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            'kecamatan_id': self.kecamatan_id,
            'islam'       : self.islam,
            'kristen'     : self.kristen,
            'katolik'     : self.katolik,
            'hindu'       : self.hindu,
            'budha'       : self.budha,
            'khonghucu'   : self.khonghucu,
            'kepercayaan' : self.kepercayaan,
            'total'       : self.total,
        }