import { useState, useEffect } from 'react';
import { getKecamatan } from '../api';

function Dashboard() {
  const [kecamatan, setKecamatan] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getKecamatan()
      .then(res => {
        setKecamatan(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  return (
    <div style={{ padding: '20px' }}>
      <h1>Sistem Prediksi Pertumbuhan Penduduk Kabupaten Cilacap</h1>
      <h2>Daftar Kecamatan</h2>
      {loading ? (
        <p>Loading...</p>
      ) : (
        <ul>
          {kecamatan.map(k => (
            <li key={k.id}>{k.nama_kecamatan}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default Dashboard;