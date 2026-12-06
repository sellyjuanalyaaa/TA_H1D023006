import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import {
  RefreshCw,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  formatPeriodePanjang,
  getAkurasiInfo,
  getNamaMetodeRamah,
  PENJELASAN_METRIK,
} from '../utils/plainLanguage';
import DisclaimerNote from '../components/DisclaimerNote';

function Perbandingan() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [hasilArima, setHasilArima] = useState(null);
  const [hasilDes, setHasilDes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [namaKec, setNamaKec] = useState('Kedungreja');
  const [showDetailTeknis, setShowDetailTeknis] = useState(false);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedKec) return;
    jalankanBandingkan(selectedKec);
  }, [selectedKec]);

  const jalankanBandingkan = (kecId) => {
    setLoading(true);
    setError(null);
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
      setError('Gagal memuat perbandingan metode. Pastikan server backend berjalan.');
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

  // Pisah MAE/RMSE dan MAPE agar skala sumbu Y seimbang
  const chartMaeRmse = hasilArima && hasilDes ? [
    { metrik: 'MAE',  ARIMA: hasilArima.evaluasi.MAE,  DES: hasilDes.evaluasi.MAE  },
    { metrik: 'RMSE', ARIMA: hasilArima.evaluasi.RMSE, DES: hasilDes.evaluasi.RMSE },
  ] : [];
  const chartMape = hasilArima && hasilDes ? [
    { metrik: 'MAPE (%)', ARIMA: hasilArima.evaluasi.MAPE, DES: hasilDes.evaluasi.MAPE },
  ] : [];

  const chartForecast = hasilArima && hasilDes
    ? hasilArima.periode_forecast.map((p, i) => ({
        periode: p,
        ARIMA: Math.round(hasilArima.hasil_prediksi[i]),
        DES: Math.round(hasilDes.hasil_prediksi[i]),
      }))
    : [];

  const bestName = pemenang();
  const bestHasil = bestName === 'ARIMA' ? hasilArima : hasilDes;
  const bestAkurasi = getAkurasiInfo(bestHasil?.evaluasi?.MAPE);
  const bestInfo = getNamaMetodeRamah(bestName);

  const MetodeCard = ({ hasil, accentBg }) => {
    if (!hasil) return null;
    const isBest = bestName === hasil.metode;
    const akurasi = getAkurasiInfo(hasil.evaluasi?.MAPE);
    const info = getNamaMetodeRamah(hasil.metode);

    return (
      <div
        className={`flex-1 rounded-2xl bg-white p-5 sm:p-6 space-y-4 border ${
          isBest ? 'border-2 border-[#046161]' : 'border-[#046161]/25'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-lg font-extrabold text-slate-900">{info.singkat}</h3>
            <div className="flex items-center gap-1.5">
              {isBest && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#046161] text-white">
                  Paling Akurat
                </span>
              )}
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${akurasi.badgeClass}`}>
                {akurasi.label}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{info.penjelasan}</p>
        </div>

        <div className="border-y border-slate-100 py-3 flex items-center justify-between gap-3 tabular-nums">
          <div>
            <div className="text-xs font-bold text-slate-700">Rata-rata Kesalahan (MAPE)</div>
            <div className="text-xs text-slate-600">Semakin kecil, semakin akurat</div>
          </div>
          <div className="text-xl font-extrabold text-slate-900">{hasil.evaluasi.MAPE}%</div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#046161]/20">
          <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
            <thead>
              <tr className={`${accentBg} text-white`}>
                <th className="px-4 py-2.5 text-left font-bold">Periode</th>
                <th className="px-4 py-2.5 text-right font-bold">Prediksi ke Depan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hasil.periode_forecast.map((p, i) => (
                <tr key={p} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'}>
                  <td className="px-4 py-2 text-slate-700">{formatPeriodePanjang(p)}</td>
                  <td className="px-4 py-2 text-right font-extrabold text-slate-900">
                    {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')} jiwa
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F9F9] pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        <div className="bg-batik-teal rounded-2xl p-6 sm:p-8 text-white ring-1 ring-[#C8B682]/40">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Perbandingan Metode Prediksi
          </h1>
          <p className="text-sm text-teal-100 mt-1.5 max-w-2xl">
            Bandingkan hasil metode ARIMA dan DES untuk melihat metode mana yang paling dekat dengan data sebenarnya di tiap kecamatan.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#046161]/25 p-5 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="select-kec-banding" className="text-xs font-bold text-slate-700">
              Kecamatan
            </label>
            <select
              id="select-kec-banding"
              value={selectedKec}
              onChange={handleKecChange}
              className="px-4 py-2.5 text-sm font-medium bg-[#F6F9F9] border border-[#046161]/30 rounded-xl text-slate-900 min-w-[220px]"
            >
              <option value="">-- Pilih Kecamatan --</option>
              {kecamatan.map(k => (
                <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => jalankanBandingkan(selectedKec)}
            disabled={loading || !selectedKec}
            className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white text-sm font-bold transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Menghitung...' : 'Bandingkan Ulang'}
          </button>
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-[#046161]/20 p-10 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#046161]">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Membandingkan akurasi kedua metode...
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
              onClick={() => jalankanBandingkan(selectedKec)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Coba Lagi
            </button>
          </div>
        )}

        {hasilArima && hasilDes && (
          <div className="space-y-6">
            <section
              aria-label="Kesimpulan perbandingan metode"
              className="bg-white border border-[#046161]/30 border-l-4 border-l-[#046161] rounded-2xl px-5 py-4 space-y-1"
            >
              <div className="text-sm sm:text-base font-extrabold text-slate-900">
                Untuk Kecamatan {namaKec}, metode paling akurat adalah{' '}
                <span className="text-[#046161]">{bestInfo.singkat}</span>.
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {bestAkurasi.ringkas} Semakin kecil angka kesalahannya, semakin akurat hasil perkiraannya.
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <MetodeCard hasil={hasilArima} accentBg="bg-[#046161]" />
              <MetodeCard hasil={hasilDes}   accentBg="bg-slate-700" />
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 space-y-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Perbandingan Prediksi ke Depan (6 Semester)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Perbandingan perkiraan jumlah penduduk dari metode ARIMA dan DES untuk 6 semester mendatang.
                </p>
              </div>
              <div
                role="img"
                aria-label={`Grafik batang perbandingan prediksi jumlah penduduk Kecamatan ${namaKec} 6 semester ke depan antara metode ARIMA dan DES.`}
              >
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={chartForecast} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="periode" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={v => v.toLocaleString('id-ID')} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={v => `${v.toLocaleString('id-ID')} jiwa`} />
                    <Legend />
                    <Bar dataKey="ARIMA" fill="#046161" name="Prediksi ARIMA" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="DES"   fill="#475569" name="Prediksi DES"   radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDetailTeknis(prev => !prev)}
                aria-expanded={showDetailTeknis}
                className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F6F9F9] transition-colors"
              >
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900">
                    Detail Teknis: Perbandingan Metrik Evaluasi (MAE, RMSE, MAPE)
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Buka bagian ini untuk melihat rincian angka kesalahan pada data uji (semakin kecil angkanya, semakin akurat).
                  </div>
                </div>
                {showDetailTeknis ? (
                  <ChevronUp className="w-5 h-5 text-[#046161] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#046161] shrink-0" aria-hidden="true" />
                )}
              </button>

              {showDetailTeknis && (
                <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-700">
                    <div className="rounded-xl bg-[#F6F9F9] border border-slate-200 p-3.5">
                      <strong className="text-slate-900">MAE:</strong> {PENJELASAN_METRIK.MAE}
                    </div>
                    <div className="rounded-xl bg-[#F6F9F9] border border-slate-200 p-3.5">
                      <strong className="text-slate-900">RMSE:</strong> {PENJELASAN_METRIK.RMSE}
                    </div>
                    <div className="rounded-xl bg-[#F6F9F9] border border-slate-200 p-3.5">
                      <strong className="text-slate-900">MAPE:</strong> {PENJELASAN_METRIK.MAPE}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div
                      className="md:col-span-2"
                      role="img"
                      aria-label={`Grafik perbandingan MAE dan RMSE antara ARIMA dan DES untuk Kecamatan ${namaKec}. Semakin rendah batang grafik, semakin akurat.`}
                    >
                      <p className="text-xs font-bold text-slate-700 mb-3">
                        MAE &amp; RMSE (satuan jiwa, semakin kecil semakin akurat)
                      </p>
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={chartMaeRmse} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="metrik" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={v => `${Number(v).toLocaleString('id-ID')} jiwa`} />
                          <Legend />
                          <Bar dataKey="ARIMA" fill="#046161" name="ARIMA" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="DES"   fill="#475569" name="DES"   radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div
                      role="img"
                      aria-label={`Grafik perbandingan MAPE antara ARIMA (${hasilArima.evaluasi.MAPE}%) dan DES (${hasilDes.evaluasi.MAPE}%) untuk Kecamatan ${namaKec}.`}
                    >
                      <p className="text-xs font-bold text-slate-700 mb-3">
                        MAPE (%, semakin kecil semakin akurat)
                      </p>
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={chartMape} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="metrik" tick={{ fontSize: 12 }} />
                          <YAxis tickFormatter={v => `${v}%`} tick={{ fontSize: 12 }} />
                          <Tooltip formatter={v => `${v}%`} />
                          <Legend />
                          <Bar dataKey="ARIMA" fill="#046161" name="ARIMA" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="DES"   fill="#475569" name="DES"   radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <DisclaimerNote />
          </div>
        )}
      </div>
    </div>
  );
}

export default Perbandingan;
