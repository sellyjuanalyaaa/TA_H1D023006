import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker } from 'react-leaflet';
import L from 'leaflet';
import { getKecamatan, getDataPenduduk, getPrediksi } from '../api';
import 'leaflet/dist/leaflet.css';

function getCentroid(feature) {
  try {
    let coords;
    if (feature.geometry.type === 'Polygon') coords = feature.geometry.coordinates[0];
    else if (feature.geometry.type === 'MultiPolygon') coords = feature.geometry.coordinates[0][0];
    else return null;
    const lats = coords.map(c => c[1]);
    const lngs = coords.map(c => c[0]);
    return [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  } catch (e) { return null; }
}

function getLabelIcon(nama) {
  return L.divIcon({
    className: '',
    html: `<div style="font-size:9px;font-weight:700;color:#1e293b;
      text-shadow:1px 1px 0 #fff,-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff;
      white-space:nowrap;pointer-events:none;text-align:center;">${nama}</div>`,
    iconAnchor: [30, 0],
  });
}

function Peta() {
  const [geoData, setGeoData] = useState(null);
  const [kecamatan, setKecamatan] = useState([]);
  const [pendudukMap, setPendudukMap] = useState({});   // { kec_id: { nama, jumlah, periode, laju } }
  const [prediksiCache, setPrediksiCache] = useState({});
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('jumlah'); // 'jumlah' | 'laju'

  useEffect(() => {
    fetch('/cilacap_kecamatan.geojson').then(res => res.json()).then(data => setGeoData(data));

    getKecamatan().then(async res => {
      const kecList = res.data;
      setKecamatan(kecList);

      const map = {};
      await Promise.all(kecList.map(async kec => {
        try {
          const res2 = await getDataPenduduk(kec.id);
          const data = res2.data;
          if (data.length > 0) {
            const latest = data[data.length - 1];
            const prev = data.length > 1 ? data[data.length - 2] : null;

            // Hitung laju pertumbuhan antarsemester (%)
            const laju = prev
              ? ((latest.jumlah_penduduk - prev.jumlah_penduduk) / prev.jumlah_penduduk) * 100
              : null;

            map[kec.id] = {
              nama: kec.nama_kecamatan,
              jumlah: latest.jumlah_penduduk,
              periode: `Sem${latest.semester}-${latest.tahun}`,
              periodePrev: prev ? `Sem${prev.semester}-${prev.tahun}` : null,
              laju: laju !== null ? parseFloat(laju.toFixed(2)) : null,
            };
          }
        } catch (e) {}
      }));

      setPendudukMap(map);
      setLoading(false);
    });
  }, []);

  // ── Warna jumlah penduduk ──
  const getColorJumlah = (jumlah) => {
    if (!jumlah) return '#cccccc';
    if (jumlah > 150000) return '#1d4ed8';
    if (jumlah > 100000) return '#3b82f6';
    if (jumlah > 75000)  return '#60a5fa';
    if (jumlah > 50000)  return '#86efac';
    if (jumlah > 30000)  return '#4ade80';
    return '#bbf7d0';
  };

  // ── Warna laju pertumbuhan ──
  const getColorLaju = (laju) => {
    if (laju === null || laju === undefined) return '#cccccc';
    if (laju > 2)    return '#7f1d1d'; // merah tua — tumbuh sangat cepat
    if (laju > 1)    return '#dc2626';
    if (laju > 0.5)  return '#f97316';
    if (laju > 0)    return '#fbbf24';
    if (laju === 0)  return '#e5e7eb';
    if (laju > -0.5) return '#86efac'; // hijau — turun sedikit
    if (laju > -1)   return '#22c55e';
    return '#15803d';                  // hijau tua — turun signifikan
  };

  const findKec = (feature) => {
    const nama = feature.properties.nama_kecamatan;
    return kecamatan.find(k =>
      k.nama_kecamatan.replace(/\s+/g, '').toLowerCase() === nama.replace(/\s+/g, '').toLowerCase()
    );
  };

  const styleFeature = (feature) => {
    const kec = findKec(feature);
    const info = kec ? pendudukMap[kec.id] : null;
    const fillColor = mode === 'jumlah'
      ? getColorJumlah(info?.jumlah)
      : getColorLaju(info?.laju);
    return { fillColor, weight: 1.5, color: '#ffffff', fillOpacity: 0.8 };
  };

  const buatPopup = (kec, info, pred) => {
    const trendRows = pred.hasil.map(p => {
      const selisih = info ? p.nilai - info.jumlah : 0;
      const tanda = selisih >= 0 ? '+' : '';
      return `<tr>
        <td style="padding:4px 8px;color:#64748b">${p.periode}</td>
        <td style="padding:4px 8px;font-weight:600">${p.nilai.toLocaleString('id-ID')}</td>
        <td style="padding:4px 8px;color:${selisih >= 0 ? '#16a34a' : '#dc2626'}">${tanda}${selisih.toLocaleString('id-ID')}</td>
      </tr>`;
    }).join('');

    const lajuBadge = info?.laju !== null
      ? `<span style="color:${info.laju >= 0 ? '#16a34a' : '#dc2626'};font-weight:700">
          ${info.laju >= 0 ? '▲' : '▼'} ${Math.abs(info.laju)}%
        </span> <span style="color:#94a3b8;font-size:11px">vs ${info.periodePrev}</span>`
      : '<span style="color:#94a3b8">-</span>';

    return `
      <div style="font-family:sans-serif;font-size:13px;min-width:230px">
        <div style="font-size:15px;font-weight:700;margin-bottom:6px">${kec.nama_kecamatan}</div>

        <div style="background:#f1f5f9;border-radius:6px;padding:8px;margin-bottom:6px">
          <div style="font-size:11px;color:#64748b">Penduduk ${info?.periode || '-'}</div>
          <div style="font-size:18px;font-weight:700">${info?.jumlah?.toLocaleString('id-ID') || '-'} jiwa</div>
        </div>

        <div style="background:#f8fafc;border-radius:6px;padding:8px;margin-bottom:8px">
          <div style="font-size:11px;color:#64748b">Laju Pertumbuhan</div>
          <div style="font-size:15px;margin-top:2px">${lajuBadge}</div>
        </div>

        <div style="font-size:11px;font-weight:600;color:#1d4ed8;margin-bottom:4px">
          📈 Prediksi ${pred.metode} 3 Semester ke Depan
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>
            <tr style="background:#eff6ff">
              <th style="padding:4px 8px;text-align:left;color:#64748b">Periode</th>
              <th style="padding:4px 8px;text-align:left;color:#64748b">Prediksi</th>
              <th style="padding:4px 8px;text-align:left;color:#64748b">Selisih</th>
            </tr>
          </thead>
          <tbody>${trendRows}</tbody>
        </table>
        <div style="margin-top:6px;font-size:11px;color:#94a3b8">
          Metode terpilih: ${pred.metode} · MAPE: ${pred.evaluasi.MAPE.toFixed(2)}%
        </div>
      </div>
    `;
  };

  const onEachFeature = (feature, layer) => {
    const kec = findKec(feature);
    if (!kec) return;

    layer.on('click', async () => {
      const info = pendudukMap[kec.id];

      if (prediksiCache[kec.id]) {
        layer.bindPopup(buatPopup(kec, info, prediksiCache[kec.id])).openPopup();
        return;
      }

      layer.bindPopup(`
        <div style="font-family:sans-serif;padding:12px;min-width:200px">
          <strong>${kec.nama_kecamatan}</strong><br/>
          <span style="color:#3b82f6">⏳ Menghitung prediksi...</span>
        </div>
      `).openPopup();

      try {
        const [resArima, resDes] = await Promise.all([
          getPrediksi(kec.id, 'arima', 3),
          getPrediksi(kec.id, 'des', 3)
        ]);

        const pdArima = resArima.data;
        const pdDes = resDes.data;
        const pakaiArima = pdArima.evaluasi.MAPE <= pdDes.evaluasi.MAPE;
        const pd = pakaiArima ? pdArima : pdDes;
        const metode = pakaiArima ? 'ARIMA' : 'DES';

        const pred = {
          metode,
          hasil: pd.hasil_prediksi.map((val, i) => ({
            periode: pd.periode_forecast[i],
            nilai: Math.round(val)
          })),
          evaluasi: pd.evaluasi
        };

        setPrediksiCache(prev => ({ ...prev, [kec.id]: pred }));
        layer.bindPopup(buatPopup(kec, info, pred)).openPopup();
      } catch (e) {
        layer.bindPopup(`
          <div style="font-family:sans-serif;padding:12px">
            <strong>${kec.nama_kecamatan}</strong><br/>
            <span style="color:#dc2626">Gagal memuat prediksi</span>
          </div>
        `).openPopup();
      }
    });
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '4px' }}>Peta Persebaran Penduduk Kabupaten Cilacap</h1>
      <p style={{ color: '#64748b', marginBottom: '16px' }}>
        Klik kecamatan untuk melihat data penduduk dan prediksi 3 semester ke depan.
      </p>

      {/* Toggle mode */}
      <div style={{ marginBottom: '16px', display: 'flex', gap: '8px' }}>
        <button
          onClick={() => setMode('jumlah')}
          style={{
            padding: '6px 18px', borderRadius: '6px', border: 'none', cursor: 'pointer',
            fontWeight: 600, fontSize: '13px',
            background: mode === 'jumlah' ? '#1d4ed8' : '#e2e8f0',
            color: mode === 'jumlah' ? '#fff' : '#475569',
          }}
        >
          Jumlah Penduduk
        </button>
        <button
          onClick={() => setMode('laju')}
          style={{
            padding: '6px 18px', borderRadius: '6px', border: 'none', cursor: 'pointer',
            fontWeight: 600, fontSize: '13px',
            background: mode === 'laju' ? '#1d4ed8' : '#e2e8f0',
            color: mode === 'laju' ? '#fff' : '#475569',
          }}
        >
          Laju Pertumbuhan
        </button>
      </div>

      {loading && <p style={{ color: '#3b82f6' }}>⏳ Memuat data peta...</p>}

      <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
        <MapContainer center={[-7.4, 108.98]} zoom={9} style={{ height: '540px', width: '100%' }}>
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {geoData && kecamatan.length > 0 && !loading && (
            <>
              <GeoJSON
                key={mode + JSON.stringify(pendudukMap)}
                data={geoData}
                style={styleFeature}
                onEachFeature={onEachFeature}
              />
              {geoData.features.map((feature, i) => {
                const centroid = getCentroid(feature);
                if (!centroid) return null;
                return (
                  <Marker
                    key={i}
                    position={centroid}
                    icon={getLabelIcon(feature.properties.nama_kecamatan)}
                    interactive={false}
                  />
                );
              })}
            </>
          )}
        </MapContainer>
      </div>

      {/* Legenda */}
      <div style={{ marginTop: '16px' }}>
        {mode === 'jumlah' ? (
          <>
            <strong style={{ fontSize: '14px' }}>Legenda Jumlah Penduduk:</strong>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
              {[
                { color: '#1d4ed8', label: '> 150.000 jiwa' },
                { color: '#3b82f6', label: '100.001 - 150.000 jiwa' },
                { color: '#60a5fa', label: '75.001 - 100.000 jiwa' },
                { color: '#86efac', label: '50.001 - 75.000 jiwa' },
                { color: '#4ade80', label: '30.001 - 50.000 jiwa' },
                { color: '#bbf7d0', label: '≤ 30.000 jiwa' },
                { color: '#cccccc', label: 'Tidak ada data' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                  <div style={{ width: '18px', height: '18px', background: item.color, border: '1px solid #ccc', borderRadius: '3px' }} />
                  {item.label}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <strong style={{ fontSize: '14px' }}>Legenda Laju Pertumbuhan:</strong>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
              {[
                { color: '#7f1d1d', label: '> 2% (tumbuh pesat)' },
                { color: '#dc2626', label: '1% - 2%' },
                { color: '#f97316', label: '0.5% - 1%' },
                { color: '#fbbf24', label: '0% - 0.5%' },
                { color: '#e5e7eb', label: '0% (stabil)' },
                { color: '#86efac', label: '0% - -0.5%' },
                { color: '#22c55e', label: '-0.5% - -1%' },
                { color: '#15803d', label: '< -1% (turun)' },
                { color: '#cccccc', label: 'Tidak ada data' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                  <div style={{ width: '18px', height: '18px', background: item.color, border: '1px solid #ccc', borderRadius: '3px' }} />
                  {item.label}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Peta;