import { useState, useEffect, useRef } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import useChartTooltipTrigger from '../utils/useChartTooltipTrigger';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import {
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  formatPeriodePanjang,
  getAkurasiInfo,
  getNamaMetodeRamah,
  PENJELASAN_METRIK,
  PENJELASAN_ISTILAH,
} from '../utils/plainLanguage';
import DisclaimerNote from '../components/DisclaimerNote';

function Prediksi() {
  const tooltipTrigger = useChartTooltipTrigger();
  const [kecamatan, setKecamatan] = useState([]);
  const [selectedKec, setSelectedKec] = useState('1');
  const [metode, setMetode] = useState('auto');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedKec) return;
    jalankanPrediksi(selectedKec, metode);
  }, [selectedKec, metode]);

  // Nomor permintaan terakhir: jawaban dari pilihan lama diabaikan
  const permintaanRef = useRef(0);

  const jalankanPrediksi = (kecId, met) => {
    const nomor = ++permintaanRef.current;
    setLoading(true);
    setHasil(null);
    setError(null);

    if (met === 'auto') {
      Promise.all([
        getPrediksi(kecId, 'arima', 6),
        getPrediksi(kecId, 'des', 6),
      ])
        .then(([resArima, resDes]) => {
          if (nomor !== permintaanRef.current) return;
          const pdArima = resArima.data;
          const pdDes = resDes.data;
          const best = pdArima.evaluasi.MAPE <= pdDes.evaluasi.MAPE ? pdArima : pdDes;
          setHasil({ ...best, dipilihkanOtomatis: true });
          setLoading(false);
        })
        .catch(err => {
          if (nomor !== permintaanRef.current) return;
          console.error(err);
          setError(err.response?.data?.error || 'Gagal memuat prediksi. Pastikan server backend berjalan.');
          setLoading(false);
        });
      return;
    }

    getPrediksi(kecId, met, 6)
      .then(res => {
        if (nomor !== permintaanRef.current) return;
        setHasil({ ...res.data, dipilihkanOtomatis: false });
        setLoading(false);
      })
      .catch(err => {
        if (nomor !== permintaanRef.current) return;
        console.error(err);
        setError(err.response?.data?.error || 'Gagal memuat prediksi. Pastikan server backend berjalan.');
        setLoading(false);
      });
  };

  const buildChartData = () => {
    if (!hasil) return [];
    const data = [];

    const aktualTraining = hasil.data_training ?? [];
    const aktualTesting  = hasil.data_testing  ?? [];

    hasil.periode_training.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTraining[i] ?? null,
        prediksi_testing: null,
        forecast: null
      });
    });

    hasil.periode_testing.forEach((p, i) => {
      data.push({
        periode: p,
        aktual: aktualTesting[i] ?? null,
        prediksi_testing: hasil.pred_testing?.[i] != null ? Math.round(hasil.pred_testing[i]) : null,
        forecast: null
      });
    });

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

  const namaKec =
    kecamatan.find(k => String(k.id) === String(selectedKec))?.nama_kecamatan || '';

  const buildRingkasan = () => {
    if (!hasil || !hasil.data_testing?.length || !hasil.hasil_prediksi?.length) return null;
    const awalVal = hasil.data_testing[hasil.data_testing.length - 1];
    const awalPeriode = formatPeriodePanjang(hasil.periode_testing[hasil.periode_testing.length - 1]);
    const akhirVal = Math.round(hasil.hasil_prediksi[hasil.hasil_prediksi.length - 1]);
    const akhirPeriode = formatPeriodePanjang(hasil.periode_forecast[hasil.periode_forecast.length - 1]);
    const selisih = akhirVal - awalVal;
    const persen = awalVal > 0 ? (selisih / awalVal) * 100 : 0;
    const arah = selisih > 0 ? 'naik' : selisih < 0 ? 'turun' : 'relatif stabil';
    const tanda = persen > 0 ? '+' : '';
    return {
      awalVal,
      awalPeriode,
      akhirVal,
      akhirPeriode,
      selisih,
      persenStr: `${tanda}${persen.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`,
      arah,
    };
  };

  const ringkasan = buildRingkasan();
  const akurasi = getAkurasiInfo(hasil?.evaluasi?.MAPE);
  const infoMetode = getNamaMetodeRamah(hasil?.metode);

  const outlierSet = new Set(hasil?.outlier_periodes || []);

  const renderAktualDot = (props) => {
    const { cx, cy, payload, value } = props;
    if (value == null || cx == null || cy == null) return null;
    if (outlierSet.has(payload?.periode)) {
      return (
        <circle
          key={`out-${payload.periode}`}
          cx={cx}
          cy={cy}
          r={5.5}
          fill="#f97316"
          stroke="#ffffff"
          strokeWidth={1.8}
        />
      );
    }
    return (
      <circle
        key={`akt-${payload?.periode}`}
        cx={cx}
        cy={cy}
        r={3}
        fill="#2b6cb0"
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 sm:pt-8 space-y-5 sm:space-y-6">
        <div className="bg-batik-teal rounded-2xl p-5 sm:p-8 text-white ring-1 ring-[#bfdbfe]/40">
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white">
            Prediksi Pertumbuhan Penduduk
          </h1>
          <p className="text-xs sm:text-sm text-white/95 mt-1.5 max-w-2xl">
            Pilih kecamatan untuk melihat perkiraan jumlah penduduk 6 semester ke depan. Sistem secara otomatis memakai metode yang paling akurat.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#2b6cb0]/25 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-center sm:justify-between">
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3 sm:items-center">
              <label htmlFor="select-kec-prediksi" className="text-xs font-bold text-slate-700">
                Kecamatan
              </label>
              <select
                id="select-kec-prediksi"
                value={selectedKec}
                onChange={e => setSelectedKec(e.target.value)}
                className="w-full sm:w-auto sm:min-w-[220px] min-h-[44px] sm:min-h-[40px] px-4 py-2.5 text-sm font-medium bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-900"
              >
                <option value="">-- Pilih Kecamatan --</option>
                {kecamatan.map(k => (
                  <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAdvanced(prev => !prev)}
                aria-expanded={showAdvanced}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
              >
                <span>Opsi lanjutan</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => jalankanPrediksi(selectedKec, metode)}
              disabled={loading || !selectedKec}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white text-sm font-bold transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {loading ? 'Menghitung...' : 'Hitung Ulang'}
            </button>
          </div>

          {showAdvanced && (
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
              <label htmlFor="select-metode-prediksi" className="text-xs font-bold text-slate-700">
                Metode perhitungan
              </label>
              <select
                id="select-metode-prediksi"
                value={metode}
                onChange={e => setMetode(e.target.value)}
                className="w-full sm:w-auto max-w-full min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-sm font-medium bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-900"
              >
                <option value="auto">Otomatis (Metode Paling Akurat)</option>
                <option value="arima">ARIMA (Pola Naik-Turun Historis)</option>
                <option value="des">DES / Double Exponential Smoothing (Tren Terbaru)</option>
              </select>
              <span className="text-xs text-slate-600">
                Bawaan sistem memilih metode dengan persentase kesalahan terkecil untuk kecamatan ini.
              </span>
            </div>
          )}
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-10 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#2b6cb0]">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Menghitung perkiraan jumlah penduduk...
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
            {ringkasan && (
              <section
                aria-label="Ringkasan hasil prediksi"
                className="bg-white rounded-2xl border border-[#2b6cb0]/30 border-l-4 border-l-[#2b6cb0] p-5 sm:p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Ringkasan Perkiraan {namaKec ? `Kecamatan ${namaKec}` : ''}
                  </h2>
                  <span className={`text-xs font-bold px-3 py-1 rounded-lg border ${akurasi.badgeClass}`}>
                    Akurasi: {akurasi.label}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-slate-800 leading-relaxed">
                  Penduduk {namaKec ? `Kecamatan ${namaKec}` : 'kecamatan ini'} diperkirakan{' '}
                  <strong>{ringkasan.arah}</strong> dari{' '}
                  <strong>{ringkasan.awalVal.toLocaleString('id-ID')} jiwa</strong> ({ringkasan.awalPeriode}) menjadi{' '}
                  <strong>{ringkasan.akhirVal.toLocaleString('id-ID')} jiwa</strong> ({ringkasan.akhirPeriode}),
                  atau sekitar <strong>{ringkasan.persenStr}</strong> dalam 6 semester ke depan.
                </p>

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 space-y-1">
                  <div>
                    <strong>Metode yang dipakai:</strong> {infoMetode.singkat}
                    {hasil.dipilihkanOtomatis ? ' (dipilih otomatis karena paling akurat untuk kecamatan ini)' : ' (pilihan manual)'}.{' '}
                    {infoMetode.penjelasan}
                  </div>
                  <div>
                    <strong>Penilaian akurasi:</strong> {akurasi.ringkas}
                  </div>
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 space-y-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Grafik Data Sebenarnya dan Perkiraan Penduduk
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Garis utuh: data sebenarnya · garis titik: prediksi pada data uji · garis putus-putus: prediksi ke depan
                    {outlierSet.size > 0 ? ' · lingkaran oranye: lonjakan tidak biasa (data tetap dipertahankan).' : '.'}
                  </p>
                </div>
                <div
                  role="img"
                  className="w-full h-[270px] sm:h-[350px]"
                  aria-label={
                    ringkasan
                      ? `Grafik perkembangan penduduk Kecamatan ${namaKec}: data sebenarnya terakhir ${ringkasan.awalVal.toLocaleString('id-ID')} jiwa pada ${ringkasan.awalPeriode}, diperkirakan menjadi ${ringkasan.akhirVal.toLocaleString('id-ID')} jiwa pada ${ringkasan.akhirPeriode} (${ringkasan.persenStr}).`
                      : 'Grafik data sebenarnya dan perkiraan penduduk.'
                  }
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={buildChartData()} margin={{ top: 8, right: 8, left: 0, bottom: 22 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="periode"
                        interval="preserveStartEnd"
                        minTickGap={24}
                        tick={{ fontSize: 10 }}
                        label={{ value: 'Periode (tahun-semester)', position: 'insideBottom', offset: -14, fontSize: 10, fill: '#475569' }}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tickFormatter={v => (v >= 1000 ? `${Math.round(v / 1000)}rb` : v)}
                        tick={{ fontSize: 10 }}
                        width={42}
                      />
                      <Tooltip
                        trigger={tooltipTrigger}
                        wrapperStyle={{ zIndex: 20 }}
                        labelFormatter={p => `${formatPeriodePanjang(p)}${outlierSet.has(p) ? ' (lonjakan tidak biasa)' : ''}`}
                        formatter={v => v ? `${v.toLocaleString('id-ID')} jiwa` : '-'}
                      />
                      <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                      <Line type="monotone" dataKey="aktual"           stroke="#2b6cb0" name="Data sebenarnya"       dot={renderAktualDot} strokeWidth={2.4} connectNulls={false} />
                      <Line type="monotone" dataKey="prediksi_testing" stroke="#4299e1" name="Prediksi pada data uji" dot={{ r: 3.5 }} strokeWidth={2.4} strokeDasharray="2 3" connectNulls={false} />
                      <Line type="monotone" dataKey="forecast"         stroke="#4299e1" name="Prediksi ke depan"     dot={{ r: 4 }} strokeWidth={2.4} strokeDasharray="6 4" connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-slate-600">
                  Sumbu X menunjukkan periode (tahun-semester); sumbu Y menunjukkan jumlah penduduk (jiwa).{' '}
                  {outlierSet.size > 0 && PENJELASAN_ISTILAH.outlierPublik}
                </p>
              </div>

              <div className="lg:col-span-4 bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  Prediksi 6 Semester ke Depan
                </h2>
                <div className="overflow-x-auto border border-[#2b6cb0]/20 rounded-xl">
                  <table className="w-full text-sm border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-[#2b6cb0] text-white">
                        <th className="px-4 py-2.5 text-left text-xs font-bold">Periode</th>
                        <th className="px-4 py-2.5 text-right text-xs font-bold">Perkiraan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {hasil.periode_forecast.map((p, i) => (
                        <tr key={p} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                          <td className="px-4 py-2.5 text-xs sm:text-sm text-slate-700">{formatPeriodePanjang(p)}</td>
                          <td className="px-4 py-2.5 text-right font-extrabold text-slate-900">
                            {Math.round(hasil.hasil_prediksi[i]).toLocaleString('id-ID')} jiwa
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <section className="bg-white rounded-2xl border border-[#2b6cb0]/20 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-[#F8FAFC]">
                <h2 className="text-base font-extrabold text-slate-900">
                  Ukuran Akurasi Prediksi{hasil.jumlah_fold ? ` (Rata-rata ${hasil.jumlah_fold} Tahap Uji Berurutan)` : ''}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {PENJELASAN_ISTILAH.tsCV} {PENJELASAN_ISTILAH.horizonBerbeda}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 tabular-nums">
                {[
                  {
                    label: 'MAE (Rata-rata Selisih)',
                    value: `${hasil.evaluasi?.MAE?.toLocaleString('id-ID', { maximumFractionDigits: 2 })} jiwa`,
                    desc: PENJELASAN_METRIK.MAE,
                  },
                  {
                    label: 'RMSE (Kesalahan Kuadrat)',
                    value: `${hasil.evaluasi?.RMSE?.toLocaleString('id-ID', { maximumFractionDigits: 2 })} jiwa`,
                    desc: PENJELASAN_METRIK.RMSE,
                  },
                  {
                    label: 'MAPE (Persentase Kesalahan)',
                    value: `${hasil.evaluasi?.MAPE}%`,
                    desc: PENJELASAN_METRIK.MAPE,
                  },
                ].map(e => (
                  <div key={e.label} className="p-5 space-y-1.5">
                    <div className="text-xs font-bold text-slate-600">{e.label}</div>
                    <div className="text-2xl font-extrabold text-slate-900">{e.value}</div>
                    <p className="text-xs text-slate-600 leading-relaxed pt-1">{e.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <DisclaimerNote />
          </div>
        )}
      </div>
    </div>
  );
}

export default Prediksi;
