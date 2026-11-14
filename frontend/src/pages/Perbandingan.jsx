import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';

function Perbandingan() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('');
  const [hasilArima, setHasilArima] = useState(null);
  const [hasilDes, setHasilDes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [namaKec, setNamaKec] = useState('');

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
  }, []);

  const handleBandingkan = () => {
    if (!selectedKec) return alert('Pilih kecamatan dulu!');
    setLoading(true);
    setHasilArima(null);
    setHasilDes(null);

    const kec = kecamatan.find(k => k.id === parseInt(selectedKec));
    setNamaKec(kec ? kec.nama_kecamatan : '');

    Promise.all([
      getPrediksi(selectedKec, 'arima', 4),
      getPrediksi(selectedKec, 'des', 4)
    ]).then(([resArima, resDes]) => {
      setHasilArima(resArima.data);
      setHasilDes(resDes.data);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  };

  const MetodeCard = ({ hasil }) => {
    if (!hasil) return null;
    return (
      <div style={{ flex: 1, border: '1px solid #e2e8f0', borderRadius: '8px', padding: '20px' }}>
        <h3 style={{ marginTop: 0 }}>{hasil.metode}</h3>
        
        <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
          <div style={{ padding: '10px', background: '#f0f9ff', borderRadius: '6px', flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#64748b' }}>MAE</div>
            <div style={{ fontWeight: 'bold' }}>{hasil.evaluasi.MAE.toLocaleString()}</div>
          </div>
          <div style={{ padding: '10px', background: '#f0fdf4', borderRadius: '6px', flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#64748b' }}>RMSE</div>
            <div style={{ fontWeight: 'bold' }}>{hasil.evaluasi.RMSE.toLocaleString()}</div>
          </div>
          <div style={{ padding: '10px', background: '#fefce8', borderRadius: '6px', flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#64748b' }}>MAPE</div>
            <div style={{ fontWeight: 'bold' }}>{hasil.evaluasi.MAPE}%</div>
          </div>
        </div>

        <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ background: '#e2e8f0' }}>
              <th>Periode</th>
              <th>Prediksi</th>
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
      </div>
    );
  };

  const pemenang = () => {
    if (!hasilArima || !hasilDes) return null;
    return hasilArima.evaluasi.MAPE <= hasilDes.evaluasi.MAPE ? 'ARIMA' : 'DES';
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Perbandingan ARIMA vs DES</h1>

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

        <button
          onClick={handleBandingkan}
          style={{ padding: '8px 20px', background: '#7c3aed', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Bandingkan
        </button>
      </div>

      {loading && <p>Menghitung kedua metode...</p>}

      {hasilArima && hasilDes && (
        <div>
          <div style={{
            padding: '12px 20px',
            background: '#dcfce7',
            borderRadius: '8px',
            marginBottom: '20px',
            fontWeight: 'bold',
            color: '#166534'
          }}>
            ✅ Metode terbaik untuk Kecamatan {namaKec}: <strong>{pemenang()}</strong> (MAPE lebih rendah)
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            <MetodeCard hasil={hasilArima} />
            <MetodeCard hasil={hasilDes} />
          </div>
        </div>
      )}
    </div>
  );
}

export default Perbandingan;