import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Cell,
} from 'recharts';
import { getKecamatan, getDataPenduduk, getPrediksi, downloadLaporanPdf } from '../api';
import { getAkurasiInfo, formatPeriodePanjang } from '../utils/plainLanguage';
import useChartTooltipTrigger from '../utils/useChartTooltipTrigger';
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
  } catch { return null; }
}

function formatLaju(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  const formatted = Math.abs(val).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val > 0) return `+${formatted}%`;
  if (val < 0) return `-${formatted}%`;
  return `0,00%`;
}

function getLabelIcon(nama, isSelected = false, laju = undefined) {
  const showLaju = laju !== undefined && laju !== null;
  const lajuStr = showLaju ? formatLaju(laju) : '';

  if (isSelected) {
    return L.divIcon({
      className: '',
      html: `<div style="font-size:10.5px;font-weight:800;color:#ffffff;background:#2b6cb0;
        border:1.5px solid #ffffff;border-radius:999px;padding:2px 8px;
        box-shadow:0 3px 10px rgba(26, 54, 93,0.4);white-space:nowrap;pointer-events:none;
        transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:5px;">
        <span>${nama}</span>${showLaju ? `<span style="background:rgba(255,255,255,0.2);padding:0 5px;border-radius:999px;font-size:9.5px;">${lajuStr}</span>` : ''}
      </div>`,
      iconAnchor: [0, 0],
    });
  }

  if (showLaju) {
    const isPos = laju >= 0;
    const badgeBg = isPos ? 'rgba(245,243,255,0.95)' : 'rgba(255,247,237,0.95)';
    const badgeColor = isPos ? '#5b21b6' : '#9a3412';
    const badgeBorder = isPos ? 'rgba(109,40,217,0.4)' : 'rgba(194,65,12,0.4)';
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;flex-direction:column;align-items:center;
        transform:translate(-50%,-50%);pointer-events:none;line-height:1.15;">
        <span style="font-size:8.5px;font-weight:700;color:#0f172a;
          text-shadow:1px 1px 0 #fff,-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff;
          white-space:nowrap;">${nama}</span>
        <span style="margin-top:1px;font-size:8.5px;font-weight:800;color:${badgeColor};
          background:${badgeBg};border:1px solid ${badgeBorder};border-radius:999px;
          padding:0.5px 5px;white-space:nowrap;box-shadow:0 1px 3px rgba(15,23,42,0.18);">
          ${lajuStr}
        </span>
      </div>`,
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

function MapFocusController({ selectedFeature, resetSignal, mode }) {
  const map = useMap();

  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize();
    }, 60);
    return () => clearTimeout(t);
  }, [mode, map]);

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
  const tooltipTrigger = useChartTooltipTrigger();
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
            const sorted = [...data].sort((a, b) =>
              a.tahun !== b.tahun ? a.tahun - b.tahun : a.semester - b.semester
            );
            const latest = sorted[sorted.length - 1];
            const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;
            const laju = prev
              ? ((latest.jumlah_penduduk - prev.jumlah_penduduk) / prev.jumlah_penduduk) * 100
              : null;

            const riwayatLaju = [];
            for (let i = sorted.length - 1; i >= 1; i -= 1) {
              const curr = sorted[i];
              const before = sorted[i - 1];
              const selisih = curr.jumlah_penduduk - before.jumlah_penduduk;
              const pct = before.jumlah_penduduk > 0
                ? (selisih / before.jumlah_penduduk) * 100
                : 0;
              riwayatLaju.push({
                periode: `Sem${curr.semester}-${curr.tahun}`,
                periodePrev: `Sem${before.semester}-${before.tahun}`,
                jumlah: curr.jumlah_penduduk,
                selisih,
                laju: parseFloat(pct.toFixed(2)),
              });
            }

            const rataRataLaju = riwayatLaju.length > 0
              ? parseFloat(
                  (riwayatLaju.reduce((acc, r) => acc + r.laju, 0) / riwayatLaju.length).toFixed(2)
                )
              : null;

            const lajuTertinggi = riwayatLaju.length > 0
              ? riwayatLaju.reduce((best, r) => (r.laju > best.laju ? r : best), riwayatLaju[0])
              : null;

            const lajuTerendah = riwayatLaju.length > 0
              ? riwayatLaju.reduce((low, r) => (r.laju < low.laju ? r : low), riwayatLaju[0])
              : null;

            map[kec.id] = {
              nama: kec.nama_kecamatan,
              jumlah: latest.jumlah_penduduk,
              periode: `Sem${latest.semester}-${latest.tahun}`,
              periodePrev: prev ? `Sem${prev.semester}-${prev.tahun}` : null,
              laju: laju !== null ? parseFloat(laju.toFixed(2)) : null,
              riwayatLaju,
              rataRataLaju,
              lajuTertinggi,
              lajuTerendah,
            };
          }
        } catch {
          // abaikan kecamatan yang gagal dimuat
        }
      }));

      setPendudukMap(map);
      setLoading(false);
    });
  }, []);

  const getColorJumlah = (jumlah) => {
    if (!jumlah) return '#cbd5e1';
    if (jumlah > 150000) return '#1a365d';
    if (jumlah > 100000) return '#2b6cb0';
    if (jumlah > 75000)  return '#4299e1';
    if (jumlah > 50000)  return '#63b3ed';
    if (jumlah > 30000)  return '#90cdf4';
    return '#ebf8ff';
  };

  const getColorLaju = (laju) => {
    if (laju === null || laju === undefined) return '#cbd5e1';
    if (laju > 2)    return '#4c1d95';
    if (laju > 1)    return '#6d28d9';
    if (laju > 0.5)  return '#8b5cf6';
    if (laju > 0)    return '#ddd6fe';
    if (laju === 0)  return '#e2e8f0';
    if (laju > -0.5) return '#fed7aa';
    if (laju > -1)   return '#f97316';
    return '#c2410c';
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
    } catch {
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
            color: '#1a365d',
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
    { color: '#1a365d', symbol: '■', label: '> 150.000 jiwa' },
    { color: '#2b6cb0', symbol: '■', label: '100.001 - 150.000 jiwa' },
    { color: '#4299e1', symbol: '■', label: '75.001 - 100.000 jiwa' },
    { color: '#63b3ed', symbol: '■', label: '50.001 - 75.000 jiwa' },
    { color: '#90cdf4', symbol: '■', label: '30.001 - 50.000 jiwa' },
    { color: '#ebf8ff', symbol: '■', label: '≤ 30.000 jiwa' },
    { color: '#cbd5e1', symbol: '□', label: 'Tidak ada data' },
  ];

  const legendaLaju = [
    { color: '#4c1d95', symbol: '▲', label: '> +2% per semester (naik pesat)' },
    { color: '#6d28d9', symbol: '▲', label: '+1% s/d +2% per semester' },
    { color: '#8b5cf6', symbol: '▲', label: '+0,5% s/d +1% per semester' },
    { color: '#ddd6fe', symbol: '▲', label: '0% s/d +0,5% per semester' },
    { color: '#e2e8f0', symbol: '●', label: '0% per semester (stabil)' },
    { color: '#fed7aa', symbol: '▼', label: '0% s/d -0,5% per semester' },
    { color: '#f97316', symbol: '▼', label: '-0,5% s/d -1% per semester' },
    { color: '#c2410c', symbol: '▼', label: '< -1% per semester (turun)' },
    { color: '#cbd5e1', symbol: '□', label: 'Tidak ada data' },
  ];

  const selectedInfo = selectedKec ? pendudukMap[selectedKec.id] : null;
  const selectedPred = selectedKec ? prediksiCache[selectedKec.id] : null;
  const daftarLajuSemua = useMemo(() => {
    return kecamatan
      .map((k) => ({
        kec: k,
        info: pendudukMap[k.id] || null,
      }))
      .sort((a, b) => {
        const la = a.info?.laju ?? -Infinity;
        const lb = b.info?.laju ?? -Infinity;
        return lb - la;
      });
  }, [kecamatan, pendudukMap]);
  const periodeTerbaruLabel = useMemo(() => {
    const first = Object.values(pendudukMap).find((v) => v?.periode && v?.periodePrev);
    if (!first) return null;
    return `${first.periode} vs ${first.periodePrev}`;
  }, [pendudukMap]);

  const chartLajuSemua = useMemo(() => {
    return daftarLajuSemua
      .filter(({ info }) => info && info.laju !== null && info.laju !== undefined)
      .map(({ kec, info }) => ({
        id: kec.id,
        kec,
        nama: kec.nama_kecamatan,
        laju: info.laju,
        jumlah: info.jumlah,
        rataRata: info.rataRataLaju,
      }));
  }, [daftarLajuSemua]);

  const chartRiwayatLaju = useMemo(() => {
    if (!selectedInfo?.riwayatLaju?.length) return [];
    return [...selectedInfo.riwayatLaju].reverse();
  }, [selectedInfo]);
  const totalLuas = kecamatan.reduce((sum, k) => sum + (Number(k.luas_wilayah_km2) || 0), 0);
  const totalLuasFormatted = totalLuas > 0
    ? `${totalLuas.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km²`
    : '2.249,28 km²';

  return (
    <div className="min-h-screen bg-batik-teal py-5 sm:py-9 px-3.5 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Header Peta */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 text-white">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white">
              Peta Persebaran Penduduk Kabupaten Cilacap
            </h1>
            <p className="text-xs sm:text-sm text-white/95 mt-1">
              Klik kecamatan pada peta untuk melihat data penduduk, laju pertumbuhan, dan prediksi 6 semester ke depan.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 lg:justify-end lg:ml-auto shrink-0 w-full lg:w-auto">
            <div className="grid grid-cols-2 sm:inline-flex p-1 rounded-xl bg-[#1e4e8c] border border-white/20 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setMode('jumlah')}
                className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'jumlah'
                    ? 'bg-white text-[#2b6cb0]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                Jumlah Penduduk
              </button>
              <button
                type="button"
                onClick={() => setMode('laju')}
                className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  mode === 'laju'
                    ? 'bg-white text-[#2b6cb0]'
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
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#ffffff] hover:bg-[#e0e7ff] disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-extrabold transition-colors"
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

        {/* Grid Peta + Panel Detail Kanan (khusus mode Jumlah Penduduk) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className={`${mode === 'laju' ? 'lg:col-span-12' : 'lg:col-span-8'} flex flex-col`}>
            <div className="rounded-2xl border-2 border-[#ffffff] bg-[#1e4e8c]/70 p-2.5 flex-1 flex flex-col">
              {loading && (
                <div className="mb-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-white text-[#2b6cb0] text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Memuat data peta...
                </div>
              )}

              <div
                role="region"
                aria-label={`Peta interaktif 24 kecamatan Kabupaten Cilacap menampilkan ${mode === 'jumlah' ? 'jumlah penduduk dalam jiwa' : 'laju pertumbuhan penduduk dalam persen per semester'}`}
                className="relative z-0 isolate rounded-xl overflow-hidden lg:flex-1 min-h-[380px] sm:min-h-[480px] lg:min-h-[560px]"
              >
                <MapContainer
                  center={[-7.4, 108.98]}
                  zoom={9}
                  className="h-[380px] sm:h-[480px] lg:h-full lg:min-h-[560px] w-full"
                >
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
                          color: '#1a365d',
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
                        const info = kec ? pendudukMap[kec.id] : null;
                        const isSelected = Boolean(selectedKec && kec && selectedKec.id === kec.id);
                        const labelLaju = mode === 'laju' ? info?.laju : undefined;
                        return (
                          <Marker
                            key={`${i}-${mode}-${isSelected ? 'sel' : 'norm'}-${labelLaju ?? 'na'}`}
                            position={centroid}
                            icon={getLabelIcon(feature.properties.nama_kecamatan, isSelected, labelLaju)}
                            interactive={false}
                            zIndexOffset={isSelected ? 1000 : mode === 'laju' ? 200 : 0}
                          />
                        );
                      })}
                      <MapFocusController selectedFeature={selectedFeature} resetSignal={resetSignal} mode={mode} />
                    </>
                  )}
                </MapContainer>

                {selectedKec && (
                  <button
                    type="button"
                    onClick={handleResetPeta}
                    className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-[#2b6cb0] border border-[#2b6cb0]/30 shadow-md text-xs font-extrabold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Peta
                  </button>
                )}
              </div>

              <div className="pt-2 pb-0.5 text-center text-xs text-white/95">
                Peta Interaktif 24 Kecamatan Kabupaten Cilacap
              </div>
            </div>
          </div>

          {/* Panel Detail Kanan (hanya tampil pada mode Jumlah Penduduk) */}
          {mode === 'jumlah' && (
            <div className="lg:col-span-4 bg-white rounded-2xl p-5 sm:p-6 flex flex-col gap-4 border border-[#2b6cb0]/20">
              <div className="pb-3 border-b border-slate-100 space-y-3">
                <div className="rounded-xl border border-[#2b6cb0]/35 px-4 py-2.5 text-center bg-[#F8FAFC]">
                  <h2 className="text-sm font-extrabold text-[#2b6cb0]">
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
                    className="w-full px-3.5 py-2 text-xs font-semibold bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-800"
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

                  <div className="rounded-xl border border-[#2b6cb0]/20 bg-[#F8FAFC] p-4 space-y-1 tabular-nums">
                    <div className="text-xs font-semibold text-slate-600">Keseluruhan Wilayah</div>
                    <div className="text-xl font-extrabold text-slate-900">{totalLuasFormatted}</div>
                    <div className="text-xs font-semibold text-[#2b6cb0]">24 Kecamatan · Kabupaten Cilacap</div>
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
                            selectedInfo.laju >= 0 ? 'text-[#2b6cb0]' : 'text-amber-700'
                          }`}
                        >
                          {selectedInfo.laju >= 0 ? '▲ ' : '▼ '}
                          {formatLaju(selectedInfo.laju)}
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
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#2b6cb0]">
                        Prediksi 6 Semester
                      </span>
                      {selectedPred && (
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${getAkurasiInfo(selectedPred.evaluasi.MAPE).badgeClass}`}>
                          {getAkurasiInfo(selectedPred.evaluasi.MAPE).label} ({selectedPred.evaluasi.MAPE.toFixed(2)}%)
                        </span>
                      )}
                    </div>

                    {loadingPred && (
                      <div className="flex-1 flex items-center justify-center gap-2 py-6 text-xs font-semibold text-[#2b6cb0]">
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
                        <div className="overflow-hidden rounded-xl border border-[#2b6cb0]/20">
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="bg-[#2b6cb0] text-white">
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
                                  <tr key={p.periode} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                                    <td className="px-3 py-2 text-slate-700">{p.periode}</td>
                                    <td className="px-3 py-2 text-right font-bold text-slate-900">
                                      {p.nilai.toLocaleString('id-ID')}
                                    </td>
                                    <td
                                      className={`px-3 py-2 text-right font-bold ${
                                        selisih >= 0 ? 'text-[#2b6cb0]' : 'text-amber-700'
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
                          <span>Metode otomatis: <strong className="text-[#2b6cb0]">{selectedPred.metode}</strong></span>
                          <span>Meleset {selectedPred.evaluasi.MAPE.toFixed(2)}%</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Grafik Laju Pertumbuhan di bawah peta (khusus mode Laju Pertumbuhan) */}
        {mode === 'laju' && (
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-violet-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {selectedKec
                    ? `Grafik Laju Pertumbuhan — Kec. ${selectedKec.nama_kecamatan}`
                    : 'Grafik Laju Pertumbuhan Seluruh Kecamatan'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedKec
                    ? `Tren naik-turun laju pertumbuhan penduduk antar semester (${chartRiwayatLaju.length} periode).`
                    : `Perbandingan laju pertumbuhan terbaru 24 kecamatan${periodeTerbaruLabel ? ` (${periodeTerbaruLabel})` : ''}. Klik batang grafik atau wilayah peta untuk melihat tren per semester.`}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto shrink-0">
                <label htmlFor="filter-kec-laju" className="text-xs font-semibold text-slate-600">
                  Filter Kecamatan:
                </label>
                <select
                  id="filter-kec-laju"
                  value={selectedKec ? String(selectedKec.id) : ''}
                  onChange={(e) => {
                    if (!e.target.value) {
                      handleResetPeta();
                      return;
                    }
                    const found = kecamatan.find((k) => String(k.id) === e.target.value);
                    if (found) handleSelectKec(found);
                  }}
                  className="w-full sm:w-auto sm:min-w-[210px] min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-semibold bg-[#F8FAFC] border border-violet-300 rounded-xl text-slate-800"
                >
                  <option value="">Semua Kecamatan (24 Kecamatan)</option>
                  {kecamatan.map((k) => (
                    <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                  ))}
                </select>

                {selectedKec && (
                  <button
                    type="button"
                    onClick={handleResetPeta}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Semua Kecamatan
                  </button>
                )}
              </div>
            </div>

            {!selectedKec ? (
              <div className="space-y-2.5">
                <div
                  role="img"
                  aria-label="Grafik batang laju pertumbuhan penduduk terbaru 24 kecamatan di Kabupaten Cilacap dalam persen per semester"
                  className="w-full h-[300px] sm:h-[360px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartLajuSemua}
                      margin={{ top: 10, right: 8, left: 0, bottom: 56 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="nama"
                        interval="preserveStartEnd"
                        minTickGap={4}
                        angle={-45}
                        textAnchor="end"
                        height={68}
                        tick={{ fontSize: 9.5, fill: '#334155' }}
                        label={{
                          value: 'Kecamatan',
                          position: 'insideBottom',
                          offset: -4,
                          style: { fontSize: 11, fontWeight: 700, fill: '#334155' },
                        }}
                      />
                      <YAxis
                        width={40}
                        tick={{ fontSize: 10, fill: '#334155' }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" strokeWidth={1.5} />
                      <Tooltip
                        trigger={tooltipTrigger}
                        wrapperStyle={{ zIndex: 20 }}
                        cursor={{ fill: 'rgba(109, 40, 217, 0.08)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const d = payload[0].payload;
                          const isPos = d.laju >= 0;
                          return (
                            <div className="rounded-xl bg-white border border-violet-200 shadow-lg px-3.5 py-2.5 text-xs tabular-nums space-y-1">
                              <div className="font-extrabold text-slate-900">{d.nama}</div>
                              <div className={`font-extrabold ${isPos ? 'text-violet-700' : 'text-orange-700'}`}>
                                Laju terbaru: {isPos ? '▲ ' : '▼ '}{formatLaju(d.laju)}
                              </div>
                              <div className="text-slate-600">
                                Penduduk terbaru: <strong className="text-slate-800">{d.jumlah?.toLocaleString('id-ID')} jiwa</strong>
                              </div>
                              <div className="text-slate-600">
                                Rata-rata: <strong className="text-slate-800">{formatLaju(d.rataRata)} / sem</strong>
                              </div>
                              <div className="text-[11px] text-violet-700 font-semibold pt-0.5">
                                Klik batang untuk lihat tren per semester
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="laju"
                        radius={[4, 4, 0, 0]}
                        className="cursor-pointer"
                        onClick={(entry) => {
                          if (entry?.kec) handleSelectKec(entry.kec);
                        }}
                      >
                        {chartLajuSemua.map((item) => (
                          <Cell
                            key={item.id}
                            fill={item.laju >= 0 ? '#6d28d9' : '#ea580c'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-xs text-slate-600">
                  Sumbu mendatar (X) menunjukkan nama 24 kecamatan (diurutkan dari laju tertinggi ke terendah), sedangkan sumbu tegak (Y) menunjukkan laju pertumbuhan penduduk terbaru (% per semester). Batang ungu menandakan kenaikan dan batang oranye menandakan penurunan.
                </p>
              </div>
            ) : (
              <div className="space-y-4 tabular-nums">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">
                      Penduduk Terbaru ({selectedInfo?.periode || '-'})
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
                      {selectedInfo?.jumlah ? selectedInfo.jumlah.toLocaleString('id-ID') : '-'}
                      <span className="text-xs font-semibold text-slate-500 ml-1">jiwa</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">Laju Terbaru</div>
                    <div
                      className={`text-lg sm:text-xl font-extrabold mt-1 ${
                        (selectedInfo?.laju ?? 0) >= 0 ? 'text-violet-700' : 'text-orange-700'
                      }`}
                    >
                      {selectedInfo?.laju !== null && selectedInfo?.laju !== undefined
                        ? `${selectedInfo.laju >= 0 ? '▲ ' : '▼ '}${formatLaju(selectedInfo.laju)}`
                        : '-'}
                    </div>
                    {selectedInfo?.periodePrev && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        vs {formatPeriodePanjang(selectedInfo.periodePrev)}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">Rata-rata per Semester</div>
                    <div className="text-lg sm:text-xl font-extrabold text-violet-700 mt-1">
                      {formatLaju(selectedInfo?.rataRataLaju)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      dari {chartRiwayatLaju.length} periode
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">Tertinggi / Terendah</div>
                    <div className="text-xs font-bold text-violet-700 mt-1">
                      Tertinggi: {formatLaju(selectedInfo?.lajuTertinggi?.laju)}{' '}
                      <span className="font-normal text-slate-500">({selectedInfo?.lajuTertinggi?.periode || '-'})</span>
                    </div>
                    <div
                      className={`text-xs font-bold mt-0.5 ${
                        (selectedInfo?.lajuTerendah?.laju ?? 0) >= 0 ? 'text-violet-700' : 'text-orange-700'
                      }`}
                    >
                      Terendah: {formatLaju(selectedInfo?.lajuTerendah?.laju)}{' '}
                      <span className="font-normal text-slate-500">({selectedInfo?.lajuTerendah?.periode || '-'})</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div
                    role="img"
                    aria-label={`Grafik garis tren laju pertumbuhan penduduk per semester Kecamatan ${selectedKec.nama_kecamatan} dalam persen per semester`}
                    className="w-full h-[260px] sm:h-[320px]"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={chartRiwayatLaju}
                        margin={{ top: 10, right: 10, left: 0, bottom: 22 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="periode"
                          interval="preserveStartEnd"
                          minTickGap={22}
                          tick={{ fontSize: 10, fill: '#334155' }}
                          label={{
                            value: 'Periode (tahun-semester)',
                            position: 'insideBottom',
                            offset: -14,
                            style: { fontSize: 10, fontWeight: 700, fill: '#334155' },
                          }}
                        />
                        <YAxis
                          width={40}
                          tick={{ fontSize: 10, fill: '#334155' }}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" strokeWidth={1.5} />
                        <Tooltip
                          trigger={tooltipTrigger}
                          wrapperStyle={{ zIndex: 20 }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0].payload;
                            const isPos = d.laju >= 0;
                            return (
                              <div className="rounded-xl bg-white border border-violet-200 shadow-lg px-3.5 py-2.5 text-xs tabular-nums space-y-1">
                                <div className="font-extrabold text-slate-900">
                                  {formatPeriodePanjang(d.periode)}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  dibanding {formatPeriodePanjang(d.periodePrev)}
                                </div>
                                <div className={`font-extrabold ${isPos ? 'text-violet-700' : 'text-orange-700'}`}>
                                  Laju: {isPos ? '▲ ' : '▼ '}{formatLaju(d.laju)}
                                </div>
                                <div className="text-slate-600">
                                  Selisih:{' '}
                                  <strong className="text-slate-800">
                                    {d.selisih >= 0 ? '+' : ''}{d.selisih.toLocaleString('id-ID')} jiwa
                                  </strong>
                                </div>
                                <div className="text-slate-600">
                                  Jumlah penduduk:{' '}
                                  <strong className="text-slate-800">{d.jumlah.toLocaleString('id-ID')} jiwa</strong>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="laju"
                          stroke="#6d28d9"
                          strokeWidth={2.5}
                          dot={(props) => {
                            const { cx, cy, payload, index } = props;
                            if (cx == null || cy == null) return null;
                            const fill = payload.laju >= 0 ? '#6d28d9' : '#ea580c';
                            return (
                              <circle
                                key={`dot-${index}`}
                                cx={cx}
                                cy={cy}
                                r={4.5}
                                fill={fill}
                                stroke="#ffffff"
                                strokeWidth={1.5}
                              />
                            );
                          }}
                          activeDot={{ r: 6.5, stroke: '#ffffff', strokeWidth: 2, fill: '#4c1d95' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs text-slate-600">
                    Sumbu mendatar (X) menunjukkan periode semester, sedangkan sumbu tegak (Y) menunjukkan laju pertumbuhan penduduk dibanding semester sebelumnya (% per semester). Titik di atas garis 0% menandakan kenaikan (ungu) dan di bawah 0% menandakan penurunan (oranye).
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Legenda di bawah peta */}
        <div className="bg-white rounded-2xl p-5 border border-[#2b6cb0]/20">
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

            <div className="lg:max-w-xs border-l-2 border-[#2b6cb0] pl-3.5 text-xs text-slate-700 leading-relaxed shrink-0">
              Wilayah Kabupaten Cilacap seluas <strong>{totalLuasFormatted}</strong> (24 kecamatan).{' '}
              {mode === 'jumlah'
                ? 'Semakin gelap warna biru menunjukkan jumlah penduduk semakin besar.'
                : 'Warna ungu menunjukkan pertumbuhan positif dan oranye menunjukkan penurunan.'}
            </div>
          </div>
        </div>

        <DisclaimerNote variant="dark" />
      </div>
    </div>
  );
}

export default Peta;
