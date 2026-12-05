import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker } from 'react-leaflet';
import L from 'leaflet';
import { getKecamatan, getDataPenduduk, getPrediksi, downloadLaporanPdf } from '../api';
import 'leaflet/dist/leaflet.css';
import {
  Users,
  TrendingUp,
  Layers,
  Loader2,
  Info,
  MousePointerClick,
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  FileDown,
} from 'lucide-react';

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

  // State panel detail kanan saat kecamatan diklik
  const [selectedKec, setSelectedKec] = useState(null);
  const [loadingPred, setLoadingPred] = useState(false);
  const [errorPred, setErrorPred] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleUnduhPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadLaporanPdf(selectedKec ? selectedKec.id : null, 6);
    } catch (e) {
      alert(e.message || 'Gagal mengunduh laporan PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };
  const prediksiCacheRef = useRef({});
  const selectedIdRef = useRef(null);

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

  const getColorLaju = (laju) => {
    if (laju === null || laju === undefined) return '#cccccc';
    if (laju > 2)    return '#7f1d1d';
    if (laju > 1)    return '#dc2626';
    if (laju > 0.5)  return '#f97316';
    if (laju > 0)    return '#fbbf24';
    if (laju === 0)  return '#e5e7eb';
    if (laju > -0.5) return '#86efac';
    if (laju > -1)   return '#22c55e';
    return '#15803d';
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
    return { fillColor, weight: 1.5, color: '#ffffff', fillOpacity: 0.82 };
  };

  const handleSelectKec = async (kec) => {
    setSelectedKec(kec);
    selectedIdRef.current = kec.id;
    setErrorPred(null);

    if (prediksiCacheRef.current[kec.id]) {
      setLoadingPred(false);
      return;
    }

    setLoadingPred(true);
    try {
      const [resArima, resDes] = await Promise.all([
        getPrediksi(kec.id, 'arima', 6),
        getPrediksi(kec.id, 'des', 6)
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

      prediksiCacheRef.current = { ...prediksiCacheRef.current, [kec.id]: pred };
      setPrediksiCache(prev => ({ ...prev, [kec.id]: pred }));
      if (selectedIdRef.current === kec.id) {
        setLoadingPred(false);
      }
    } catch (e) {
      if (selectedIdRef.current === kec.id) {
        setErrorPred('Gagal memuat prediksi untuk kecamatan ini.');
        setLoadingPred(false);
      }
    }
  };

  const onEachFeature = (feature, layer) => {
    const kec = findKec(feature);
    if (!kec) return;

    layer.on('click', () => {
      handleSelectKec(kec);
    });
  };

  const legendaJumlah = [
    { color: '#1d4ed8', label: '> 150.000 jiwa' },
    { color: '#3b82f6', label: '100.001 - 150.000 jiwa' },
    { color: '#60a5fa', label: '75.001 - 100.000 jiwa' },
    { color: '#86efac', label: '50.001 - 75.000 jiwa' },
    { color: '#4ade80', label: '30.001 - 50.000 jiwa' },
    { color: '#bbf7d0', label: '≤ 30.000 jiwa' },
    { color: '#cccccc', label: 'Tidak ada data' },
  ];

  const legendaLaju = [
    { color: '#7f1d1d', label: '> 2% (tumbuh pesat)' },
    { color: '#dc2626', label: '1% - 2%' },
    { color: '#f97316', label: '0.5% - 1%' },
    { color: '#fbbf24', label: '0% - 0.5%' },
    { color: '#e5e7eb', label: '0% (stabil)' },
    { color: '#86efac', label: '0% - -0.5%' },
    { color: '#22c55e', label: '-0.5% - -1%' },
    { color: '#15803d', label: '< -1% (turun)' },
    { color: '#cccccc', label: 'Tidak ada data' },
  ];

  const selectedInfo = selectedKec ? pendudukMap[selectedKec.id] : null;
  const selectedPred = selectedKec ? prediksiCache[selectedKec.id] : null;
  const totalLuas = kecamatan.reduce((sum, k) => sum + (Number(k.luas_wilayah_km2) || 0), 0);
  const totalLuasFormatted = totalLuas > 0
    ? `${totalLuas.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km²`
    : '2.249,28 km²';

  return (
    <div className="min-h-screen bg-batik-teal py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-5">

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 text-white">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Peta Persebaran Penduduk Kabupaten Cilacap
            </h1>
            <p className="text-sm text-teal-100 mt-1">
              Klik kecamatan pada peta untuk melihat data penduduk, laju pertumbuhan, dan prediksi 6 semester ke depan di panel kanan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            <div className="inline-flex p-1 rounded-xl bg-[#034A4A] border border-white/20">
              <button
                type="button"
                onClick={() => setMode('jumlah')}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'jumlah'
                    ? 'bg-white text-[#046161] shadow-xs'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                Jumlah Penduduk
              </button>
              <button
                type="button"
                onClick={() => setMode('laju')}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'laju'
                    ? 'bg-white text-[#046161] shadow-xs'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
                Laju Pertumbuhan
              </button>
            </div>

            <button
              type="button"
              onClick={handleUnduhPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#C8B682] hover:bg-[#d6c596] disabled:opacity-60 text-[#0F172A] text-xs sm:text-sm font-extrabold shadow-xs transition-colors"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {downloadingPdf
                  ? 'Membuat PDF...'
                  : selectedKec
                    ? `Unduh PDF ${selectedKec.nama_kecamatan}`
                    : 'Unduh PDF Kabupaten'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 flex flex-col">
            <div className="rounded-2xl border-2 border-[#C8B682] bg-[#0B6A6A]/70 p-2.5 sm:p-3 shadow-xl flex-1 flex flex-col">
              {loading && (
                <div className="mb-2.5 flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 text-[#046161] text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memuat data peta...
                </div>
              )}

              <div className="relative z-0 isolate rounded-2xl overflow-hidden border border-white/20 flex-1 min-h-[560px]">
                <MapContainer center={[-7.4, 108.98]} zoom={9} style={{ height: '100%', minHeight: '560px', width: '100%' }}>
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

              <div className="pt-2.5 pb-1 text-center text-xs italic text-teal-100/85">
                Peta Interaktif 24 Kecamatan Kabupaten Cilacap
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-xl flex flex-col gap-4">
            <div className="rounded-xl border border-[#046161]/40 px-4 py-2.5 text-center bg-[#FAFCFC]">
              <span className="text-xs sm:text-sm font-extrabold text-[#046161]">
                {selectedKec ? `Demografi Kec. ${selectedKec.nama_kecamatan}` : 'Detail Kecamatan'}
              </span>
            </div>

            {!selectedKec ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8 gap-3">
                <div className="w-14 h-14 rounded-xl bg-[#046161]/10 text-[#046161] flex items-center justify-center">
                  <MousePointerClick className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-slate-800">
                    Pilih Kecamatan pada Peta
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Klik salah satu wilayah kecamatan di sebelah kiri untuk menampilkan jumlah penduduk terbaru, laju pertumbuhan, serta prediksi 6 semester ke depan.
                  </p>
                </div>

                <div className="w-full mt-4 rounded-xl border border-[#046161]/20 p-4 bg-[#FAFCFC] text-left">
                  <div className="text-[11px] font-semibold text-slate-600">Keseluruhan Wilayah</div>
                  <div className="text-lg font-extrabold text-slate-900 mt-0.5">{totalLuasFormatted}</div>
                  <div className="text-xs font-semibold text-[#046161]">24 Kecamatan · Kabupaten Cilacap</div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-3.5 tabular-nums">
                <div className="rounded-xl border border-[#046161]/25 p-4 bg-[#FAFCFC]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-600">
                      Penduduk {selectedInfo?.periode || '-'}
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#046161]/10 text-[#046161] flex items-center justify-center">
                      <Users className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">
                    {selectedInfo?.jumlah ? selectedInfo.jumlah.toLocaleString('id-ID') : '-'}
                    <span className="text-xs font-semibold text-slate-600 ml-1.5">jiwa</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#046161]/25 p-4 bg-[#FAFCFC]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-600">Laju Pertumbuhan</span>
                    <span className="w-8 h-8 rounded-lg bg-[#C8B682]/25 text-[#5c4e24] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                  {selectedInfo?.laju !== null && selectedInfo?.laju !== undefined ? (
                    <div className="flex items-baseline gap-2 mt-1">
                      <span
                        className={`inline-flex items-center gap-0.5 text-2xl font-extrabold ${
                          selectedInfo.laju >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {selectedInfo.laju >= 0 ? (
                          <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="w-5 h-5" aria-hidden="true" />
                        )}
                        {selectedInfo.laju >= 0 ? '+' : ''}
                        {selectedInfo.laju}%
                      </span>
                      {selectedInfo.periodePrev && (
                        <span className="text-xs text-slate-600 font-medium">
                          vs {selectedInfo.periodePrev}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-lg font-bold text-slate-600">-</div>
                  )}
                </div>

                <div className="rounded-xl border border-[#046161]/25 p-4 bg-white flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#046161]">
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                      <span>
                        Prediksi {selectedPred ? selectedPred.metode : ''} 6 Semester
                      </span>
                    </div>
                    {selectedPred && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[#046161]/10 text-[#046161]">
                        MAPE {selectedPred.evaluasi.MAPE.toFixed(2)}%
                      </span>
                    )}
                  </div>

                  {loadingPred && (
                    <div className="flex-1 flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[#046161]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Menghitung prediksi...
                    </div>
                  )}

                  {!loadingPred && errorPred && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-3 text-xs text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {errorPred}
                    </div>
                  )}

                  {!loadingPred && !errorPred && selectedPred && (
                    <>
                      <div className="overflow-hidden rounded-xl border border-[#046161]/15">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#046161] text-white">
                              <th className="px-3 py-2 text-left font-bold">Periode</th>
                              <th className="px-3 py-2 text-right font-bold">Prediksi</th>
                              <th className="px-3 py-2 text-right font-bold">Selisih</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {selectedPred.hasil.map((p, idx) => {
                              const selisih = selectedInfo ? p.nilai - selectedInfo.jumlah : 0;
                              const tanda = selisih >= 0 ? '+' : '';
                              return (
                                <tr key={p.periode} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'}>
                                  <td className="px-3 py-2 font-medium text-slate-600">{p.periode}</td>
                                  <td className="px-3 py-2 text-right font-bold text-slate-900">
                                    {p.nilai.toLocaleString('id-ID')}
                                  </td>
                                  <td
                                    className={`px-3 py-2 text-right font-bold ${
                                      selisih >= 0 ? 'text-emerald-600' : 'text-red-600'
                                    }`}
                                  >
                                    {tanda}{selisih.toLocaleString('id-ID')}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="mt-3 text-[11px] text-slate-500 flex items-center justify-between">
                        <span>
                          Metode terpilih: <strong className="text-[#046161]">{selectedPred.metode}</strong>
                        </span>
                        <span>Akurasi terbaik</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-xl border border-[#046161]/20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#046161]" aria-hidden="true" />
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  {mode === 'jumlah' ? 'Keterangan: Legenda Jumlah Penduduk' : 'Keterangan: Legenda Laju Pertumbuhan'}
                </h2>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                {(mode === 'jumlah' ? legendaJumlah : legendaLaju).map(item => (
                  <div key={item.label} className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                    <span
                      className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                      style={{ background: item.color }}
                    />
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:max-w-xs rounded-2xl bg-[#046161]/8 border border-[#046161]/15 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed shrink-0">
              <Info className="w-4 h-4 text-[#046161] shrink-0 mt-0.5" />
              <span>
                Wilayah Kabupaten Cilacap seluas <strong>{totalLuasFormatted}</strong> (24 kecamatan). Klik poligon mana pun untuk melihat detail di panel kanan.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Peta;
