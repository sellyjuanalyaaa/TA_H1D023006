from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv
from extensions import db
import os

load_dotenv()

app = Flask(__name__)
CORS(app,
     supports_credentials=True,
     origins=["http://localhost:5173"])

app.config['SQLALCHEMY_DATABASE_URI'] = (
    f"mysql+pymysql://{os.getenv('DB_USER')}:{os.getenv('DB_PASSWORD')}"
    f"@{os.getenv('DB_HOST')}/{os.getenv('DB_NAME')}"
)
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', os.urandom(24).hex())
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'   # ← wajib biar cookie dikirim dari localhost:5173
app.config['SESSION_COOKIE_HTTPONLY'] = True

db.init_app(app)

from routes.kecamatan import kecamatan_bp
app.register_blueprint(kecamatan_bp)

from routes.data_penduduk import data_penduduk_bp
app.register_blueprint(data_penduduk_bp)

from routes.prediksi import prediksi_bp
app.register_blueprint(prediksi_bp)

from routes.auth import auth_bp
app.register_blueprint(auth_bp)

from routes.admin import admin_bp
app.register_blueprint(admin_bp)

from routes.dinamika import dinamika_bp
app.register_blueprint(dinamika_bp)

from routes.data_pendukung import data_pendukung_bp
app.register_blueprint(data_pendukung_bp)

from routes.laporan import laporan_bp
app.register_blueprint(laporan_bp)

if __name__ == '__main__':
    app.run(debug=True)