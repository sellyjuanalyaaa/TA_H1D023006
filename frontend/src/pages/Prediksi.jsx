import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';

function Prediksi() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [metode, setMetode] = useState('arima');
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
  }, []);

  // Auto-load saat pertama kali + saat kecamatan/metode berubah
  useEffect(() => {
    if (!selectedKec) return;
    jalankanPrediksi(selectedKec, metode);
  }, [selectedKec, metode]);

  const jalankanPrediksi = (kecId, met) => {
    setLoading(true);
    setHasil(null);
    setError(null);
    getPrediksi(kecId, met, 6)
      .then(res => {
        setHasil(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError('Gagal memuat prediksi. Pastikan backend berjalan.');
        setLoading(false);
      });
  };

  const buildChartData = () => {
    if (!hasil) return [];
    const data = [];

    const aktualTraining = hasil.data_training ?? [];
    const aktualTesting  = hasil.data_testing  ?? [];

    // Data aktual training
    hasil.periode_training.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTraining[i] ?? null,
        prediksi_testing: null,
        forecast: null
      });
    });

    // Data testing: aktual vs prediksi
    hasil.periode_testing.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTesting[i] ?? null,
        prediksi_testing: hasil.pred_testing?.[i] != null ? Math.round(hasil.pred_testing[i]) : null,
        forecast: null
      });
    });

    // Forecast ke depan
    hasil.periode_forecast.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: null,
        prediksi_testing: null,
        forecast: hasil.hasil_prediksi?.[i] != null ? Math.round(hasil.hasil_prediksi[i]) : null
      });
    });

    return data;
  };

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif', maxWidth: '1100px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '4px' }}>Prediksi Pertumbuhan Penduduk</h1>
      <p style={{ color: '#666', marginBottom: '24px' }}>Kabupaten Cilacap — Model ARIMA & Double Exponential Smoothing</p>

      {/* Filter */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px', alignItems: 'center' }}>
        <select
          value={selectedKec}
          onChange={e => setSelectedKec(e.target.value)}
          style={{ padding: '8px 14px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc', minWidth: '200px' }}
        >
          <option value="">-- Pilih Kecamatan --</option>
          {kecamatan.map(k => (
            <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
          ))}
        </select>

        <select
          value={metode}
          onChange={e => setMetode(e.target.value)}
          style={{ padding: '8px 14px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }}
        >
          <option value="arima">ARIMA</option>
          <option value="des">Double Exponential Smoothing</option>
        </select>

        <button
          onClick={() => jalankanPrediksi(selectedKec, metode)}
          disabled={loading || !selectedKec}
          style={{
            padding: '8px 20px', background: '#2563eb', color: 'white',
            border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '14px'
          }}
        >
          {loading ? 'Menghitung...' : 'Hitung Ulang'}
        </button>
      </div>

      {loading && <p style={{ color: '#888' }}>⏳ Menghitung prediksi...</p>}
      {error  && <p style={{ color: '#dc2626' }}>{error}</p>}

      {hasil && (
        <div>
          <h2 style={{ marginBottom: '16px' }}>
            Hasil Prediksi — <span style={{ color: '#2563eb' }}>{hasil.metode?.toUpperCase()}</span>
          </h2>

          {/* Evaluasi */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
            {[
              { label: 'MAE',  value: hasil.evaluasi?.MAE?.toLocaleString('id-ID', { maximumFractionDigits: 2 }), color: '#dbeafe' },
              { label: 'RMSE', value: hasil.evaluasi?.RMSE?.toLocaleString('id-ID', { maximumFractionDigits: 2 }), color: '#dcfce7' },
              { label: 'MAPE', value: `${hasil.evaluasi?.MAPE}%`, color: '#fef9c3' },
            ].map(e => (
              <div key={e.label} style={{ padding: '14px 20px', background: e.color, borderRadius: '8px', minWidth: '120px' }}>
                <div style={{ fontSize: '12px', color: '#555', marginBottom: '4px' }}>{e.label}</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{e.value}</div>
              </div>
            ))}
          </div>

          {/* Grafik */}
          <h3 style={{ marginBottom: '8px' }}>Grafik Aktual vs Prediksi</h3>
          <ResponsiveContainer width="100%" height={320} style={{ marginBottom: '28px' }}>
            <LineChart data={buildChartData()} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="periode" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={v => v ? v.toLocaleString('id-ID') : ''} />
              <Tooltip formatter={v => v ? v.toLocaleString('id-ID') : '-'} />
              <Legend />
              <Line type="monotone" dataKey="aktual"           stroke="#64748b" name="Aktual"            dot strokeWidth={2} connectNulls={false} />
              <Line type="monotone" dataKey="prediksi_testing" stroke="#2563eb" name="Prediksi Testing"  dot strokeWidth={2} connectNulls={false} />
              <Line type="monotone" dataKey="forecast"         stroke="#16a34a" name="Forecast"          dot strokeWidth={2} strokeDasharray="5 5" connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>

          {/* Tabel forecast */}
          <h3 style={{ marginBottom: '8px' }}>Hasil Prediksi ke Depan</h3>
          <table style={{ borderCollapse: 'collapse', fontSize: '14px', marginBottom: '24px' }}>
            <thead>
              <tr style={{ background: '#1e40af', color: 'white' }}>
                <th style={{ padding: '10px 20px' }}>Periode</th>
                <th style={{ padding: '10px 20px' }}>Jumlah Penduduk (Prediksi)</th>
              </tr>
            </thead>
            <tbody>
              {hasil.periode_forecast.map((p, i) => (
                <tr key={p} style={{ background: i % 2 === 0 ? '#f8fafc' : 'white', textAlign: 'center' }}>
                  <td style={{ padding: '8px 20px', borderBottom: '1px solid #e2e8f0' }}>{p}</td>
                  <td style={{ padding: '8px 20px', borderBottom: '1px solid #e2e8f0', fontWeight: 600 }}>
                    {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Prediksi;