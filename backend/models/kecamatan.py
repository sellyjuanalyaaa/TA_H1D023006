from extensions import db

class Kecamatan(db.Model):
    __tablename__ = 'kecamatan'

    id                  = db.Column(db.Integer, primary_key=True)
    nama_kecamatan      = db.Column(db.String(100), nullable=False)
    luas_wilayah_km2    = db.Column(db.Numeric(8, 2))
    geojson_feature_id  = db.Column(db.String(50))
    kode_wilayah        = db.Column(db.String(20))
    penduduk_2025       = db.Column(db.Integer)
    jumlah_kk           = db.Column(db.Integer)
    jumlah_desa_kel     = db.Column(db.Integer)
    tipe_desa_kel       = db.Column(db.String(20))
    jumlah_rt           = db.Column(db.Integer)
    jumlah_rw           = db.Column(db.Integer)
    alamat_kantor       = db.Column(db.String(255))
    daftar_desa         = db.Column(db.Text)
    narasi_penduduk     = db.Column(db.Text)
    narasi_pemerintahan = db.Column(db.Text)

    def to_dict(self):
        desa_list = [d.strip() for d in self.daftar_desa.split(',')] if self.daftar_desa else []
        return {
            'id': self.id,
            'nama_kecamatan': self.nama_kecamatan,
            'luas_wilayah_km2': float(self.luas_wilayah_km2) if self.luas_wilayah_km2 else None,
            'geojson_feature_id': self.geojson_feature_id,
            'kode_wilayah': self.kode_wilayah,
            'penduduk_2025': self.penduduk_2025,
            'jumlah_kk': self.jumlah_kk,
            'jumlah_desa_kel': self.jumlah_desa_kel,
            'tipe_desa_kel': self.tipe_desa_kel,
            'jumlah_rt': self.jumlah_rt,
            'jumlah_rw': self.jumlah_rw,
            'alamat_kantor': self.alamat_kantor,
            'daftar_desa': desa_list,
            'narasi_penduduk': self.narasi_penduduk,
            'narasi_pemerintahan': self.narasi_pemerintahan,
        }
