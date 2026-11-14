import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';

function Perbandingan() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [hasilArima, setHasilArima] = useState(null);
  const [hasilDes, setHasilDes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [namaKec, setNamaKec] = useState('Kedungreja');

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
  }, []);

  // Auto-load saat pertama kali + saat kecamatan berubah
  useEffect(() => {
    if (!selectedKec) return;
    jalankanBandingkan(selectedKec);
  }, [selectedKec]);

  const jalankanBandingkan = (kecId) => {
    setLoading(true);
    setHasilArima(null);
    setHasilDes(null);

    Promise.all([
      getPrediksi(kecId, 'arima', 6),
      getPrediksi(kecId, 'des', 6)
    ]).then(([resArima, resDes]) => {
      setHasilArima(resArima.data);
      setHasilDes(resDes.data);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  };

  const handleKecChange = (e) => {
    const id = e.target.value;
    setSelectedKec(id);
    const kec = kecamatan.find(k => String(k.id) === id);
    setNamaKec(kec ? kec.nama_kecamatan : '');
  };

  const pemenang = () => {
    if (!hasilArima || !hasilDes) return null;
    return hasilArima.evaluasi.MAPE <= hasilDes.evaluasi.MAPE ? 'ARIMA' : 'DES';
  };

  // Data untuk bar chart perbandingan evaluasi — pisah MAE/RMSE dan MAPE
  const chartMaeRmse = hasilArima && hasilDes ? [
    { metrik: 'MAE',  ARIMA: hasilArima.evaluasi.MAE,  DES: hasilDes.evaluasi.MAE  },
    { metrik: 'RMSE', ARIMA: hasilArima.evaluasi.RMSE, DES: hasilDes.evaluasi.RMSE },
  ] : [];
  const chartMape = hasilArima && hasilDes ? [
    { metrik: 'MAPE', ARIMA: hasilArima.evaluasi.MAPE, DES: hasilDes.evaluasi.MAPE },
  ] : [];

  // Data untuk bar chart forecast
  const chartForecast = hasilArima && hasilDes
    ? hasilArima.periode_forecast.map((p, i) => ({
        periode: p,
        ARIMA: Math.round(hasilArima.hasil_prediksi[i]),
        DES: Math.round(hasilDes.hasil_prediksi[i]),
      }))
    : [];

  const MetodeCard = ({ hasil, warna }) => {
    if (!hasil) return null;
    const isBest = pemenang() === hasil.metode;
    return (
      <div style={{
        flex: 1, border: `2px solid ${isBest ? '#16a34a' : '#e2e8f0'}`,
        borderRadius: '10px', padding: '20px', position: 'relative',
        background: isBest ? '#f0fdf4' : 'white'
      }}>
        {isBest && (
          <span style={{
            position: 'absolute', top: '-12px', left: '16px',
            background: '#16a34a', color: 'white', fontSize: '11px',
            padding: '2px 10px', borderRadius: '999px', fontWeight: 600
          }}>
            ✓ Terbaik
          </span>
        )}
        <h3 style={{ marginTop: 0, color: warna }}>{hasil.metode}</h3>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          {[
            { label: 'MAE',  val: hasil.evaluasi.MAE.toLocaleString('id-ID'),  bg: '#dbeafe' },
            { label: 'RMSE', val: hasil.evaluasi.RMSE.toLocaleString('id-ID'), bg: '#dcfce7' },
            { label: 'MAPE', val: `${hasil.evaluasi.MAPE}%`,                   bg: '#fef9c3' },
          ].map(e => (
            <div key={e.label} style={{ padding: '8px', background: e.bg, borderRadius: '6px', flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>{e.label}</div>
              <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{e.val}</div>
            </div>
          ))}
        </div>

        <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: warna, color: 'white' }}>
              <th style={{ padding: '8px 12px', textAlign: 'left' }}>Periode</th>
              <th style={{ padding: '8px 12px', textAlign: 'right' }}>Prediksi</th>
            </tr>
          </thead>
          <tbody>
            {hasil.periode_forecast.map((p, i) => (
              <tr key={p} style={{ background: i % 2 === 0 ? '#f8fafc' : 'white' }}>
                <td style={{ padding: '7px 12px', borderBottom: '1px solid #e2e8f0' }}>{p}</td>
                <td style={{ padding: '7px 12px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 600 }}>
                  {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif', maxWidth: '1100px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '4px' }}>Perbandingan ARIMA vs DES</h1>
      <p style={{ color: '#666', marginBottom: '24px' }}>Bandingkan akurasi kedua metode prediksi per kecamatan</p>

      {/* Filter */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
        <select
          value={selectedKec}
          onChange={handleKecChange}
          style={{ padding: '8px 14px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc', minWidth: '200px' }}
        >
          <option value="">-- Pilih Kecamatan --</option>
          {kecamatan.map(k => (
            <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
          ))}
        </select>

        <button
          onClick={() => jalankanBandingkan(selectedKec)}
          disabled={loading || !selectedKec}
          style={{
            padding: '8px 20px', background: '#7c3aed', color: 'white',
            border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '14px'
          }}
        >
          {loading ? 'Menghitung...' : 'Bandingkan Ulang'}
        </button>
      </div>

      {loading && <p style={{ color: '#888' }}>⏳ Menghitung kedua metode...</p>}

      {hasilArima && hasilDes && (
        <div>
          {/* Banner pemenang */}
          <div style={{
            padding: '12px 20px', background: '#dcfce7', borderRadius: '8px',
            marginBottom: '24px', color: '#166534', fontSize: '15px'
          }}>
            ✅ Metode terbaik untuk Kecamatan <strong>{namaKec}</strong>:{' '}
            <strong>{pemenang()}</strong> (MAPE lebih rendah)
          </div>

          {/* Card dua metode */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '32px', flexWrap: 'wrap' }}>
            <MetodeCard hasil={hasilArima} warna="#2563eb" />
            <MetodeCard hasil={hasilDes}   warna="#7c3aed" />
          </div>

          {/* Bar chart MAE & RMSE */}
          <h3 style={{ marginBottom: '8px' }}>Perbandingan Metrik Evaluasi</h3>
          <div style={{ display: 'flex', gap: '16px', marginBottom: '32px', flexWrap: 'wrap' }}>
            <div style={{ flex: 2, minWidth: '260px' }}>
              <p style={{ margin: '0 0 4px', fontSize: '13px', color: '#555' }}>MAE & RMSE</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartMaeRmse} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="metrik" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ARIMA" fill="#2563eb" name="ARIMA" />
                  <Bar dataKey="DES"   fill="#7c3aed" name="DES"   />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, minWidth: '180px' }}>
              <p style={{ margin: '0 0 4px', fontSize: '13px', color: '#555' }}>MAPE (%)</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartMape} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="metrik" />
                  <YAxis tickFormatter={v => `${v}%`} />
                  <Tooltip formatter={v => `${v}%`} />
                  <Legend />
                  <Bar dataKey="ARIMA" fill="#2563eb" name="ARIMA" />
                  <Bar dataKey="DES"   fill="#7c3aed" name="DES"   />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bar chart forecast */}
          <h3 style={{ marginBottom: '8px' }}>Perbandingan Hasil Forecast</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartForecast} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="periode" />
              <YAxis tickFormatter={v => v.toLocaleString('id-ID')} />
              <Tooltip formatter={v => v.toLocaleString('id-ID')} />
              <Legend />
              <Bar dataKey="ARIMA" fill="#2563eb" name="ARIMA" />
              <Bar dataKey="DES"   fill="#7c3aed" name="DES"   />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default Perbandingan;