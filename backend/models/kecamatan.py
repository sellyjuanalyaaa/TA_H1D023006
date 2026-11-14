from extensions import db

class Kecamatan(db.Model):
    __tablename__ = 'kecamatan'

    id                 = db.Column(db.Integer, primary_key=True)
    nama_kecamatan     = db.Column(db.String(100), nullable=False)
    luas_wilayah_km2   = db.Column(db.Numeric(8, 2))
    geojson_feature_id = db.Column(db.String(50))

    def to_dict(self):
        return {
            'id': self.id,
            'nama_kecamatan': self.nama_kecamatan,
            'luas_wilayah_km2': float(self.luas_wilayah_km2) if self.luas_wilayah_km2 else None,
            'geojson_feature_id': self.geojson_feature_id
        }