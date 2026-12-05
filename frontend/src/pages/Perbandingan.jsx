import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { RefreshCw, CheckCircle2, Award, Loader2, AlertCircle } from 'lucide-react';

function Perbandingan() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [hasilArima, setHasilArima] = useState(null);
  const [hasilDes, setHasilDes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [namaKec, setNamaKec] = useState('Kedungreja');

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
      setError('Gagal memuat perbandingan model. Pastikan server backend berjalan.');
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

  const MetodeCard = ({ hasil, accentBg, accentText }) => {
    if (!hasil) return null;
    const isBest = pemenang() === hasil.metode;
    return (
      <div
        className={`flex-1 rounded-2xl p-5 sm:p-6 relative transition-colors shadow-xs ${
          isBest
            ? 'border-2 border-emerald-600 bg-emerald-50/40'
            : 'border border-[#046161]/25 bg-white'
        }`}
      >
        {isBest && (
          <span className="inline-flex items-center gap-1 absolute -top-3 left-5 bg-emerald-700 text-white text-xs font-bold px-3 py-1 rounded-md shadow-xs">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            Terbaik
          </span>
        )}

        <div className="flex items-center justify-between mb-4 mt-1">
          <h3 className={`text-lg font-extrabold ${accentText}`}>{hasil.metode}</h3>
          <span className="text-xs font-semibold text-slate-600">6 Semester</span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-5 tabular-nums">
          {[
            { label: 'MAE',  val: hasil.evaluasi.MAE.toLocaleString('id-ID') },
            { label: 'RMSE', val: hasil.evaluasi.RMSE.toLocaleString('id-ID') },
            { label: 'MAPE', val: `${hasil.evaluasi.MAPE}%` },
          ].map(e => (
            <div key={e.label} className="p-2.5 rounded-xl border border-[#046161]/15 bg-[#F6F9F9] text-center text-slate-900">
              <div className="text-[11px] font-semibold text-slate-600">{e.label}</div>
              <div className="font-extrabold text-sm mt-0.5">{e.val}</div>
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/80">
          <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
            <thead>
              <tr className={`${accentBg} text-white`}>
                <th className="px-4 py-2.5 text-left font-bold">Periode</th>
                <th className="px-4 py-2.5 text-right font-bold">Prediksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hasil.periode_forecast.map((p, i) => (
                <tr key={p} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'}>
                  <td className="px-4 py-2 text-slate-700 font-medium">{p}</td>
                  <td className="px-4 py-2 text-right font-bold text-slate-900">
                    {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')}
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

        <div className="bg-batik-teal rounded-2xl p-6 sm:p-8 text-white shadow-md ring-1 ring-[#C8B682]/40">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Perbandingan ARIMA vs DES
          </h1>
          <p className="text-sm text-teal-100 mt-1.5">
            Bandingkan akurasi kedua metode prediksi per kecamatan di Kabupaten Cilacap
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#046161]/25 p-5 shadow-xs flex flex-wrap gap-3 items-center justify-between">
          <select
            aria-label="Pilih kecamatan"
            value={selectedKec}
            onChange={handleKecChange}
            className="px-4 py-2.5 text-sm font-medium bg-[#F6F9F9] border border-[#046161]/30 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#046161]/30 focus:border-[#046161] min-w-[220px]"
          >
            <option value="">-- Pilih Kecamatan --</option>
            {kecamatan.map(k => (
              <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => jalankanBandingkan(selectedKec)}
            disabled={loading || !selectedKec}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white text-sm font-bold shadow-xs transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Menghitung...' : 'Bandingkan Ulang'}
          </button>
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-[#046161]/20 p-10 flex items-center justify-center gap-3 text-sm font-semibold text-[#046161]">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            Menghitung kedua metode...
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
            {/* Banner pemenang */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center gap-3 text-emerald-900 text-sm sm:text-base shadow-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                Metode terbaik untuk Kecamatan <strong>{namaKec}</strong>:{' '}
                <strong className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-xs sm:text-sm">
                  {pemenang()}
                </strong>{' '}
                <span className="text-emerald-700 text-xs sm:text-sm">(MAPE lebih rendah)</span>
              </div>
            </div>

            {/* Card dua metode */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <MetodeCard hasil={hasilArima} accentBg="bg-[#046161]" accentText="text-[#046161]" />
              <MetodeCard hasil={hasilDes}   accentBg="bg-indigo-600" accentText="text-indigo-700" />
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-slate-900">
                Perbandingan Metrik Evaluasi
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2 rounded-xl border border-slate-200/80 bg-[#FAFCFC] p-4">
                  <p className="text-xs font-bold text-slate-600 mb-3">MAE &amp; RMSE</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={chartMaeRmse} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="metrik" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="ARIMA" fill="#046161" name="ARIMA" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="DES"   fill="#6366f1" name="DES"   radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-[#FAFCFC] p-4">
                  <p className="text-xs font-bold text-slate-600 mb-3">MAPE (%)</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={chartMape} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="metrik" />
                      <YAxis tickFormatter={v => `${v}%`} />
                      <Tooltip formatter={v => `${v}%`} />
                      <Legend />
                      <Bar dataKey="ARIMA" fill="#046161" name="ARIMA" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="DES"   fill="#6366f1" name="DES"   radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900 mb-4">
                Perbandingan Hasil Forecast
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartForecast} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="periode" />
                  <YAxis tickFormatter={v => v.toLocaleString('id-ID')} />
                  <Tooltip formatter={v => v.toLocaleString('id-ID')} />
                  <Legend />
                  <Bar dataKey="ARIMA" fill="#046161" name="ARIMA" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="DES"   fill="#6366f1" name="DES"   radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Perbandingan;
