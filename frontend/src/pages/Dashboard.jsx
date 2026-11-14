import { useState, useEffect } from 'react';
import { getKecamatan } from '../api';
import axios from 'axios';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, BarChart, Bar,
  PieChart, Pie, Cell
} from 'recharts';

const API = 'http://localhost:5000';
const TAHUN_LIST = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const PIE_COLORS = ['#2563eb', '#16a34a', '#dc2626', '#d97706', '#7c3aed', '#0891b2', '#64748b'];

function StatCard({ label, value, color }) {
  return (
    <div style={{ padding: '18px 20px', borderRadius: '10px', background: color, flex: 1, minWidth: '160px' }}>
      <div style={{ fontSize: '12px', color: '#555', marginBottom: '4px' }}>{label}</div>
      <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const [kecamatan, setKecamatan]         = useState([]);
  const [selectedKec, setSelectedKec]     = useState('1');
  const [selectedTahun, setSelectedTahun] = useState('');
  const [dinamika, setDinamika]           = useState([]);
  const [namaKec, setNamaKec]             = useState('');
  const [loading, setLoading]             = useState(false);
  const [demografis, setDemografis]       = useState(null);
  const [agama, setAgama]                 = useState(null);
  const [pekerjaan, setPekerjaan]         = useState([]);

  useEffect(() => {
    getKecamatan().then(res => setKecamatan(res.data));
    axios.get(`${API}/api/pekerjaan`).then(res => setPekerjaan(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedKec) { setDinamika([]); setDemografis(null); setAgama(null); return; }
    setLoading(true);

    Promise.all([
      axios.get(`${API}/api/dinamika/${selectedKec}`),
      axios.get(`${API}/api/demografis/${selectedKec}`),
      axios.get(`${API}/api/agama/${selectedKec}`),
    ]).then(([resDin, resDem, resAga]) => {
      setNamaKec(resDin.data.nama_kecamatan);
      let data = resDin.data.data;
      if (selectedTahun) data = data.filter(d => d.tahun === parseInt(selectedTahun));
      setDinamika(data);
      setDemografis(resDem.data);
      setAgama(resAga.data);
      setLoading(false);
    }).catch(() => setLoading(false));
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

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '26px', marginBottom: '6px' }}>Kabupaten Cilacap</h1>
        <p style={{ color: '#555', lineHeight: '1.7', maxWidth: '800px' }}>
          Kabupaten Cilacap merupakan kabupaten terluas di Provinsi Jawa Tengah dengan luas wilayah
          sekitar <strong>6.860,56 km²</strong>. Terletak di bagian selatan Jawa Tengah, berbatasan
          dengan Kabupaten Banyumas dan Brebes di utara, Kabupaten Ciamis (Jawa Barat) di barat,
          Samudra Hindia di selatan, serta Kabupaten Kebumen di timur. Ibu kota kabupaten berada di
          Kota Cilacap. Kabupaten ini terdiri dari <strong>24 kecamatan</strong> dan menjadi salah
          satu pusat industri penting di Jawa Tengah.
        </p>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '32px' }}>
        <StatCard label="Jumlah Kecamatan" value="24"            color="#dbeafe" />
        <StatCard label="Luas Wilayah"     value="6.860,56 km²" color="#dcfce7" />
        <StatCard label="Ibu Kota"         value="Kota Cilacap" color="#fef9c3" />
        <StatCard label="Provinsi"         value="Jawa Tengah"  color="#f3e8ff" />
      </div>

      {/* Grid 24 Kecamatan */}
      <h2 style={{ marginBottom: '12px' }}>Daftar Kecamatan</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '10px', marginBottom: '36px' }}>
        {kecamatan.map((k, i) => (
          <div key={k.id} style={{
            padding: '10px 14px', borderRadius: '8px', background: '#f1f5f9',
            border: '1px solid #e2e8f0', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px'
          }}>
            <span style={{
              width: '24px', height: '24px', borderRadius: '50%', background: '#1e40af',
              color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '11px', fontWeight: 'bold', flexShrink: 0
            }}>{i + 1}</span>
            {k.nama_kecamatan}
          </div>
        ))}
      </div>

      {/* Filter */}
      <h2 style={{ marginBottom: '12px' }}>Data Per Kecamatan</h2>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <select value={selectedKec} onChange={e => setSelectedKec(e.target.value)}
          style={{ padding: '8px 14px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc', minWidth: '200px' }}>
          <option value="">-- Pilih Kecamatan --</option>
          {kecamatan.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
        </select>
        <select value={selectedTahun} onChange={e => setSelectedTahun(e.target.value)}
          style={{ padding: '8px 14px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }}>
          <option value="">Semua Tahun</option>
          {TAHUN_LIST.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading && <p>Memuat data...</p>}

      {!loading && (
        <>
          <h3 style={{ marginBottom: '16px', borderBottom: '2px solid #1e40af', paddingBottom: '8px' }}>
            Kecamatan {namaKec} {selectedTahun ? `— Tahun ${selectedTahun}` : '— 2017 s/d 2025'}
          </h3>

          {/* ── SECTION 1: History Dinamika ── */}
          <h4 style={{ marginBottom: '12px', color: '#1e40af' }}>① History Dinamika Kependudukan</h4>

          {!selectedTahun && dinamika.length > 0 && (
            <>
              <p style={{ marginBottom: '8px', fontWeight: 600 }}>Tren Kelahiran & Kematian</p>
              <ResponsiveContainer width="100%" height={240} style={{ marginBottom: '24px' }}>
                <LineChart data={dinamika} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="tahun" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="kelahiran" stroke="#2563eb" name="Kelahiran" dot />
                  <Line type="monotone" dataKey="kematian"  stroke="#dc2626" name="Kematian"  dot />
                </LineChart>
              </ResponsiveContainer>

              <p style={{ marginBottom: '8px', fontWeight: 600 }}>Migrasi Masuk vs Keluar</p>
              <ResponsiveContainer width="100%" height={240} style={{ marginBottom: '24px' }}>
                <BarChart data={dinamika} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="tahun" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="migrasi_masuk"  fill="#16a34a" name="Migrasi Masuk" />
                  <Bar dataKey="migrasi_keluar" fill="#ea580c" name="Migrasi Keluar" />
                </BarChart>
              </ResponsiveContainer>
            </>
          )}

          {dinamika.length > 0 && (
            <div style={{ overflowX: 'auto', marginBottom: '36px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ background: '#1e40af', color: 'white' }}>
                    {['Tahun','Kelahiran','Kematian','Pertumbuhan Alami','Migrasi Masuk','Migrasi Keluar','Migrasi Neto','Pertambahan Total','Laju Pertumbuhan'].map(h => (
                      <th key={h} style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dinamika.map((d, i) => (
                    <tr key={d.tahun} style={{ background: i % 2 === 0 ? '#f8fafc' : 'white', textAlign: 'center' }}>
                      <td style={td}><strong>{d.tahun}</strong></td>
                      <td style={td}>{d.kelahiran.toLocaleString('id-ID')}</td>
                      <td style={td}>{d.kematian.toLocaleString('id-ID')}</td>
                      <td style={{ ...td, color: d.pertumbuhan_alami >= 0 ? '#16a34a' : '#dc2626' }}>
                        {d.pertumbuhan_alami >= 0 ? '+' : ''}{d.pertumbuhan_alami.toLocaleString('id-ID')}
                      </td>
                      <td style={td}>{d.migrasi_masuk.toLocaleString('id-ID')}</td>
                      <td style={td}>{d.migrasi_keluar.toLocaleString('id-ID')}</td>
                      <td style={{ ...td, color: d.migrasi_neto >= 0 ? '#16a34a' : '#dc2626' }}>
                        {d.migrasi_neto >= 0 ? '+' : ''}{d.migrasi_neto.toLocaleString('id-ID')}
                      </td>
                      <td style={{ ...td, fontWeight: 600, color: d.pertambahan_total >= 0 ? '#16a34a' : '#dc2626' }}>
                        {d.pertambahan_total >= 0 ? '+' : ''}{d.pertambahan_total.toLocaleString('id-ID')}
                      </td>
                      <td style={{ ...td, color: d.laju_pertumbuhan === null ? '#888' : d.laju_pertumbuhan >= 0 ? '#16a34a' : '#dc2626' }}>
                        {d.laju_pertumbuhan !== null ? `${d.laju_pertumbuhan}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ── SECTION 2: Demografis Usia ── */}
          {demografis && (
            <>
              <h4 style={{ marginBottom: '12px', color: '#1e40af' }}>② Komposisi Usia Penduduk</h4>
              <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '36px' }}>
                <ResponsiveContainer width={400} height={220}>
                  <BarChart data={usiaData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="kategori" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip formatter={v => v.toLocaleString('id-ID')} />
                    <Bar dataKey="jumlah" name="Jumlah" fill="#2563eb" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    { label: 'Usia Muda (0-14)',       value: demografis.usia_muda,       color: '#dbeafe' },
                    { label: 'Usia Produktif (15-64)', value: demografis.usia_produktif,  color: '#dcfce7' },
                    { label: 'Usia Lansia (65+)',       value: demografis.usia_lansia,     color: '#fef9c3' },
                    { label: 'Laki-laki',              value: demografis.laki_laki,       color: '#ede9fe' },
                    { label: 'Perempuan',              value: demografis.perempuan,       color: '#fce7f3' },
                    { label: 'Total',                  value: demografis.total,           color: '#f1f5f9' },
                  ].map(item => (
                    <div key={item.label} style={{
                      display: 'flex', justifyContent: 'space-between', gap: '40px',
                      padding: '8px 14px', borderRadius: '6px', background: item.color, fontSize: '14px'
                    }}>
                      <span>{item.label}</span>
                      <strong>{item.value.toLocaleString('id-ID')}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── SECTION 3: Komposisi Agama ── */}
          {agama && (
            <>
              <h4 style={{ marginBottom: '12px', color: '#1e40af' }}>③ Komposisi Agama</h4>
              <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '36px' }}>
                <PieChart width={280} height={220}>
                  <Pie data={agamaData} cx={130} cy={100} outerRadius={90}
                    dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                    labelLine={false} fontSize={11}>
                    {agamaData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={v => v.toLocaleString('id-ID')} />
                </PieChart>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {agamaData.map((item, i) => (
                    <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px' }}>
                      <div style={{ width: '14px', height: '14px', borderRadius: '3px', background: PIE_COLORS[i % PIE_COLORS.length], flexShrink: 0 }} />
                      <span style={{ minWidth: '100px' }}>{item.name}</span>
                      <strong>{item.value.toLocaleString('id-ID')}</strong>
                      <span style={{ color: '#888' }}>({((item.value / agama.total) * 100).toFixed(2)}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ── SECTION 4: Komposisi Pekerjaan (Kabupaten) ── */}
      {pekerjaan.length > 0 && (
        <>
          <h2 style={{ marginBottom: '12px', borderTop: '2px solid #e2e8f0', paddingTop: '28px' }}>
            Komposisi Pekerjaan — Kabupaten Cilacap
          </h2>
          <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: '36px' }}>
            <ResponsiveContainer width={500} height={320}>
              <BarChart
                data={pekerjaan.filter(p => p.total > 10000)}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 120, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={v => (v / 1000).toFixed(0) + 'rb'} />
                <YAxis type="category" dataKey="kategori" tick={{ fontSize: 12 }} width={120} />
                <Tooltip formatter={v => v.toLocaleString('id-ID')} />
                <Legend />
                <Bar dataKey="laki_laki" fill="#2563eb" name="Laki-laki" stackId="a" />
                <Bar dataKey="perempuan" fill="#db2777" name="Perempuan" stackId="a" radius={[0,4,4,0]} />
              </BarChart>
            </ResponsiveContainer>

            <div style={{ overflowX: 'auto', flex: 1 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#1e40af', color: 'white' }}>
                    <th style={th}>Kategori Pekerjaan</th>
                    <th style={th}>Laki-laki</th>
                    <th style={th}>Perempuan</th>
                    <th style={th}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {pekerjaan.map((p, i) => (
                    <tr key={p.id} style={{ background: i % 2 === 0 ? '#f8fafc' : 'white', textAlign: 'center' }}>
                      <td style={{ ...td, textAlign: 'left' }}>{p.kategori}</td>
                      <td style={td}>{p.laki_laki.toLocaleString('id-ID')}</td>
                      <td style={td}>{p.perempuan.toLocaleString('id-ID')}</td>
                      <td style={{ ...td, fontWeight: 600 }}>{p.total.toLocaleString('id-ID')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const th = { padding: '10px 12px', whiteSpace: 'nowrap' };
const td = { padding: '8px 12px', borderBottom: '1px solid #e2e8f0' };
