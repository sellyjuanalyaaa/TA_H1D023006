import os
from flask import Blueprint, request, jsonify, session

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

ADMIN_USERNAME = os.getenv('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', 'cilacap2024')


@auth_bp.route('/login', methods=['POST'])
def login():
    body = request.get_json()
    username = body.get('username', '')
    password = body.get('password', '')

    if username == ADMIN_USERNAME and password == ADMIN_PASSWORD:
        session['is_admin'] = True
        session.permanent = True
        return jsonify({'success': True, 'message': 'Login berhasil'})

    return jsonify({'error': 'Username atau password salah'}), 401


@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True, 'message': 'Logout berhasil'})


@auth_bp.route('/check', methods=['GET'])
def check():
    return jsonify({'is_admin': bool(session.get('is_admin'))})