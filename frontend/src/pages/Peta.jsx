import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { getKecamatan, getDataPenduduk, getPrediksi, downloadLaporanPdf } from '../api';
import { getAkurasiInfo, formatPeriodePanjang } from '../utils/plainLanguage';
import DisclaimerNote from '../components/DisclaimerNote';
import 'leaflet/dist/leaflet.css';
import { Loader2, AlertCircle, FileDown, RotateCcw } from 'lucide-react';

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

function getLabelIcon(nama, isSelected = false) {
  if (isSelected) {
    return L.divIcon({
      className: '',
      html: `<div style="font-size:10.5px;font-weight:800;color:#ffffff;background:#046161;
        border:1.5px solid #C8B682;border-radius:999px;padding:2px 8px;
        box-shadow:0 3px 10px rgba(3,59,59,0.4);white-space:nowrap;pointer-events:none;
        transform:translate(-50%,-50%);display:inline-block;">${nama}</div>`,
      iconAnchor: [0, 0],
    });
  }
  return L.divIcon({
    className: '',
    html: `<div style="font-size:9px;font-weight:700;color:#1c1917;
      text-shadow:1px 1px 0 #fff,-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff;
      white-space:nowrap;pointer-events:none;text-align:center;">${nama}</div>`,
    iconAnchor: [30, 0],
  });
}

function MapFocusController({ selectedFeature, resetSignal }) {
  const map = useMap();

  useEffect(() => {
    if (!selectedFeature) return;
    try {
      const bounds = L.geoJSON(selectedFeature).getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [55, 55], maxZoom: 11, duration: 0.55 });
      }
    } catch {
      // ignore invalid bounds
    }
  }, [selectedFeature, map]);

  useEffect(() => {
    if (!resetSignal) return;
    map.flyTo([-7.4, 108.98], 9, { duration: 0.5 });
  }, [resetSignal, map]);

  return null;
}

