import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';

function Prediksi() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('');
  const [metode, setMetode] = useState('arima');
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
  }, []);

  const handlePrediksi = () => {
    if (!selectedKec) return alert('Pilih kecamatan dulu!');
    setLoading(true);
    setHasil(null);
    getPrediksi(selectedKec, metode, 4)
      .then(res => {
        setHasil(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const buildChartData = () => {
    if (!hasil) return [];
    const data = [];
    hasil.periode_training.forEach((p, i) => {
      data.push({ periode: p, aktual: null, prediksi: null });
    });
    hasil.periode_testing.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: null,
        prediksi: Math.round(hasil.pred_testing[i])
      });
    });
    hasil.periode_forecast.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: null,
        prediksi: Math.round(hasil.hasil_prediksi[i]),
        forecast: Math.round(hasil.hasil_prediksi[i])
      });
    });
    return data;
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Prediksi Pertumbuhan Penduduk</h1>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <select
          value={selectedKec}
          onChange={e => setSelectedKec(e.target.value)}
          style={{ padding: '8px', fontSize: '14px' }}
        >
          <option value="">-- Pilih Kecamatan --</option>
          {kecamatan.map(k => (
            <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
          ))}
        </select>

        <select
          value={metode}
          onChange={e => setMetode(e.target.value)}
          style={{ padding: '8px', fontSize: '14px' }}
        >
          <option value="arima">ARIMA</option>
          <option value="des">Double Exponential Smoothing</option>
        </select>

        <button
          onClick={handlePrediksi}
          style={{ padding: '8px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Prediksi
        </button>
      </div>

      {loading && <p>Menghitung prediksi...</p>}

      {hasil && (
        <div>
          <h2>Hasil Prediksi — {hasil.metode}</h2>

          <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div style={{ padding: '15px', background: '#f0f9ff', borderRadius: '8px' }}>
              <strong>MAE</strong><br />{hasil.evaluasi.MAE.toLocaleString()}
            </div>
            <div style={{ padding: '15px', background: '#f0fdf4', borderRadius: '8px' }}>
              <strong>RMSE</strong><br />{hasil.evaluasi.RMSE.toLocaleString()}
            </div>
            <div style={{ padding: '15px', background: '#fefce8', borderRadius: '8px' }}>
              <strong>MAPE</strong><br />{hasil.evaluasi.MAPE}%
            </div>
          </div>

          <h3>Prediksi ke Depan</h3>
          <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', marginBottom: '20px' }}>
            <thead>
              <tr style={{ background: '#e2e8f0' }}>
                <th>Periode</th>
                <th>Jumlah Penduduk (Prediksi)</th>
              </tr>
            </thead>
            <tbody>
              {hasil.periode_forecast.map((p, i) => (
                <tr key={p}>
                  <td>{p}</td>
                  <td>{Math.round(hasil.hasil_prediksi[i]).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Grafik Prediksi Testing</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={buildChartData()}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="periode" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="prediksi" stroke="#2563eb" name="Prediksi" dot={true} />
              <Line type="monotone" dataKey="forecast" stroke="#16a34a" name="Forecast" dot={true} strokeDasharray="5 5" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default Prediksi;