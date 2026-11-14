from flask import Blueprint, request, jsonify, session
import os

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

# Credentials admin — bisa dipindah ke .env
ADMIN_USERNAME = os.getenv('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', 'cilacap2024')


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()

    if username == ADMIN_USERNAME and password == ADMIN_PASSWORD:
        session['is_admin'] = True
        session['username'] = username
        return jsonify({'success': True, 'message': 'Login berhasil'})
    return jsonify({'success': False, 'message': 'Username atau password salah'}), 401


@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True, 'message': 'Logout berhasil'})


@auth_bp.route('/check', methods=['GET'])
def check():
    is_admin = session.get('is_admin', False)
    return jsonify({'is_admin': is_admin, 'username': session.get('username')})