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

export const downloadLaporanPdf = async (kecamatan_id = null, n_forecast = 6) => {
  const params = new URLSearchParams({ n_forecast: String(n_forecast) });
  if (kecamatan_id) params.append('kecamatan_id', String(kecamatan_id));
  const url = `http://localhost:5000/api/laporan/pdf?${params.toString()}`;

  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error || `Gagal mengunduh laporan PDF (${res.status})`);
  }

  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="?([^";]+)"?/i);
  const filename = match
    ? match[1]
    : kecamatan_id
      ? `laporan_penduduk_kecamatan_${kecamatan_id}.pdf`
      : 'laporan_penduduk_cilacap.pdf';

  const blob = await res.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
  return filename;
};