import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getKecamatan, downloadLaporanPdf } from '../api';
import axios from 'axios';
import ProfilKecamatanPanel from '../components/ProfilKecamatanPanel';
import useChartTooltipTrigger from '../utils/useChartTooltipTrigger';
import DisclaimerNote from '../components/DisclaimerNote';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, BarChart, Bar,
  PieChart, Pie, Cell
} from 'recharts';
import {
  MapPin,
  Maximize2,
  Building2,
  Landmark,
  TrendingUp,
  Scale,
  Map as MapIcon,
  Users,
  Filter,
  Briefcase,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  FileDown,
  Loader2,
} from 'lucide-react';

const API = 'http://localhost:5000';
const TAHUN_LIST = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const PIE_COLORS = ['#2b6cb0', '#0ea5e9', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

function StatCard({ label, value, subtitle, icon: Icon, badgeClass }) {
  return (
    <div className="bg-white rounded-xl border border-[#2b6cb0]/30 px-5 py-4 flex items-center justify-between gap-4 shadow-xs hover:border-[#2b6cb0] transition-colors">
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-600 mb-1">{label}</div>
        <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
          {value}
        </div>
        {subtitle && (
          <div className="text-xs font-semibold text-[#2b6cb0] mt-0.5">{subtitle}</div>
        )}
      </div>
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${badgeClass}`}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const tooltipTrigger = useChartTooltipTrigger();
  const [kecamatan, setKecamatan]         = useState([]);
  const [selectedKec, setSelectedKec]     = useState('1');
  const [selectedTahun, setSelectedTahun] = useState('');
  const [dinamika, setDinamika]           = useState([]);
  const [namaKec, setNamaKec]             = useState('');
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState(null);
  const [demografis, setDemografis]       = useState(null);
  const [agama, setAgama]                 = useState(null);
  const [pekerjaan, setPekerjaan]         = useState([]);
  const [geoData, setGeoData]             = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError]           = useState(null);

  const handleUnduhPdfKabupaten = async () => {
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadLaporanPdf(null, 6);
    } catch (e) {
      setPdfError(e.message || 'Gagal mengunduh laporan PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data)).catch(() => {});
    axios.get(`${API}/api/pekerjaan`).then(res => setPekerjaan(res.data)).catch(() => {});
    fetch('/cilacap_kecamatan.geojson').then(res => res.json()).then(data => setGeoData(data)).catch(() => {});
  }, []);

  const loadKecamatanData = (kecId, tahun) => {
    if (!kecId) { setDinamika([]); setDemografis(null); setAgama(null); setError(null); return; }
    setLoading(true);
    setError(null);

    const kecFound = kecamatan.find(k => String(k.id) === String(kecId));
    if (kecFound) setNamaKec(kecFound.nama_kecamatan);

    Promise.allSettled([
      axios.get(`${API}/api/dinamika/${kecId}`),
      axios.get(`${API}/api/demografis/${kecId}`),
      axios.get(`${API}/api/agama/${kecId}`),
    ]).then(([resDin, resDem, resAga]) => {
      const allFailed =
        resDin.status === 'rejected' &&
        resDem.status === 'rejected' &&
        resAga.status === 'rejected';

      if (allFailed) {
        setDinamika([]);
        setDemografis(null);
        setAgama(null);
        setError('Gagal memuat data demografi kecamatan. Pastikan server backend berjalan.');
        setLoading(false);
        return;
      }

      if (!kecFound) {
        const fallbackName =
          (resDin.status === 'fulfilled' && resDin.value.data?.nama_kecamatan) ||
          (resDem.status === 'fulfilled' && resDem.value.data?.nama_kecamatan) ||
          (resAga.status === 'fulfilled' && resAga.value.data?.nama_kecamatan) ||
          '';
        if (fallbackName) setNamaKec(fallbackName);
      }

      if (resDin.status === 'fulfilled') {
        let data = resDin.value.data?.data || [];
        if (tahun) data = data.filter(d => d.tahun === parseInt(tahun));
        setDinamika(data);
      } else {
        setDinamika([]);
      }

      setDemografis(resDem.status === 'fulfilled' ? resDem.value.data : null);
      setAgama(resAga.status === 'fulfilled' ? resAga.value.data : null);
      setLoading(false);
    });
  };

  const displayNamaKec =
    kecamatan.find(k => String(k.id) === String(selectedKec))?.nama_kecamatan || namaKec;

  useEffect(() => {
    loadKecamatanData(selectedKec, selectedTahun);
  }, [selectedKec, selectedTahun]);

  // Data pie chart agama
  const agamaData = agama ? [
    { name: 'Islam',       value: agama.islam },
    { name: 'Kristen',     value: agama.kristen },
    { name: 'Katolik',     value: agama.katolik },
    { name: 'Hindu',       value: agama.hindu },
    { name: 'Budha',       value: agama.budha },
    { name: 'Khonghucu',   value: agama.khonghucu },
    { name: 'Kepercayaan', value: agama.kepercayaan },
  ].filter(d => d.value > 0) : [];

  // Data bar chart usia
  const usiaData = demografis ? [
    { kategori: 'Muda (0-14)',       jumlah: demografis.usia_muda },
    { kategori: 'Produktif (15-64)', jumlah: demografis.usia_produktif },
    { kategori: 'Lansia (65+)',      jumlah: demografis.usia_lansia },
  ] : [];

  const totalGender = demografis ? (demografis.laki_laki || 0) + (demografis.perempuan || 0) : 0;
  const pctPerempuan = totalGender > 0 ? ((demografis.perempuan / totalGender) * 100).toFixed(1) : '0.0';
  const pctLaki = totalGender > 0 ? ((demografis.laki_laki / totalGender) * 100).toFixed(1) : '0.0';
  const pctProduktif = demografis && demografis.total > 0
    ? ((demografis.usia_produktif / demografis.total) * 100).toFixed(2)
    : '0.00';

  const totalLuas = kecamatan.reduce((sum, k) => sum + (Number(k.luas_wilayah_km2) || 0), 0);
  const totalLuasFormatted = totalLuas > 0
    ? `${totalLuas.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km²`
    : '2.249,28 km²';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12 sm:pb-16">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 sm:pt-8 space-y-6 sm:space-y-10">

        {/* Hero profil Kabupaten Cilacap */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-3 rounded-2xl bg-batik-teal text-white p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden min-h-[220px] lg:min-h-[390px] shadow-md ring-1 ring-[#bfdbfe]/40">
            <div className="relative z-10">
              <div className="text-xs font-bold uppercase tracking-wider text-white">
                Provinsi Jawa Tengah
              </div>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight leading-tight text-white">
                Cilacap
              </h1>
              <div className="w-12 h-1 bg-[#bfdbfe] rounded-full mt-2.5" />
            </div>

            <div className="relative z-10 mt-8 pt-5 border-t border-white/15">
              <p className="text-xs text-white/95 leading-relaxed">
                Sistem informasi demografi dan prediksi pertumbuhan penduduk berbasis{' '}
                <strong className="text-white">ARIMA</strong> &amp;{' '}
                <strong className="text-white">Double Exponential Smoothing</strong>.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-white">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Kabupaten Terluas di Jawa Tengah</span>
              </div>
              <button
                type="button"
                onClick={handleUnduhPdfKabupaten}
                disabled={downloadingPdf}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F8FAFC] disabled:opacity-60 text-[#2b6cb0] text-xs font-extrabold shadow-xs transition-colors"
              >
                {downloadingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileDown className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{downloadingPdf ? 'Membuat Laporan PDF...' : 'Unduh Laporan PDF'}</span>
              </button>
              {pdfError && (
                <div className="mt-2 rounded-lg bg-red-950/60 border border-red-300/40 px-3 py-2 text-[11px] text-red-100">
                  {pdfError}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="flex gap-3 flex-1">
              <div className="hidden sm:flex items-center justify-center bg-[#2b6cb0] text-white rounded-2xl px-3.5 py-5 shrink-0 shadow-xs">
                <span className="writing-vertical rotate-180 text-[11px] font-extrabold tracking-[0.22em] uppercase">
                  TENTANG CILACAP
                </span>
              </div>
              <div className="flex-1 bg-white rounded-2xl border border-[#2b6cb0]/35 p-5 sm:p-6 shadow-xs flex flex-col justify-center">
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#2b6cb0]/10 text-[#2b6cb0]">
                    <Landmark className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#2b6cb0]">
                    Profil Kabupaten Cilacap
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Kabupaten Cilacap merupakan kabupaten terluas di Provinsi Jawa Tengah dengan luas wilayah
                  sekitar <strong className="text-slate-900">{totalLuasFormatted}</strong>. Terletak di bagian selatan Jawa Tengah, berbatasan
                  dengan Kabupaten Banyumas dan Brebes di utara, Kabupaten Ciamis (Jawa Barat) di barat,
                  Samudra Hindia di selatan, serta Kabupaten Kebumen di timur. Ibu kota kabupaten berada di
                  Kota Cilacap. Kabupaten ini terdiri dari <strong className="text-slate-900">24 kecamatan</strong> dan menjadi salah
                  satu pusat industri penting di Jawa Tengah.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="flex-1 bg-batik-teal rounded-2xl p-5 sm:p-6 text-white shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:divide-x sm:divide-white/15">
                  <Link
                    to="/prediksi"
                    className="group flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center text-white">
                      <TrendingUp className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Prediksi Penduduk</div>
                      <div className="text-[11px] text-white/95">ARIMA &amp; DES</div>
                    </div>
                  </Link>

                  <Link
                    to="/perbandingan"
                    className="group flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center text-white">
                      <Scale className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Perbandingan Model</div>
                      <div className="text-[11px] text-white/95">MAE, RMSE &amp; MAPE</div>
                    </div>
                  </Link>

                  <Link
                    to="/peta"
                    className="group flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center text-white">
                      <MapIcon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Peta Interaktif</div>
                      <div className="text-[11px] text-white/95">24 Kecamatan</div>
                    </div>
                  </Link>
                </div>
              </div>

              <div className="hidden sm:flex items-center justify-center bg-white border border-[#2b6cb0]/35 text-[#2b6cb0] rounded-2xl px-3.5 py-5 shrink-0">
                <span className="writing-vertical text-[11px] font-extrabold tracking-[0.2em] uppercase">
                  FITUR UTAMA
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <StatCard
              label="Jumlah Kecamatan"
              value="24"
              subtitle="Wilayah administratif"
              icon={MapPin}
              badgeClass="bg-[#2b6cb0]/10 text-[#2b6cb0]"
            />
            <StatCard
              label="Luas Wilayah"
              value={totalLuasFormatted}
              subtitle="Terluas di Jateng"
              icon={Maximize2}
              badgeClass="bg-[#bfdbfe]/25 text-[#5c4e24]"
            />
            <StatCard
              label="Ibu Kota"
              value="Kota Cilacap"
              subtitle="Pusat pemerintahan"
              icon={Building2}
              badgeClass="bg-[#2b6cb0]/10 text-[#2b6cb0]"
            />
            <StatCard
              label="Provinsi"
              value="Jawa Tengah"
              subtitle="Indonesia"
              icon={Landmark}
              badgeClass="bg-[#bfdbfe]/25 text-[#5c4e24]"
            />
          </div>
        </section>

        {/* Daftar 24 kecamatan dan panel profil */}
        <section className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 sm:mb-5">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Daftar Kecamatan</h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Klik salah satu kecamatan untuk melihat profil, potongan peta, demografi, history, dan prediksi 6 semester
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-lg text-xs font-bold bg-[#2b6cb0]/10 text-[#2b6cb0]">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              {kecamatan.length} Kecamatan
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {kecamatan.map((k, i) => {
              const isActive = String(k.id) === String(selectedKec);
              return (
                <button
                  type="button"
                  key={k.id}
                  onClick={() => setSelectedKec(String(k.id))}
                  className={`min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border transition flex items-center gap-2 text-xs sm:text-sm font-medium text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#2b6cb0] border-[#2b6cb0] text-white shadow-sm'
                      : 'bg-[#F8FAFC] border-[#2b6cb0]/15 text-slate-700 hover:border-[#2b6cb0]/50 hover:bg-white'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      isActive ? 'bg-white text-[#2b6cb0]' : 'bg-[#2b6cb0] text-white'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="truncate">{k.nama_kecamatan}</span>
                </button>
              );
            })}
          </div>

          {/* Panel Profil Kecamatan Terpilih */}
          <ProfilKecamatanPanel kecamatanId={selectedKec} geoData={geoData} />
        </section>

        {/* Filter dan data per kecamatan */}
        <section className="space-y-6">
          <div className="bg-white rounded-2xl border border-[#2b6cb0]/25 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Filter className="w-5 h-5 text-[#2b6cb0]" aria-hidden="true" />
                  Data Per Kecamatan
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Pilih kecamatan dan tahun untuk melihat dinamika serta komposisi penduduk
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 w-full md:w-auto">
                <select
                  aria-label="Pilih kecamatan"
                  value={selectedKec}
                  onChange={e => setSelectedKec(e.target.value)}
                  className="w-full sm:w-auto sm:min-w-[210px] min-h-[44px] px-4 py-2.5 text-sm font-medium bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#2b6cb0]/30 focus:border-[#2b6cb0]"
                >
                  <option value="">-- Pilih Kecamatan --</option>
                  {kecamatan.map(k => (
                    <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                  ))}
                </select>

                <select
                  aria-label="Filter tahun dinamika"
                  value={selectedTahun}
                  onChange={e => setSelectedTahun(e.target.value)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-sm font-medium bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#2b6cb0]/30 focus:border-[#2b6cb0]"
                >
                  <option value="">Semua Tahun</option>
                  {TAHUN_LIST.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading && (
            <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-10 text-center text-sm font-semibold text-[#2b6cb0]">
              Memuat data kecamatan...
            </div>
          )}

          {!loading && error && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm font-medium">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => loadKecamatanData(selectedKec, selectedTahun)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && (
            <div className="space-y-6">
              <div className="bg-batik-teal rounded-2xl px-6 py-4 text-white flex flex-wrap items-center justify-between gap-2 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-5 h-5 text-white" aria-hidden="true" />
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    Kecamatan {displayNamaKec} ({selectedTahun ? `Tahun ${selectedTahun}` : '2017 s/d 2025'})
                  </h3>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-white/15 text-white">
                  Data Demografi Resmi
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <span className="w-7 h-7 rounded-full bg-[#2b6cb0] text-white text-xs font-extrabold flex items-center justify-center">
                    1
                  </span>
                  <h4 className="text-base font-extrabold text-[#2b6cb0]">
                    History Dinamika Kependudukan
                  </h4>
                </div>

                {!selectedTahun && dinamika.length > 0 && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div
                      className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
                      role="img"
                      aria-label={`Grafik tren kelahiran dan kematian penduduk Kecamatan ${namaKec}.`}
                    >
                      <p className="text-sm font-bold text-slate-800 mb-3">
                        Tren Kelahiran &amp; Kematian
                      </p>
                      <div className="w-full h-[240px] sm:h-[265px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={dinamika} margin={{ top: 8, right: 8, left: 0, bottom: 22 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="tahun"
                              interval="preserveStartEnd"
                              minTickGap={16}
                              tick={{ fontSize: 10 }}
                              label={{ value: 'Tahun', position: 'insideBottom', offset: -14, fontSize: 10, fill: '#475569' }}
                            />
                            <YAxis
                              width={40}
                              tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(1)}rb` : v)}
                              tick={{ fontSize: 10 }}
                            />
                            <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${Number(v).toLocaleString('id-ID')} jiwa`} />
                            <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                            <Line type="monotone" dataKey="kelahiran" stroke="#2b6cb0" strokeWidth={2.5} name="Kelahiran" dot />
                            <Line type="monotone" dataKey="kematian"  stroke="#dc2626" strokeWidth={2.5} strokeDasharray="5 3" name="Kematian"  dot />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1.5">
                        Sumbu X menunjukkan tahun pencatatan; sumbu Y menunjukkan jumlah kelahiran dan kematian (jiwa).
                      </p>
                    </div>

                    <div
                      className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
                      role="img"
                      aria-label={`Grafik perbandingan migrasi masuk dan migrasi keluar penduduk Kecamatan ${namaKec}.`}
                    >
                      <p className="text-sm font-bold text-slate-800 mb-3">
                        Migrasi Masuk vs Keluar
                      </p>
                      <div className="w-full h-[240px] sm:h-[265px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={dinamika} margin={{ top: 8, right: 8, left: 0, bottom: 22 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="tahun"
                              interval="preserveStartEnd"
                              minTickGap={16}
                              tick={{ fontSize: 10 }}
                              label={{ value: 'Tahun', position: 'insideBottom', offset: -14, fontSize: 10, fill: '#475569' }}
                            />
                            <YAxis
                              width={40}
                              tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(1)}rb` : v)}
                              tick={{ fontSize: 10 }}
                            />
                            <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${Number(v).toLocaleString('id-ID')} jiwa`} />
                            <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                            <Bar dataKey="migrasi_masuk"  fill="#3b82f6" name="Migrasi Masuk" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="migrasi_keluar" fill="#f59e0b" name="Migrasi Keluar" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1.5">
                        Sumbu X menunjukkan tahun pencatatan; sumbu Y menunjukkan jumlah penduduk pindah masuk dan keluar (jiwa).
                      </p>
                    </div>
                  </div>
                )}

                {dinamika.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#2b6cb0] text-white">
                          {['Tahun','Kelahiran','Kematian','Pertumbuhan Alami','Migrasi Masuk','Migrasi Keluar','Migrasi Neto','Pertambahan Total','Laju Pertumbuhan'].map(h => (
                            <th key={h} className="px-3.5 py-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap text-center">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {dinamika.map((d, i) => (
                          <tr key={d.tahun} className={`${i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors text-center`}>
                            <td className="px-3.5 py-2.5 font-bold text-slate-900">{d.tahun}</td>
                            <td className="px-3.5 py-2.5 text-slate-700">{d.kelahiran.toLocaleString('id-ID')}</td>
                            <td className="px-3.5 py-2.5 text-slate-700">{d.kematian.toLocaleString('id-ID')}</td>
                            <td className={`px-3.5 py-2.5 font-semibold ${d.pertumbuhan_alami >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                              {d.pertumbuhan_alami >= 0 ? '+' : ''}{d.pertumbuhan_alami.toLocaleString('id-ID')}
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-700">{d.migrasi_masuk.toLocaleString('id-ID')}</td>
                            <td className="px-3.5 py-2.5 text-slate-700">{d.migrasi_keluar.toLocaleString('id-ID')}</td>
                            <td className={`px-3.5 py-2.5 font-semibold ${d.migrasi_neto >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                              {d.migrasi_neto >= 0 ? '+' : ''}{d.migrasi_neto.toLocaleString('id-ID')}
                            </td>
                            <td className={`px-3.5 py-2.5 font-bold ${d.pertambahan_total >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                              {d.pertambahan_total >= 0 ? '+' : ''}{d.pertambahan_total.toLocaleString('id-ID')}
                            </td>
                            <td className={`px-3.5 py-2.5 font-semibold ${d.laju_pertumbuhan === null ? 'text-slate-600' : d.laju_pertumbuhan >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                              {d.laju_pertumbuhan !== null ? `${d.laju_pertumbuhan}%` : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {dinamika.length === 0 && (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    Data dinamika kependudukan belum tersedia untuk kecamatan ini.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <span className="w-7 h-7 rounded-full bg-[#2b6cb0] text-white text-xs font-extrabold flex items-center justify-center">
                      2
                    </span>
                    <h4 className="text-base font-extrabold text-[#2b6cb0]">
                      Komposisi Usia Penduduk
                    </h4>
                  </div>

                  {!demografis ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      Data komposisi usia belum tersedia untuk kecamatan ini.
                    </p>
                  ) : (
                    <>

                    {/* Ringkasan visual ala referensi: Rasio Gender & Usia Produktif */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl border border-[#2b6cb0]/25 p-4 bg-[#F8FAFC]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-600">Rasio Gender</span>
                          <Users className="w-4 h-4 text-purple-600" />
                        </div>
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span className="text-pink-600">♀</span>
                          <div className="flex-1 flex h-6 rounded-lg overflow-hidden text-[11px] text-white font-bold">
                            <div
                              style={{ width: `${pctPerempuan}%` }}
                              className="bg-pink-500 flex items-center justify-center px-1"
                            >
                              {pctPerempuan}%
                            </div>
                            <div
                              style={{ width: `${pctLaki}%` }}
                              className="bg-blue-500 flex items-center justify-center px-1"
                            >
                              {pctLaki}%
                            </div>
                          </div>
                          <span className="text-blue-600">♂</span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#2b6cb0]/25 p-4 bg-[#F8FAFC]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-600">Usia Produktif</span>
                          <span className="text-sm font-extrabold text-slate-900">{pctProduktif}%</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mb-2">15-64 Tahun</div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, parseFloat(pctProduktif))}%` }}
                            className="h-full bg-blue-500 rounded-full"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                      <div className="space-y-1.5">
                        <div className="h-[240px] w-full" role="img" aria-label={`Grafik batang jumlah penduduk menurut kelompok usia di Kecamatan ${namaKec}.`}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={usiaData} margin={{ top: 8, right: 12, left: 8, bottom: 24 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis
                                dataKey="kategori"
                                tick={{ fontSize: 11 }}
                                label={{ value: 'Kelompok usia', position: 'insideBottom', offset: -14, fontSize: 11, fill: '#475569' }}
                              />
                              <YAxis
                                width={62}
                                tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(0)}rb` : v)}
                                tick={{ fontSize: 11 }}
                                label={{ value: 'Jumlah (jiwa)', angle: -90, position: 'insideLeft', offset: 2, style: { textAnchor: 'middle', fontSize: 10, fill: '#475569' } }}
                              />
                              <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${v.toLocaleString('id-ID')} jiwa`} />
                              <Bar dataKey="jumlah" name="Jumlah" fill="#2b6cb0" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Sumbu X menunjukkan kelompok usia; sumbu Y menunjukkan jumlah penduduk (jiwa).
                        </p>
                      </div>

                      <div className="space-y-2 tabular-nums">
                        {[
                          { label: 'Usia Muda (0-14)',       value: demografis.usia_muda,      cls: 'bg-blue-50 border-blue-100 text-blue-900' },
                          { label: 'Usia Produktif (15-64)', value: demografis.usia_produktif, cls: 'bg-blue-50 border-blue-100 text-blue-900' },
                          { label: 'Usia Lansia (65+)',      value: demografis.usia_lansia,    cls: 'bg-amber-50 border-amber-100 text-amber-900' },
                          { label: 'Laki-laki',              value: demografis.laki_laki,      cls: 'bg-indigo-50 border-indigo-100 text-indigo-900' },
                          { label: 'Perempuan',              value: demografis.perempuan,      cls: 'bg-pink-50 border-pink-100 text-pink-900' },
                          { label: 'Total',                  value: demografis.total,          cls: 'bg-[#2b6cb0] border-[#2b6cb0] text-white' },
                        ].map(item => (
                          <div
                            key={item.label}
                            className={`flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${item.cls}`}
                          >
                            <span className="font-medium">{item.label}</span>
                            <strong className="font-extrabold">{item.value.toLocaleString('id-ID')}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                    </>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <span className="w-7 h-7 rounded-full bg-[#2b6cb0] text-white text-xs font-extrabold flex items-center justify-center">
                      3
                    </span>
                    <h4 className="text-base font-extrabold text-[#2b6cb0]">
                      Komposisi Agama
                    </h4>
                  </div>

                  {!agama ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      Data komposisi agama belum tersedia untuk kecamatan ini.
                    </p>
                  ) : (

                    <div className="flex flex-col items-center gap-5">
                      <div className="w-full flex flex-col items-center">
                        <div className="w-full h-[230px]" role="img" aria-label={`Diagram proporsi penduduk menurut agama di Kecamatan ${namaKec}.`}>
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={agamaData}
                                cx="50%"
                                cy="50%"
                                outerRadius={78}
                                innerRadius={38}
                                paddingAngle={2}
                                dataKey="value"
                                nameKey="name"
                                label={({ percent }) => (percent >= 0.04 ? `${(percent * 100).toFixed(1)}%` : '')}
                                labelLine={false}
                                fontSize={11}
                              >
                                {agamaData.map((_, i) => (
                                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${v.toLocaleString('id-ID')} jiwa`} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-[11px] text-slate-600 text-center">
                          Proporsi penduduk menurut agama dalam persentase (%) dan jumlah jiwa.
                        </p>
                      </div>

                      <div className="w-full space-y-2 tabular-nums">
                        {agamaData.map((item, i) => (
                          <div
                            key={item.name}
                            className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-slate-100 text-xs sm:text-sm"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-3 h-3 rounded-sm shrink-0"
                                style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                              />
                              <span className="font-medium text-slate-700">{item.name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <strong className="text-slate-900">{item.value.toLocaleString('id-ID')}</strong>
                              <span className="text-xs text-slate-600">
                                ({((item.value / agama.total) * 100).toFixed(2)}%)
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Komposisi pekerjaan tingkat kabupaten */}
        {pekerjaan.length > 0 && (
          <section className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#2b6cb0]/10 text-[#2b6cb0] flex items-center justify-center">
                  <Briefcase className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                    Komposisi Pekerjaan Kabupaten Cilacap
                  </h2>
                  <p className="text-xs text-slate-600">
                    Distribusi kategori pekerjaan penduduk berdasarkan jenis kelamin
                  </p>
                </div>
              </div>
              <Link
                to="/prediksi"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2b6cb0] hover:underline"
              >
                Lihat Prediksi Penduduk <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div
                className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
                role="img"
                aria-label="Grafik komposisi pekerjaan penduduk Kabupaten Cilacap berdasarkan jenis kelamin."
              >
                <p className="text-sm font-bold text-slate-800 mb-2">
                  Distribusi Pekerjaan (&gt; 10.000 jiwa)
                </p>
                <div className="w-full h-[330px] sm:h-[360px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={pekerjaan.filter(p => p.total > 10000)}
                      layout="vertical"
                      margin={{ top: 8, right: 12, left: 0, bottom: 22 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        tickFormatter={v => (v / 1000).toFixed(0) + 'rb'}
                        tick={{ fontSize: 10 }}
                        label={{ value: 'Jumlah penduduk (jiwa)', position: 'insideBottom', offset: -14, fontSize: 10, fill: '#475569' }}
                      />
                      <YAxis
                        type="category"
                        dataKey="kategori"
                        tick={{ fontSize: 10 }}
                        width={92}
                      />
                      <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${v.toLocaleString('id-ID')} jiwa`} />
                      <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                      <Bar dataKey="laki_laki" fill="#2b6cb0" name="Laki-laki" stackId="a" />
                      <Bar dataKey="perempuan" fill="#ec4899" name="Perempuan" stackId="a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-slate-600 mt-1.5">
                  Sumbu X menunjukkan jumlah penduduk (jiwa); sumbu Y menunjukkan kategori pekerjaan utama di Kabupaten Cilacap.
                </p>
              </div>

              <div className="lg:col-span-6 overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#2b6cb0] text-white">
                      <th className="px-3.5 py-3 text-left font-bold whitespace-nowrap">Kategori Pekerjaan</th>
                      <th className="px-3.5 py-3 text-right font-bold whitespace-nowrap">Laki-laki</th>
                      <th className="px-3.5 py-3 text-right font-bold whitespace-nowrap">Perempuan</th>
                      <th className="px-3.5 py-3 text-right font-bold whitespace-nowrap">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {pekerjaan.map((p, i) => (
                      <tr key={p.id} className={`${i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
                        <td className="px-3.5 py-2.5 text-left font-medium text-slate-800">{p.kategori}</td>
                        <td className="px-3.5 py-2.5 text-right text-slate-600">{p.laki_laki.toLocaleString('id-ID')}</td>
                        <td className="px-3.5 py-2.5 text-right text-slate-600">{p.perempuan.toLocaleString('id-ID')}</td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-slate-900">{p.total.toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        <DisclaimerNote />
      </div>
    </div>
  );
}