function Peta() {
  const [geoData, setGeoData] = useState(null);
  const [kecamatan, setKecamatan] = useState([]);
  const [pendudukMap, setPendudukMap] = useState({});
  const [prediksiCache, setPrediksiCache] = useState({});
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('jumlah');

  const [selectedKec, setSelectedKec] = useState(null);
  const [loadingPred, setLoadingPred] = useState(false);
  const [errorPred, setErrorPred] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const prediksiCacheRef = useRef({});
  const selectedIdRef = useRef(null);
  const geoJsonRef = useRef(null);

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
    if (laju === null || laju === undefined) return '#cbd5e1';
    if (laju > 2)    return '#045B5B';
    if (laju > 1)    return '#0d9488';
    if (laju > 0.5)  return '#2dd4bf';
    if (laju > 0)    return '#99f6e4';
    if (laju === 0)  return '#e2e8f0';
    if (laju > -0.5) return '#fde68a';
    if (laju > -1)   return '#f59e0b';
    return '#b45309';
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
    const activeId = selectedIdRef.current;
    const isSelected = Boolean(activeId && kec && activeId === kec.id);
    const fillColor = mode === 'jumlah'
      ? getColorJumlah(info?.jumlah)
      : getColorLaju(info?.laju);

    if (isSelected) {
      return {
        fillColor,
        weight: 3.5,
        color: '#f59e0b',
        opacity: 1,
        fillOpacity: 0.96,
      };
    }

    return {
      fillColor,
      weight: 1.3,
      color: '#ffffff',
      opacity: 0.95,
      fillOpacity: activeId ? 0.58 : 0.88,
    };
  };

  useEffect(() => {
    const group = geoJsonRef.current;
    if (!group) return;
    let selectedLayer = null;
    group.eachLayer((layer) => {
      const feature = layer.feature;
      const kec = findKec(feature);
      const isSelected = Boolean(selectedKec && kec && selectedKec.id === kec.id);
      layer.setStyle(styleFeature(feature));
      const el = layer.getElement?.();
      if (el) {
        el.classList.toggle('peta-kec-selected', isSelected);
      }
      if (isSelected) {
        selectedLayer = layer;
      }
    });
    if (selectedLayer && selectedLayer.bringToFront) {
      selectedLayer.bringToFront();
    }
  }, [selectedKec, mode, pendudukMap]);

  const handleResetPeta = () => {
    setSelectedKec(null);
    selectedIdRef.current = null;
    setErrorPred(null);
    setLoadingPred(false);
    setResetSignal((n) => n + 1);
  };

  const handlePolygonClick = (kec, layer) => {
    if (!kec) return;
    if (layer?.bringToFront) layer.bringToFront();
    handleSelectKec(kec);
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
    layer.on({
      click: () => handlePolygonClick(kec, layer),
      mouseover: () => {
        const isSelected = selectedIdRef.current === kec.id;
        if (!isSelected) {
          layer.setStyle({
            weight: 2.5,
            color: '#033b3b',
            fillOpacity: 0.95,
          });
          if (layer.bringToFront) layer.bringToFront();
        }
      },
      mouseout: () => {
        const isSelected = selectedIdRef.current === kec.id;
        if (!isSelected) {
          layer.setStyle(styleFeature(feature));
          const group = geoJsonRef.current;
          if (group && selectedIdRef.current) {
            group.eachLayer((l) => {
              const k = findKec(l.feature);
              if (k && k.id === selectedIdRef.current && l.bringToFront) {
                l.bringToFront();
              }
            });
          }
        }
      },
    });
  };

  const selectedFeature = useMemo(() => {
    if (!geoData || !selectedKec) return null;
    const target = selectedKec.nama_kecamatan.replace(/\s+/g, '').toLowerCase();
    return (
      geoData.features.find(
        (f) => (f.properties?.nama_kecamatan || '').replace(/\s+/g, '').toLowerCase() === target
      ) || null
    );
  }, [geoData, selectedKec]);

  const legendaJumlah = [
    { color: '#1d4ed8', symbol: '■', label: '> 150.000 jiwa' },
    { color: '#3b82f6', symbol: '■', label: '100.001 - 150.000 jiwa' },
    { color: '#60a5fa', symbol: '■', label: '75.001 - 100.000 jiwa' },
    { color: '#86efac', symbol: '■', label: '50.001 - 75.000 jiwa' },
    { color: '#4ade80', symbol: '■', label: '30.001 - 50.000 jiwa' },
    { color: '#bbf7d0', symbol: '■', label: '≤ 30.000 jiwa' },
    { color: '#cccccc', symbol: '□', label: 'Tidak ada data' },
  ];

  const legendaLaju = [
    { color: '#045B5B', symbol: '▲', label: '> +2% per semester (naik pesat)' },
    { color: '#0d9488', symbol: '▲', label: '+1% s/d +2% per semester' },
    { color: '#2dd4bf', symbol: '▲', label: '+0,5% s/d +1% per semester' },
    { color: '#99f6e4', symbol: '▲', label: '0% s/d +0,5% per semester' },
    { color: '#e2e8f0', symbol: '●', label: '0% per semester (stabil)' },
    { color: '#fde68a', symbol: '▼', label: '0% s/d -0,5% per semester' },
    { color: '#f59e0b', symbol: '▼', label: '-0,5% s/d -1% per semester' },
    { color: '#b45309', symbol: '▼', label: '< -1% per semester (turun)' },
    { color: '#cbd5e1', symbol: '□', label: 'Tidak ada data' },
  ];

  const selectedInfo = selectedKec ? pendudukMap[selectedKec.id] : null;
  const selectedPred = selectedKec ? prediksiCache[selectedKec.id] : null;
  const totalLuas = kecamatan.reduce((sum, k) => sum + (Number(k.luas_wilayah_km2) || 0), 0);
  const totalLuasFormatted = totalLuas > 0
    ? `${totalLuas.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km²`
    : '2.249,28 km²';

  return (
    <div className="min-h-screen bg-batik-teal py-7 sm:py-9 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Header Peta */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 text-white">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Peta Persebaran Penduduk Kabupaten Cilacap
            </h1>
            <p className="text-sm text-teal-100 mt-1">
              Klik kecamatan pada peta untuk melihat data penduduk, laju pertumbuhan, dan prediksi 6 semester ke depan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end lg:ml-auto shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-[#034A4A] border border-white/20">
              <button
                type="button"
                onClick={() => setMode('jumlah')}
                className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'jumlah'
                    ? 'bg-white text-[#046161]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                Jumlah Penduduk
              </button>
              <button
                type="button"
                onClick={() => setMode('laju')}
                className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'laju'
                    ? 'bg-white text-[#046161]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                Laju Pertumbuhan
              </button>
            </div>

            <button
              type="button"
              onClick={handleUnduhPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#C8B682] hover:bg-[#d6c596] disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-extrabold transition-colors"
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

        {/* Grid Peta + Panel Detail Kanan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 flex flex-col">
            <div className="rounded-2xl border-2 border-[#C8B682] bg-[#0B6A6A]/70 p-2.5 flex-1 flex flex-col">
              {loading && (
                <div className="mb-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-white text-[#046161] text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Memuat data peta...
                </div>
              )}

              <div
                role="region"
                aria-label={`Peta interaktif 24 kecamatan Kabupaten Cilacap menampilkan ${mode === 'jumlah' ? 'jumlah penduduk dalam jiwa' : 'laju pertumbuhan penduduk dalam persen per semester'}`}
                className="relative z-0 isolate rounded-xl overflow-hidden flex-1 min-h-[560px]"
              >
                <MapContainer center={[-7.4, 108.98]} zoom={9} style={{ height: '100%', minHeight: '560px', width: '100%' }}>
                  <TileLayer
                    attribution='&copy; OpenStreetMap contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    opacity={0.45}
                  />
                  {geoData && kecamatan.length > 0 && !loading && (
                    <>
                      {/* Garis batas luar Kabupaten Cilacap agar kontras dengan kabupaten tetangga */}
                      <GeoJSON
                        data={geoData}
                        interactive={false}
                        style={{
                          color: '#033b3b',
                          weight: 6,
                          opacity: 0.95,
                          fill: false,
                          lineJoin: 'round',
                          lineCap: 'round',
                        }}
                      />
                      <GeoJSON
                        ref={geoJsonRef}
                        key={mode + Object.keys(pendudukMap).length}
                        data={geoData}
                        style={styleFeature}
                        onEachFeature={onEachFeature}
                      />
                      {geoData.features.map((feature, i) => {
                        const centroid = getCentroid(feature);
                        if (!centroid) return null;
                        const kec = findKec(feature);
                        const isSelected = Boolean(selectedKec && kec && selectedKec.id === kec.id);
                        return (
                          <Marker
                            key={`${i}-${isSelected ? 'sel' : 'norm'}`}
                            position={centroid}
                            icon={getLabelIcon(feature.properties.nama_kecamatan, isSelected)}
                            interactive={false}
                            zIndexOffset={isSelected ? 1000 : 0}
                          />
                        );
                      })}
                      <MapFocusController selectedFeature={selectedFeature} resetSignal={resetSignal} />
                    </>
                  )}
                </MapContainer>

                {selectedKec && (
                  <button
                    type="button"
                    onClick={handleResetPeta}
                    className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-[#046161] border border-[#046161]/30 shadow-md text-xs font-extrabold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Peta
                  </button>
                )}
              </div>

              <div className="pt-2 pb-0.5 text-center text-xs text-teal-100/90">
                Peta Interaktif 24 Kecamatan Kabupaten Cilacap
              </div>
            </div>
          </div>

          {/* Panel Detail Kanan */}
          <div className="lg:col-span-4 bg-white rounded-2xl p-5 sm:p-6 flex flex-col gap-4 border border-[#046161]/20">
            <div className="pb-3 border-b border-slate-100 space-y-3">
              <div className="rounded-xl border border-[#046161]/35 px-4 py-2.5 text-center bg-[#FAFCFC]">
                <h2 className="text-sm font-extrabold text-[#046161]">
                  {selectedKec ? `Demografi Kec. ${selectedKec.nama_kecamatan}` : 'Detail Kecamatan'}
                </h2>
              </div>

              <div>
                <label htmlFor="select-kec-peta" className="sr-only">
                  Pilih kecamatan pada peta
                </label>
                <select
                  id="select-kec-peta"
                  value={selectedKec ? String(selectedKec.id) : ''}
                  onChange={(e) => {
                    const found = kecamatan.find((k) => String(k.id) === e.target.value);
                    if (found) handleSelectKec(found);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-semibold bg-[#F6F9F9] border border-[#046161]/30 rounded-xl text-slate-800"
                >
                  <option value="">-- Pilih kecamatan di sini --</option>
                  {kecamatan.map((k) => (
                    <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                  ))}
                </select>
              </div>
            </div>

            {!selectedKec ? (
              <div className="flex-1 flex flex-col justify-between gap-5 py-2">
                <p className="text-sm text-slate-700 leading-relaxed">
                  Klik salah satu wilayah kecamatan pada peta di sebelah kiri, atau pilih dari daftar di atas untuk menampilkan jumlah penduduk terbaru, laju pertumbuhan per semester, dan perkiraan 6 semester ke depan.
                </p>

                <div className="rounded-xl border border-[#046161]/20 bg-[#FAFCFC] p-4 space-y-1 tabular-nums">
                  <div className="text-xs font-semibold text-slate-600">Keseluruhan Wilayah</div>
                  <div className="text-xl font-extrabold text-slate-900">{totalLuasFormatted}</div>
                  <div className="text-xs font-semibold text-[#046161]">24 Kecamatan · Kabupaten Cilacap</div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col divide-y divide-slate-100 tabular-nums">
                <div className="pb-3.5">
                  <div className="text-xs font-semibold text-slate-600">
                    Data Sebenarnya ({selectedInfo?.periode ? formatPeriodePanjang(selectedInfo.periode) : '-'})
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {selectedInfo?.jumlah ? selectedInfo.jumlah.toLocaleString('id-ID') : '-'}
                    <span className="text-xs font-semibold text-slate-600 ml-1.5">jiwa</span>
                  </div>
                </div>

                <div className="py-3.5">
                  <div className="text-xs font-semibold text-slate-600">Laju Pertumbuhan (% per semester)</div>
                  {selectedInfo?.laju !== null && selectedInfo?.laju !== undefined ? (
                    <div className="mt-0.5">
                      <span
                        className={`text-2xl font-extrabold ${
                          selectedInfo.laju >= 0 ? 'text-[#046161]' : 'text-amber-700'
                        }`}
                      >
                        {selectedInfo.laju >= 0 ? '▲ +' : '▼ '}
                        {selectedInfo.laju}%
                      </span>
                      {selectedInfo.periodePrev && (
                        <div className="text-xs text-slate-600 mt-0.5">
                          dibanding {formatPeriodePanjang(selectedInfo.periodePrev)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-base font-bold text-slate-600 mt-0.5">-</div>
                  )}
                </div>

                <div className="pt-3.5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#046161]">
                      Prediksi 6 Semester
                    </span>
                    {selectedPred && (
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${getAkurasiInfo(selectedPred.evaluasi.MAPE).badgeClass}`}>
                        {getAkurasiInfo(selectedPred.evaluasi.MAPE).label} ({selectedPred.evaluasi.MAPE.toFixed(2)}%)
                      </span>
                    )}
                  </div>

                  {loadingPred && (
                    <div className="flex-1 flex items-center justify-center gap-2 py-6 text-xs font-semibold text-[#046161]">
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Menghitung prediksi...
                    </div>
                  )}

                  {!loadingPred && errorPred && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {errorPred}
                    </div>
                  )}

                  {!loadingPred && !errorPred && selectedPred && (
                    <>
                      <div className="overflow-hidden rounded-xl border border-[#046161]/20">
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
                                  <td className="px-3 py-2 text-slate-700">{p.periode}</td>
                                  <td className="px-3 py-2 text-right font-bold text-slate-900">
                                    {p.nilai.toLocaleString('id-ID')}
                                  </td>
                                  <td
                                    className={`px-3 py-2 text-right font-bold ${
                                      selisih >= 0 ? 'text-[#046161]' : 'text-amber-700'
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

                      <div className="mt-2.5 text-xs text-slate-600 flex items-center justify-between">
                        <span>Metode otomatis: <strong className="text-[#046161]">{selectedPred.metode}</strong></span>
                        <span>Meleset {selectedPred.evaluasi.MAPE.toFixed(2)}%</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Legenda di bawah peta */}
        <div className="bg-white rounded-2xl p-5 border border-[#046161]/20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                {mode === 'jumlah'
                  ? 'Keterangan Warna: Jumlah Penduduk (jiwa)'
                  : 'Keterangan Warna: Laju Pertumbuhan (% per semester)'}
              </h2>

              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {(mode === 'jumlah' ? legendaJumlah : legendaLaju).map(item => (
                  <div key={item.label} className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                    <span
                      className="w-3.5 h-3.5 rounded-xs border border-slate-300 shrink-0"
                      style={{ background: item.color }}
                      aria-hidden="true"
                    />
                    <span className="text-slate-600 font-bold" aria-hidden="true">{item.symbol}</span>
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:max-w-xs border-l-2 border-[#046161] pl-3.5 text-xs text-slate-700 leading-relaxed shrink-0">
              Wilayah Kabupaten Cilacap seluas <strong>{totalLuasFormatted}</strong> (24 kecamatan). Hijau kebiruan menunjukkan pertumbuhan positif dan kuning kecokelatan menunjukkan penurunan.
            </div>
          </div>
        </div>

        <DisclaimerNote variant="dark" />
      </div>
    </div>
  );
}

export default Peta;
