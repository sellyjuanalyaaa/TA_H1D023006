import { useEffect, useRef, useState } from 'react';
import { getKecamatanProfil, getPrediksi, downloadLaporanPdf } from '../api';
import { getAkurasiInfo, formatPeriodePanjang } from '../utils/plainLanguage';
import useChartTooltipTrigger from '../utils/useChartTooltipTrigger';
import DisclaimerNote from './DisclaimerNote';
import MiniPetaKecamatan from './MiniPetaKecamatan';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  MapPin,
  Users,
  Home,
  Maximize2,
  Building2,
  Landmark,
  TrendingUp,
  History,
  Loader2,
  Map,
  FileDown,
} from 'lucide-react';

export default function ProfilKecamatanPanel({ kecamatanId, geoData }) {
  const tooltipTrigger = useChartTooltipTrigger();
  const [profil, setProfil] = useState(null);
  const [prediksi, setPrediksi] = useState(null);
  const [loadingProfil, setLoadingProfil] = useState(false);
  const [loadingPred, setLoadingPred] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [subTab, setSubTab] = useState('prediksi'); // 'prediksi' | 'history'

  const handleUnduhPdfKec = async () => {
    setDownloadingPdf(true);
    try {
      await downloadLaporanPdf(kecamatanId, 6);
    } catch (e) {
      alert(e.message || 'Gagal mengunduh laporan PDF kecamatan.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const predCacheRef = useRef({});
  const activeIdRef = useRef(null);

  useEffect(() => {
    if (!kecamatanId) return;
    activeIdRef.current = kecamatanId;

    setLoadingProfil(true);
    getKecamatanProfil(kecamatanId)
      .then((res) => {
        if (activeIdRef.current === kecamatanId) {
          setProfil(res.data);
          setLoadingProfil(false);
        }
      })
      .catch(() => {
        if (activeIdRef.current === kecamatanId) {
          setProfil(null);
          setLoadingProfil(false);
        }
      });

    // Prediksi 6 semester (otomatis pilih metode terbaik ARIMA vs DES, dengan cache)
    if (predCacheRef.current[kecamatanId]) {
      setPrediksi(predCacheRef.current[kecamatanId]);
      setLoadingPred(false);
      return;
    }

    setLoadingPred(true);
    setPrediksi(null);
    Promise.all([
      getPrediksi(kecamatanId, 'arima', 6),
      getPrediksi(kecamatanId, 'des', 6),
    ])
      .then(([resArima, resDes]) => {
        const pdArima = resArima.data;
        const pdDes = resDes.data;
        const pakaiArima = pdArima.evaluasi.MAPE <= pdDes.evaluasi.MAPE;
        const best = pakaiArima ? pdArima : pdDes;
        const result = {
          metode: pakaiArima ? 'ARIMA' : 'DES',
          evaluasi: best.evaluasi,
          rows: best.periode_forecast.map((p, i) => ({
            periode: p,
            nilai: Math.round(best.hasil_prediksi[i]),
          })),
        };
        predCacheRef.current[kecamatanId] = result;
        if (activeIdRef.current === kecamatanId) {
          setPrediksi(result);
          setLoadingPred(false);
        }
      })
      .catch(() => {
        if (activeIdRef.current === kecamatanId) {
          setPrediksi(null);
          setLoadingPred(false);
        }
      });
  }, [kecamatanId]);

  if (!kecamatanId) return null;

  if (loadingProfil && !profil) {
    return (
      <div className="mt-6 rounded-2xl border border-[#2b6cb0]/25 bg-[#F8FAFC] p-8 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#2b6cb0]">
        <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        Memuat profil kecamatan...
      </div>
    );
  }

  if (!profil?.kecamatan) return null;

  const kec = profil.kecamatan;
  const history = profil.history_penduduk || [];
  const demografis = profil.demografis;
  const agama = profil.agama;

  const kepadatan =
    kec.penduduk_2025 && kec.luas_wilayah_km2
      ? Math.round(kec.penduduk_2025 / kec.luas_wilayah_km2)
      : null;

  const totalGender = demografis
    ? (demografis.laki_laki || 0) + (demografis.perempuan || 0)
    : 0;
  const pctPerempuan =
    totalGender > 0 ? ((demografis.perempuan / totalGender) * 100).toFixed(1) : '0.0';
  const pctLaki =
    totalGender > 0 ? ((demografis.laki_laki / totalGender) * 100).toFixed(1) : '0.0';

  const agamaList = agama
    ? [
        { name: 'Islam', value: agama.islam },
        { name: 'Kristen', value: agama.kristen },
        { name: 'Katolik', value: agama.katolik },
        { name: 'Hindu', value: agama.hindu },
        { name: 'Budha', value: agama.budha },
        { name: 'Khonghucu', value: agama.khonghucu },
        { name: 'Kepercayaan', value: agama.kepercayaan },
      ].filter((a) => a.value > 0)
    : [];

  // Gabungkan history + prediksi untuk grafik tren
  const combinedChartData = [
    ...history.map((h) => ({
      periode: h.periode,
      aktual: h.jumlah_penduduk,
      prediksi: null,
    })),
    ...(prediksi?.rows || []).map((p) => ({
      periode: p.periode,
      aktual: null,
      prediksi: p.nilai,
    })),
  ];

  return (
    <div className="mt-5 rounded-2xl border-2 border-[#2b6cb0]/30 bg-[#F8FAFC] p-3 sm:p-6 space-y-4 sm:space-y-6 shadow-sm">
      <div className="bg-batik-teal rounded-xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {kec.kode_wilayah && (
              <span className="text-[11px] font-extrabold tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 text-white">
                Kode {kec.kode_wilayah}
              </span>
            )}
            <span className="text-[11px] font-semibold text-white/95">
              Profil Resmi Tahun 2025
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Kecamatan {kec.nama_kecamatan}
          </h3>
          {kec.alamat_kantor && (
            <p className="text-xs text-white/95 mt-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
              <span>{kec.alamat_kantor}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          {kec.jumlah_desa_kel != null && (
            <span className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-bold text-white">
              {kec.jumlah_desa_kel} {kec.tipe_desa_kel || 'Desa'}
            </span>
          )}
          {kec.jumlah_rt != null && kec.jumlah_rw != null && (
            <span className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-bold text-white">
              {kec.jumlah_rt} RT · {kec.jumlah_rw} RW
            </span>
          )}
          <button
            type="button"
            onClick={handleUnduhPdfKec}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F8FAFC] disabled:opacity-60 text-[#2b6cb0] text-xs font-extrabold shadow-xs transition-colors"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{downloadingPdf ? 'Membuat PDF...' : 'Unduh PDF'}</span>
          </button>
        </div>
      </div>

      {/* Baris 1: Potongan Peta + Ringkasan & Narasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Kiri: Potongan Peta Kecamatan */}
        <div className="lg:col-span-4 space-y-3">
          <MiniPetaKecamatan geoData={geoData} namaKecamatan={kec.nama_kecamatan} />

          <div className="grid grid-cols-2 gap-2.5 tabular-nums">
            <div className="bg-white rounded-xl border border-[#2b6cb0]/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                <span>Penduduk 2025</span>
                <Users className="w-3.5 h-3.5 text-[#2b6cb0]" aria-hidden="true" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                {kec.penduduk_2025 ? kec.penduduk_2025.toLocaleString('id-ID') : '-'}
              </div>
              <div className="text-[11px] text-slate-600">jiwa (Des 2025)</div>
            </div>

            <div className="bg-white rounded-xl border border-[#2b6cb0]/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                <span>Kepala Keluarga</span>
                <Home className="w-3.5 h-3.5 text-[#2b6cb0]" aria-hidden="true" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                {kec.jumlah_kk ? kec.jumlah_kk.toLocaleString('id-ID') : '-'}
              </div>
              <div className="text-[11px] text-slate-600">KK terdaftar</div>
            </div>

            <div className="bg-white rounded-xl border border-[#2b6cb0]/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                <span>Luas Wilayah</span>
                <Maximize2 className="w-3.5 h-3.5 text-[#2b6cb0]" aria-hidden="true" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                {kec.luas_wilayah_km2 ? `${kec.luas_wilayah_km2.toLocaleString('id-ID')} km²` : '-'}
              </div>
              <div className="text-[11px] text-slate-600">
                {kepadatan ? `~${kepadatan.toLocaleString('id-ID')} jiwa/km²` : 'Luas administratif'}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#2b6cb0]/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                <span>Wilayah</span>
                <Building2 className="w-3.5 h-3.5 text-[#2b6cb0]" aria-hidden="true" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                {kec.jumlah_desa_kel ?? '-'} {kec.tipe_desa_kel || 'Desa'}
              </div>
              <div className="text-[11px] text-slate-600">
                {kec.jumlah_rt ?? '-'} RT / {kec.jumlah_rw ?? '-'} RW
              </div>
            </div>
          </div>
        </div>

        {/* Kanan: Narasi Penduduk, Pemerintahan, Daftar Desa & Ringkasan Demografi */}
        <div className="lg:col-span-8 space-y-4">
          {/* Narasi a & b */}
          <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 space-y-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#2b6cb0] mb-1">
                a. Penduduk
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {kec.narasi_penduduk || 'Narasi penduduk belum tersedia.'}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#2b6cb0] mb-1">
                b. Pemerintahan
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {kec.narasi_pemerintahan || 'Narasi pemerintahan belum tersedia.'}
              </p>
            </div>

            {kec.daftar_desa && kec.daftar_desa.length > 0 && (
              <div className="border-t border-slate-100 pt-3.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                  <Map className="w-3.5 h-3.5 text-[#2b6cb0]" />
                  Daftar {kec.tipe_desa_kel || 'Desa'} ({kec.daftar_desa.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {kec.daftar_desa.map((desa) => (
                    <span
                      key={desa}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#2b6cb0]/15 text-xs font-medium text-slate-700"
                    >
                      {desa}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Ringkasan Demografis (Usia, Gender & Agama) */}
          {(demografis || agamaList.length > 0) && (
            <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#2b6cb0] flex items-center gap-1.5">
                <Landmark className="w-4 h-4" />
                Informasi Demografis Kecamatan {kec.nama_kecamatan}
              </div>

              {demografis && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  {/* Rasio Gender */}
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5">
                    <div className="text-xs font-bold text-slate-600 mb-2">Rasio Gender</div>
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
                    <div className="flex justify-between text-[11px] text-slate-600 mt-1.5 tabular-nums">
                      <span>Perempuan: <strong>{demografis.perempuan?.toLocaleString('id-ID')}</strong></span>
                      <span>Laki-laki: <strong>{demografis.laki_laki?.toLocaleString('id-ID')}</strong></span>
                    </div>
                  </div>

                  {/* Usia */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 tabular-nums text-center">
                    <div className="rounded-xl bg-blue-50 border border-blue-100 p-2.5">
                      <div className="text-[10px] font-semibold text-blue-700">Muda (0-14)</div>
                      <div className="text-sm font-extrabold text-blue-900 mt-0.5">
                        {demografis.usia_muda?.toLocaleString('id-ID')}
                      </div>
                    </div>
                    <div className="rounded-xl bg-blue-50 border border-blue-100 p-2.5">
                      <div className="text-[10px] font-semibold text-blue-700">Produktif</div>
                      <div className="text-sm font-extrabold text-blue-900 mt-0.5">
                        {demografis.usia_produktif?.toLocaleString('id-ID')}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-xl bg-amber-50 border border-amber-100 p-2.5">
                      <div className="text-[10px] font-semibold text-amber-700">Lansia (65+)</div>
                      <div className="text-sm font-extrabold text-amber-900 mt-0.5">
                        {demografis.usia_lansia?.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {agamaList.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-600 mb-2">Komposisi Agama</div>
                  <div className="flex flex-wrap gap-2 tabular-nums">
                    {agamaList.map((a) => (
                      <span
                        key={a.name}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F8FAFC] border border-[#2b6cb0]/15 text-xs text-slate-700"
                      >
                        <span className="font-semibold">{a.name}:</span>
                        <strong className="text-slate-900">{a.value.toLocaleString('id-ID')}</strong>
                        {agama?.total > 0 && (
                          <span className="text-slate-600">
                            ({((a.value / agama.total) * 100).toFixed(1)}%)
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Baris 2: Grafik History + Prediksi 6 Semester & Tabel */}
      <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-3 sm:p-5 space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#2b6cb0] shrink-0" />
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
              History Penduduk &amp; Prediksi 6 Semester ke Depan
            </h4>
            {prediksi && (
              <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-md border ${getAkurasiInfo(prediksi.evaluasi.MAPE).badgeClass}`}>
                {prediksi.metode} ({getAkurasiInfo(prediksi.evaluasi.MAPE).label}, meleset {prediksi.evaluasi.MAPE.toFixed(2)}%)
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:inline-flex p-1 rounded-xl bg-[#F8FAFC] border border-[#2b6cb0]/15 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSubTab('prediksi')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                subTab === 'prediksi'
                  ? 'bg-[#2b6cb0] text-white'
                  : 'text-slate-600 hover:text-[#2b6cb0]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Prediksi (6 Smt)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('history')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                subTab === 'history'
                  ? 'bg-[#2b6cb0] text-white'
                  : 'text-slate-600 hover:text-[#2b6cb0]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              History ({history.length} Smt)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Grafik gabungan */}
          <div
            className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3 sm:p-4"
            role="img"
            aria-label={`Grafik data sebenarnya dan prediksi 6 semester ke depan untuk Kecamatan ${kec.nama_kecamatan}.`}
          >
            <p className="text-xs font-bold text-slate-800 mb-2">
              Tren Jumlah Penduduk &amp; Prediksi 6 Semester — Kec. {kec.nama_kecamatan} (jiwa)
            </p>
            {combinedChartData.length > 0 ? (
              <>
                <div className="w-full h-[250px] sm:h-[275px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={combinedChartData} margin={{ top: 8, right: 8, left: 0, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="periode"
                        interval="preserveStartEnd"
                        minTickGap={24}
                        tick={{ fontSize: 10 }}
                        label={{ value: 'Periode (tahun-semester)', position: 'insideBottom', offset: -12, fontSize: 10, fill: '#475569' }}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}rb` : v)}
                        tick={{ fontSize: 10 }}
                        width={42}
                      />
                      <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={(v) => (v ? v.toLocaleString('id-ID') + ' jiwa' : '-')} />
                      <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 6 }} />
                      <Line
                        type="monotone"
                        dataKey="aktual"
                        stroke="#2b6cb0"
                        strokeWidth={2.5}
                        dot={{ r: 2.5 }}
                        name="Data sebenarnya"
                        connectNulls={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="prediksi"
                        stroke="#4299e1"
                        strokeWidth={2.5}
                        strokeDasharray="6 4"
                        dot={{ r: 3 }}
                        name="Prediksi ke depan"
                        connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-slate-600 mt-1.5">
                  Sumbu X menunjukkan periode (tahun-semester); sumbu Y menunjukkan jumlah penduduk (jiwa).
                </p>
              </>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-xs text-slate-600">
                Data history belum tersedia.
              </div>
            )}
          </div>

          {/* Tabel Prediksi / History */}
          <div className="lg:col-span-5">
            {subTab === 'prediksi' ? (
              loadingPred ? (
                <div className="h-[260px] rounded-2xl border border-[#2b6cb0]/15 flex items-center justify-center gap-2 text-xs font-semibold text-[#2b6cb0]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menghitung prediksi 6 semester...
                </div>
              ) : prediksi ? (
                <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20 tabular-nums">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#2b6cb0] text-white">
                        <th className="px-4 py-2.5 text-left font-bold">Periode</th>
                        <th className="px-4 py-2.5 text-right font-bold">Prediksi Penduduk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {prediksi.rows.map((r, i) => (
                        <tr key={r.periode} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                          <td className="px-4 py-2 font-medium text-slate-700">{formatPeriodePanjang(r.periode)}</td>
                          <td className="px-4 py-2 text-right font-extrabold text-slate-900">
                            {r.nilai.toLocaleString('id-ID')} jiwa
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="h-[260px] rounded-xl border border-slate-200 flex items-center justify-center text-xs text-slate-600">
                  Prediksi tidak tersedia.
                </div>
              )
            ) : (
              <div className="max-h-[260px] overflow-auto rounded-2xl border border-[#2b6cb0]/20 tabular-nums">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead className="sticky top-0">
                    <tr className="bg-[#2b6cb0] text-white">
                      <th className="px-4 py-2.5 text-left font-bold">Periode</th>
                      <th className="px-4 py-2.5 text-right font-bold">Jumlah Penduduk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((h, i) => (
                      <tr key={h.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                        <td className="px-4 py-2 font-medium text-slate-700">{formatPeriodePanjang(h.periode)}</td>
                        <td className="px-4 py-2 text-right font-bold text-slate-900">
                          {h.jumlah_penduduk.toLocaleString('id-ID')} jiwa
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <DisclaimerNote />
      </div>
    </div>
  );
}
