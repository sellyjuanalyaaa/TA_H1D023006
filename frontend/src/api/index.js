import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:5000',
  withCredentials: true,
});

export const getKecamatan = () => API.get('/api/kecamatan');
export const getKecamatanProfil = (kecamatan_id) => API.get(`/api/kecamatan/${kecamatan_id}/profil`);
export const getDataPenduduk = (kecamatan_id) => API.get(`/api/data-penduduk/${kecamatan_id}`);
export const getPrediksi = (kecamatan_id, metode, n_forecast = 4) =>
  API.get(`/api/prediksi/${kecamatan_id}?metode=${metode}&n_forecast=${n_forecast}`);