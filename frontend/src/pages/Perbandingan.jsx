import { useState, useEffect, useRef } from 'react';
import { getKecamatan, getPrediksi } from '../api';
import useChartTooltipTrigger from '../utils/useChartTooltipTrigger';
import {
  BarChart, Bar, LineChart, Line, ReferenceLine, ReferenceArea, XAxis, YAxis, CartesianGrid,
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
  PENJELASAN_ISTILAH,
} from '../utils/plainLanguage';
import DisclaimerNote from '../components/DisclaimerNote';

function Perbandingan() {
  const tooltipTrigger = useChartTooltipTrigger();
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

  // Nomor permintaan terakhir: jawaban dari pilihan lama diabaikan
  const permintaanRef = useRef(0);

  const jalankanBandingkan = (kecId) => {
    const nomor = ++permintaanRef.current;
    setLoading(true);
    setError(null);
    setHasilArima(null);
    setHasilDes(null);

    Promise.all([
      getPrediksi(kecId, 'arima', 6),
      getPrediksi(kecId, 'des', 6)
    ]).then(([resArima, resDes]) => {
      if (nomor !== permintaanRef.current) return;
      setHasilArima(resArima.data);
      setHasilDes(resDes.data);
      setLoading(false);
    }).catch(err => {
      if (nomor !== permintaanRef.current) return;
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

  const chartGabungan = (() => {
    if (!hasilArima || !hasilDes) return [];
    const rows = [];
    const trainData = hasilArima.data_training || [];
    const testData = hasilArima.data_testing || [];

    (hasilArima.periode_training || []).forEach((p, i) => {
      rows.push({
        periode: p,
        isForecast: false,
        aktual: trainData[i] ?? null,
        arima: null,
        des: null,
      });
    });

    (hasilArima.periode_testing || []).forEach((p, i) => {
      rows.push({
        periode: p,
        isForecast: false,
        aktual: testData[i] ?? null,
        arima: hasilArima.pred_testing?.[i] != null ? Math.round(hasilArima.pred_testing[i]) : null,
        des: hasilDes.pred_testing?.[i] != null ? Math.round(hasilDes.pred_testing[i]) : null,
      });
    });

    (hasilArima.periode_forecast || []).forEach((p, i) => {
      rows.push({
        periode: p,
        isForecast: true,
        aktual: null,
        arima: hasilArima.hasil_prediksi?.[i] != null ? Math.round(hasilArima.hasil_prediksi[i]) : null,
        des: hasilDes.hasil_prediksi?.[i] != null ? Math.round(hasilDes.hasil_prediksi[i]) : null,
      });
    });

    return rows;
  })();

  const bestName = pemenang();
  const bestHasil = bestName === 'ARIMA' ? hasilArima : hasilDes;
  const bestAkurasi = getAkurasiInfo(bestHasil?.evaluasi?.MAPE);
  const bestInfo = getNamaMetodeRamah(bestName);

  const renderMethodDot = (methodName, color) => (props) => {
    const { cx, cy, payload, value } = props;
    if (value == null || cx == null || cy == null) return null;
    const isBest = bestName === methodName;
    if (isBest && payload?.isForecast) {
      // Tanda berlian (diamond) menonjol pada periode prediksi untuk metode terakurat
      return (
        <polygon
          key={`${methodName}-${payload.periode}`}
          points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
          fill={color}
          stroke="#ffffff"
          strokeWidth={1.8}
        />
      );
    }
    return (
      <circle
        key={`${methodName}-${payload.periode}`}
        cx={cx}
        cy={cy}
        r={isBest ? 3.5 : 2.5}
        fill={isBest ? '#ffffff' : color}
        stroke={color}
        strokeWidth={isBest ? 2 : 1}
        fillOpacity={isBest ? 1 : 0.7}
      />
    );
  };

  const MetodeCard = ({ hasil, accentBg }) => {
    if (!hasil) return null;
    const isBest = bestName === hasil.metode;
    const akurasi = getAkurasiInfo(hasil.evaluasi?.MAPE);
    const info = getNamaMetodeRamah(hasil.metode);

    return (
      <div
        className={`flex-1 rounded-2xl bg-white p-5 sm:p-6 space-y-4 border ${
          isBest ? 'border-2 border-[#2b6cb0]' : 'border-[#2b6cb0]/25'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-lg font-extrabold text-slate-900">{info.singkat}</h3>
            <div className="flex items-center gap-1.5">
              {isBest && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#2b6cb0] text-white">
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

        <div className="overflow-x-auto rounded-xl border border-[#2b6cb0]/20">
          <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
            <thead>
              <tr className={`${accentBg} text-white`}>
                <th className="px-4 py-2.5 text-left font-bold">Periode</th>
                <th className="px-4 py-2.5 text-right font-bold">Prediksi ke Depan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hasil.periode_forecast.map((p, i) => (
                <tr key={p} className={i % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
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
    <div className="min-h-screen bg-[#F8FAFC] pb-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 sm:pt-8 space-y-5 sm:space-y-6">
        <div className="bg-batik-teal rounded-2xl p-5 sm:p-8 text-white ring-1 ring-[#bfdbfe]/40">
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white">
            Perbandingan Metode Prediksi
          </h1>
          <p className="text-xs sm:text-sm text-white/95 mt-1.5 max-w-2xl">
            Bandingkan hasil metode ARIMA dan DES untuk melihat metode mana yang paling dekat dengan data sebenarnya di tiap kecamatan.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#2b6cb0]/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <label htmlFor="select-kec-banding" className="text-xs font-bold text-slate-700">
              Kecamatan
            </label>
            <select
              id="select-kec-banding"
              value={selectedKec}
              onChange={handleKecChange}
              className="w-full sm:w-auto sm:min-w-[220px] min-h-[44px] sm:min-h-[40px] px-4 py-2.5 text-sm font-medium bg-[#F8FAFC] border border-[#2b6cb0]/30 rounded-xl text-slate-900"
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
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white text-sm font-bold transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Menghitung...' : 'Bandingkan Ulang'}
          </button>
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-10 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#2b6cb0]">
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
              className="bg-white border border-[#2b6cb0]/30 border-l-4 border-l-[#2b6cb0] rounded-2xl px-5 py-4 space-y-1"
            >
              <div className="text-sm sm:text-base font-extrabold text-slate-900">
                Untuk Kecamatan {namaKec}, metode paling akurat adalah{' '}
                <span className="text-[#2b6cb0]">{bestInfo.singkat}</span>.
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {bestAkurasi.ringkas} Semakin kecil angka kesalahannya, semakin akurat hasil perkiraannya.
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <MetodeCard hasil={hasilArima} accentBg="bg-[#2b6cb0]" />
              <MetodeCard hasil={hasilDes}   accentBg="bg-slate-700" />
            </div>

            <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Grafik Data Sebenarnya vs Prediksi ARIMA &amp; DES
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Perbandingan garis data penduduk sebenarnya terhadap hasil prediksi ARIMA dan DES pada periode uji serta proyeksi 6 semester ke depan.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#2b6cb0]/10 text-[#2b6cb0] border border-[#2b6cb0]/25">
                  <span aria-hidden="true">◆</span>
                  Terakurat: {bestName}
                </span>
              </div>
              <div
                role="img"
                className="w-full h-[280px] sm:h-[360px]"
                aria-label={`Grafik garis perbandingan data sebenarnya, prediksi ARIMA, dan prediksi DES untuk Kecamatan ${namaKec}. Metode terakurat adalah ${bestName}.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartGabungan} margin={{ top: 8, right: 8, left: 0, bottom: 22 }}>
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
                      labelFormatter={label => formatPeriodePanjang(label)}
                      formatter={v => (v != null ? `${Number(v).toLocaleString('id-ID')} jiwa` : '-')}
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                    {hasilArima.periode_forecast?.[0] && (
                      <>
                        <ReferenceArea
                          x1={hasilArima.periode_forecast[0]}
                          x2={hasilArima.periode_forecast[hasilArima.periode_forecast.length - 1]}
                          fill="#2b6cb0"
                          fillOpacity={0.05}
                        />
                        <ReferenceLine
                          x={hasilArima.periode_forecast[0]}
                          stroke="#2b6cb0"
                          strokeDasharray="4 4"
                          label={{ value: 'Mulai Prediksi', position: 'insideTopRight', fill: '#2b6cb0', fontSize: 11, fontWeight: 700 }}
                        />
                      </>
                    )}
                    <Line
                      type="monotone"
                      dataKey="aktual"
                      name="Data Sebenarnya"
                      stroke="#0f172a"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="arima"
                      name={bestName === 'ARIMA' ? 'Prediksi ARIMA (Terakurat ◆)' : 'Prediksi ARIMA'}
                      stroke="#2b6cb0"
                      strokeWidth={bestName === 'ARIMA' ? 3.2 : 1.8}
                      strokeOpacity={bestName === 'ARIMA' ? 1 : 0.6}
                      strokeDasharray={bestName === 'ARIMA' ? '6 3' : '4 4'}
                      dot={renderMethodDot('ARIMA', '#2b6cb0')}
                      activeDot={{ r: bestName === 'ARIMA' ? 6 : 4 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="des"
                      name={bestName === 'DES' ? 'Prediksi DES (Terakurat ◆)' : 'Prediksi DES'}
                      stroke="#d97706"
                      strokeWidth={bestName === 'DES' ? 3.2 : 1.8}
                      strokeOpacity={bestName === 'DES' ? 1 : 0.6}
                      strokeDasharray={bestName === 'DES' ? '6 3' : '2 3'}
                      dot={renderMethodDot('DES', '#d97706')}
                      activeDot={{ r: bestName === 'DES' ? 6 : 4 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-600">
                Sumbu X menunjukkan periode (tahun-semester); sumbu Y menunjukkan jumlah penduduk (jiwa). Garis uji menampilkan tahap uji terakhir (4 semester terbaru), sedangkan metode terakurat ditentukan dari rata-rata seluruh {hasilArima.jumlah_fold || 5} tahap uji berurutan.
              </p>
            </div>

            {hasilArima.evaluasi_per_fold?.length > 0 && hasilDes.evaluasi_per_fold?.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 space-y-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Ringkasan Akurasi per Tahap Uji ({hasilArima.jumlah_fold} Tahap Berurutan)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {PENJELASAN_ISTILAH.tsCV} {PENJELASAN_ISTILAH.horizonBerbeda}
                  </p>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#2b6cb0]/20">
                  <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-[#2b6cb0] text-white">
                        <th className="px-3.5 py-2.5 text-left font-bold whitespace-nowrap">Tahap Uji</th>
                        <th className="px-3.5 py-2.5 text-center font-bold whitespace-nowrap">Data Latih</th>
                        <th className="px-3.5 py-2.5 text-right font-bold whitespace-nowrap">Kesalahan ARIMA (MAPE)</th>
                        <th className="px-3.5 py-2.5 text-right font-bold whitespace-nowrap">Kesalahan DES (MAPE)</th>
                        <th className="px-3.5 py-2.5 text-center font-bold whitespace-nowrap">Lebih Akurat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {hasilArima.evaluasi_per_fold.map((fa, idx) => {
                        const fd = hasilDes.evaluasi_per_fold[idx];
                        const win = fa.MAPE <= (fd?.MAPE ?? Infinity) ? 'ARIMA' : 'DES';
                        return (
                          <tr key={fa.fold} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                            <td className="px-3.5 py-2 font-semibold text-slate-800">Tahap {fa.fold}</td>
                            <td className="px-3.5 py-2 text-center text-slate-600">{fa.n_latih} semester (uji {fa.n_uji})</td>
                            <td className="px-3.5 py-2 text-right font-bold text-slate-900">{fa.MAPE}%</td>
                            <td className="px-3.5 py-2 text-right font-bold text-slate-900">{fd ? `${fd.MAPE}%` : '-'}</td>
                            <td className="px-3.5 py-2 text-center">
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${win === 'ARIMA' ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
                                {win}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#2b6cb0]/10 font-extrabold text-slate-900">
                        <td className="px-3.5 py-2.5" colSpan={2}>Rata-rata Seluruh Tahap Uji</td>
                        <td className="px-3.5 py-2.5 text-right text-[#2b6cb0]">{hasilArima.evaluasi.MAPE}%</td>
                        <td className="px-3.5 py-2.5 text-right text-amber-800">{hasilDes.evaluasi.MAPE}%</td>
                        <td className="px-3.5 py-2.5 text-center text-[#2b6cb0]">{bestName}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-5 sm:p-6 space-y-3">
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
                className="w-full h-[250px] sm:h-[290px]"
                aria-label={`Grafik batang perbandingan prediksi jumlah penduduk Kecamatan ${namaKec} 6 semester ke depan antara metode ARIMA dan DES.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartForecast} margin={{ top: 8, right: 8, left: 0, bottom: 22 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="periode"
                      interval="preserveStartEnd"
                      minTickGap={14}
                      tick={{ fontSize: 10 }}
                      label={{ value: 'Periode (tahun-semester)', position: 'insideBottom', offset: -14, fontSize: 10, fill: '#475569' }}
                    />
                    <YAxis
                      tickFormatter={v => (v >= 1000 ? `${Math.round(v / 1000)}rb` : v)}
                      tick={{ fontSize: 10 }}
                      width={42}
                    />
                    <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${v.toLocaleString('id-ID')} jiwa`} />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                    <Bar dataKey="ARIMA" fill="#2b6cb0" name="Prediksi ARIMA" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="DES"   fill="#475569" name="Prediksi DES"   radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-600">
                Sumbu X menunjukkan periode proyeksi (tahun-semester); sumbu Y menunjukkan perkiraan jumlah penduduk (jiwa).
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDetailTeknis(prev => !prev)}
                aria-expanded={showDetailTeknis}
                className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] transition-colors"
              >
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900">
                    Detail Teknis: Perbandingan Metrik Evaluasi (MAE, RMSE, MAPE){hasilArima.jumlah_fold ? ` — Time Series Cross-Validation (${hasilArima.jumlah_fold} fold)` : ''}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Buka bagian ini untuk melihat rincian rata-rata kesalahan pada {hasilArima.jumlah_fold ? `${hasilArima.jumlah_fold} fold uji kronologis` : 'data uji'} (semakin kecil angkanya, semakin akurat).
                  </div>
                </div>
                {showDetailTeknis ? (
                  <ChevronUp className="w-5 h-5 text-[#2b6cb0] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#2b6cb0] shrink-0" aria-hidden="true" />
                )}
              </button>

              {showDetailTeknis && (
                <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-700">
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                      <strong className="text-slate-900">MAE:</strong> {PENJELASAN_METRIK.MAE}
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                      <strong className="text-slate-900">RMSE:</strong> {PENJELASAN_METRIK.RMSE}
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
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
                      <ResponsiveContainer width="100%" height={240}>
                        <BarChart data={chartMaeRmse} margin={{ top: 8, right: 20, left: 14, bottom: 22 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="metrik"
                            tick={{ fontSize: 12 }}
                            label={{ value: 'Metrik evaluasi', position: 'insideBottom', offset: -12, fontSize: 11, fill: '#475569' }}
                          />
                          <YAxis
                            tick={{ fontSize: 12 }}
                            label={{ value: 'Kesalahan (jiwa)', angle: -90, position: 'insideLeft', offset: -2, style: { textAnchor: 'middle', fontSize: 11, fill: '#475569' } }}
                          />
                          <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${Number(v).toLocaleString('id-ID')} jiwa`} />
                          <Legend verticalAlign="top" height={28} />
                          <Bar dataKey="ARIMA" fill="#2b6cb0" name="ARIMA" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="DES"   fill="#475569" name="DES"   radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                      <p className="text-[11px] text-slate-600 mt-1">
                        Sumbu X menunjukkan jenis metrik (MAE &amp; RMSE); sumbu Y menunjukkan besar kesalahan prediksi (jiwa).
                      </p>
                    </div>

                    <div
                      role="img"
                      aria-label={`Grafik perbandingan MAPE antara ARIMA (${hasilArima.evaluasi.MAPE}%) dan DES (${hasilDes.evaluasi.MAPE}%) untuk Kecamatan ${namaKec}.`}
                    >
                      <p className="text-xs font-bold text-slate-700 mb-3">
                        MAPE (%, semakin kecil semakin akurat)
                      </p>
                      <ResponsiveContainer width="100%" height={240}>
                        <BarChart data={chartMape} margin={{ top: 8, right: 20, left: 14, bottom: 22 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="metrik"
                            tick={{ fontSize: 12 }}
                            label={{ value: 'Metrik', position: 'insideBottom', offset: -12, fontSize: 11, fill: '#475569' }}
                          />
                          <YAxis
                            tickFormatter={v => `${v}%`}
                            tick={{ fontSize: 12 }}
                            label={{ value: 'MAPE (%)', angle: -90, position: 'insideLeft', offset: -2, style: { textAnchor: 'middle', fontSize: 11, fill: '#475569' } }}
                          />
                          <Tooltip trigger={tooltipTrigger} wrapperStyle={{ zIndex: 20 }} formatter={v => `${v}%`} />
                          <Legend verticalAlign="top" height={28} />
                          <Bar dataKey="ARIMA" fill="#2b6cb0" name="ARIMA" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="DES"   fill="#475569" name="DES"   radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                      <p className="text-[11px] text-slate-600 mt-1">
                        Sumbu X menunjukkan metrik MAPE; sumbu Y menunjukkan rata-rata persentase kesalahan (%).
                      </p>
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
