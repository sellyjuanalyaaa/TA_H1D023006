// API calls khusus admin
// Base URL — sesuaikan dengan yang sudah ada di api/index.js
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const fetchAdmin = async (path, options = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',   // kirim cookie session
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(err.error || err.message || 'Request gagal');
    error.status = res.status;
    throw error;
  }
  return res.json();
};

// ─── Auth ──────────────────────────────────────────────────────────────────
export const login = (username, password) =>
  fetchAdmin('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

export const logout = () =>
  fetchAdmin('/auth/logout', { method: 'POST' });

export const checkAuth = () =>
  fetchAdmin('/auth/check');

// ─── Kelola Data Penduduk ───────────────────────────────────────────────────
export const getAdminDataPenduduk = (kecamatan_id) =>
  fetchAdmin(`/admin/data-penduduk${kecamatan_id ? `?kecamatan_id=${kecamatan_id}` : ''}`);

export const tambahDataPenduduk = (payload) =>
  fetchAdmin('/admin/data-penduduk', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateDataPenduduk = (id, payload) =>
  fetchAdmin(`/admin/data-penduduk/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const hapusDataPenduduk = (id) =>
  fetchAdmin(`/admin/data-penduduk/${id}`, { method: 'DELETE' });

// ─── Evaluasi Model ─────────────────────────────────────────────────────────
export const evaluasiModel = (kecamatan_id) =>
  fetchAdmin(`/admin/evaluasi/${kecamatan_id}`);

export const evaluasiSemuaModel = () =>
  fetchAdmin('/admin/evaluasi-semua');

export const hitungUlangEvaluasiCV = (kecamatan_id = null) =>
  fetchAdmin('/admin/evaluasi-cv/hitung-ulang', {
    method: 'POST',
    body: JSON.stringify(kecamatan_id ? { kecamatan_id } : {}),
  });

export const getStatusEvaluasiCV = () =>
  fetchAdmin('/admin/evaluasi-cv/status');

// ─── Analisis Statistik (Outlier & ADF) ─────────────────────────────────────
export const getAnalisisOutlier = () =>
  fetchAdmin('/admin/analisis/outlier');

export const getAnalisisAdf = () =>
  fetchAdmin('/admin/analisis/adf');

// ─── Unduh ───────────────────────────────────────────────────────────────────
// Untuk download file, buka URL langsung (bukan fetch JSON)
export const urlUnduhPrediksiCSV = (n_forecast = 6) =>
  `${BASE_URL}/admin/unduh/prediksi-csv?n_forecast=${n_forecast}`;

export const urlUnduhDataCSV = (kecamatan_id) =>
  `${BASE_URL}/admin/unduh/data-penduduk-csv${kecamatan_id ? `?kecamatan_id=${kecamatan_id}` : ''}`;

export const urlTemplateDataCSV = () =>
  `${BASE_URL}/admin/template/data-penduduk-csv`;

export const importDataPendudukCSV = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE_URL}/admin/import/data-penduduk-csv`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(
      res.status === 401
        ? 'Sesi admin habis atau belum login. Silakan login kembali.'
        : (data.error || data.message || `Gagal mengimport CSV (${res.status})`)
    );
    error.status = res.status;
    throw error;
  }
  return data;
};