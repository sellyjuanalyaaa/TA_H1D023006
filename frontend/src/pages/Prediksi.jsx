import { useState, useEffect } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import {
  RefreshCw,
  Activity,
  BarChart3,
  Percent,
  AlertCircle,
  Loader2,
  Calendar,
} from 'lucide-react';

function Prediksi() {
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [metode, setMetode] = useState('arima');
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
  }, []);

  // Auto-load saat pertama kali + saat kecamatan/metode berubah
  useEffect(() => {
    if (!selectedKec) return;
    jalankanPrediksi(selectedKec, metode);
  }, [selectedKec, metode]);

  const jalankanPrediksi = (kecId, met) => {
    setLoading(true);
    setHasil(null);
    setError(null);
    getPrediksi(kecId, met, 6)
      .then(res => {
        setHasil(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError('Gagal memuat prediksi. Pastikan backend berjalan.');
        setLoading(false);
      });
  };

  const buildChartData = () => {
    if (!hasil) return [];
    const data = [];

    const aktualTraining = hasil.data_training ?? [];
    const aktualTesting  = hasil.data_testing  ?? [];

    // Data aktual training
    hasil.periode_training.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTraining[i] ?? null,
        prediksi_testing: null,
        forecast: null
      });
    });

    // Data testing: aktual vs prediksi
    hasil.periode_testing.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTesting[i] ?? null,
        prediksi_testing: hasil.pred_testing?.[i] != null ? Math.round(hasil.pred_testing[i]) : null,
        forecast: null
      });
    });

    // Forecast ke depan
    hasil.periode_forecast.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: null,
        prediksi_testing: null,
        forecast: hasil.hasil_prediksi?.[i] != null ? Math.round(hasil.hasil_prediksi[i]) : null
      });
    });

    return data;
  };

  return (
    <div className="min-h-screen bg-[#F6F9F9] pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">

        <div className="bg-batik-teal rounded-2xl p-6 sm:p-8 text-white shadow-md ring-1 ring-[#C8B682]/40">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Prediksi Pertumbuhan Penduduk
          </h1>
          <p className="text-sm text-teal-100 mt-1.5">
            Kabupaten Cilacap, Model ARIMA &amp; Double Exponential Smoothing
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#046161]/25 p-5 shadow-xs flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-3 items-center flex-1">
            <select
              aria-label="Pilih kecamatan"
              value={selectedKec}
              onChange={e => setSelectedKec(e.target.value)}
              className="px-4 py-2.5 text-sm font-medium bg-[#F6F9F9] border border-[#046161]/30 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#046161]/30 focus:border-[#046161] min-w-[210px]"
            >
              <option value="">-- Pilih Kecamatan --</option>
              {kecamatan.map(k => (
                <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
              ))}
            </select>

            <select
              aria-label="Pilih metode prediksi"
              value={metode}
              onChange={e => setMetode(e.target.value)}
              className="px-4 py-2.5 text-sm font-medium bg-[#F6F9F9] border border-[#046161]/30 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#046161]/30 focus:border-[#046161]"
            >
              <option value="arima">ARIMA</option>
              <option value="des">Double Exponential Smoothing</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => jalankanPrediksi(selectedKec, metode)}
            disabled={loading || !selectedKec}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white text-sm font-bold shadow-xs transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Menghitung...' : 'Hitung Ulang'}
          </button>
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-[#046161]/20 p-10 flex items-center justify-center gap-3 text-sm font-semibold text-[#046161]">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            Menghitung prediksi...
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl px-5 py-4 flex items-center gap-3 text-sm font-medium">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {hasil && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Hasil Prediksi:{' '}
                <span className="text-[#046161]">{hasil.metode?.toUpperCase()}</span>
              </h2>
              <span className="text-xs font-bold px-3 py-1 rounded-lg bg-[#046161]/10 text-[#046161]">
                6 Periode ke Depan
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              {[
                {
                  label: 'MAE (Mean Absolute Error)',
                  value: hasil.evaluasi?.MAE?.toLocaleString('id-ID', { maximumFractionDigits: 2 }),
                  icon: Activity,
                  badge: 'bg-[#046161]/10 text-[#046161]',
                },
                {
                  label: 'RMSE (Root Mean Squared Error)',
                  value: hasil.evaluasi?.RMSE?.toLocaleString('id-ID', { maximumFractionDigits: 2 }),
                  icon: BarChart3,
                  badge: 'bg-[#C8B682]/25 text-[#5c4e24]',
                },
                {
                  label: 'MAPE (Mean Absolute % Error)',
                  value: `${hasil.evaluasi?.MAPE}%`,
                  icon: Percent,
                  badge: 'bg-[#046161]/10 text-[#046161]',
                },
              ].map(e => {
                const Icon = e.icon;
                return (
                  <div
                    key={e.label}
                    className="bg-white rounded-xl border border-[#046161]/30 px-5 py-4 flex items-center justify-between gap-4 shadow-xs"
                  >
                    <div>
                      <div className="text-xs font-medium text-slate-600 mb-1">{e.label}</div>
                      <div className="text-2xl font-extrabold text-slate-900">{e.value}</div>
                    </div>
                    <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${e.badge}`}>
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900 mb-4">
                Grafik Aktual vs Prediksi
              </h3>
              <ResponsiveContainer width="100%" height={340}>
                <LineChart data={buildChartData()} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="periode" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => v ? v.toLocaleString('id-ID') : ''} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={v => v ? v.toLocaleString('id-ID') : '-'} />
                  <Legend />
                  <Line type="monotone" dataKey="aktual"           stroke="#64748b" name="Aktual"           dot strokeWidth={2.5} connectNulls={false} />
                  <Line type="monotone" dataKey="prediksi_testing" stroke="#046161" name="Prediksi Testing" dot strokeWidth={2.5} connectNulls={false} />
                  <Line type="monotone" dataKey="forecast"         stroke="#10b981" name="Forecast"         dot strokeWidth={2.5} strokeDasharray="5 5" connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 shadow-xs">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-[#046161]" aria-hidden="true" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Hasil Prediksi ke Depan
                </h3>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#046161]/20 max-w-xl">
                <table className="w-full text-sm border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#046161] text-white">
                      <th className="px-5 py-3 text-left font-bold">Periode</th>
                      <th className="px-5 py-3 text-right font-bold">Jumlah Penduduk (Prediksi)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hasil.periode_forecast.map((p, i) => (
                      <tr key={p} className={`${i % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                        <td className="px-5 py-3 font-medium text-slate-700">{p}</td>
                        <td className="px-5 py-3 text-right font-extrabold text-slate-900">
                          {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Prediksi;
