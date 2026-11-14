import { useEffect, useState, useCallback } from 'react';
import {
  login, logout, checkAuth,
  getAdminDataPenduduk, tambahDataPenduduk, updateDataPenduduk, hapusDataPenduduk,
  evaluasiSemuaModel,
  urlUnduhPrediksiCSV, urlUnduhDataCSV,
} from '../api/adminApi';
import { getKecamatan } from '../api';

// ─── Komponen Login ───────────────────────────────────────────────────────────
function LoginForm({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.username, form.password);
      onLogin();
    } catch (err) {
      setError(err.message || 'Login gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9' }}>
      <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 4px 24px rgba(0,0,0,0.10)', padding: '40px 36px', width: 360 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🔐</div>
          <h2 style={{ margin: 0, color: '#1e293b', fontSize: 20 }}>Login Admin</h2>
          <p style={{ color: '#64748b', fontSize: 13, margin: '6px 0 0' }}>
            Sistem Prediksi Penduduk Cilacap
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Username</label>
            <input
              style={inputStyle}
              type="text"
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              placeholder="admin"
              required
            />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Password</label>
            <input
              style={inputStyle}
              type="password"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder="••••••••"
              required
            />
          </div>

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', color: '#dc2626', fontSize: 13, marginBottom: 16 }}>
              {error}
            </div>
          )}

          <button style={{ ...btnStyle, background: '#1d4ed8', color: '#fff', width: '100%' }} type="submit" disabled={loading}>
            {loading ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Komponen utama Admin ─────────────────────────────────────────────────────
function Admin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('data'); // 'data' | 'evaluasi' | 'unduh'

  // Data state
  const [kecamatanList, setKecamatanList] = useState([]);
  const [filterKec, setFilterKec] = useState('');
  const [dataPenduduk, setDataPenduduk] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Form tambah/edit
  const [modalMode, setModalMode] = useState(null); // null | 'tambah' | 'edit'
  const [editRecord, setEditRecord] = useState(null);
  const [form, setForm] = useState({ kecamatan_id: '', semester: 1, tahun: new Date().getFullYear(), jumlah_penduduk: '' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Evaluasi
  const [evaluasiData, setEvaluasiData] = useState([]);
  const [evaluasiLoading, setEvaluasiLoading] = useState(false);
  const [nForecast, setNForecast] = useState(6);

  // Toast notifikasi
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ─── Auth check ───────────────────────────────────────────────────────────
  useEffect(() => {
    checkAuth()
      .then(res => setIsAdmin(res.is_admin))
      .catch(() => setIsAdmin(false))
      .finally(() => setAuthLoading(false));
  }, []);

  const handleLogin = () => {
    setIsAdmin(true);
    loadKecamatan();
  };

  const handleLogout = async () => {
    await logout().catch(() => {});
    setIsAdmin(false);
  };

  // ─── Load kecamatan ───────────────────────────────────────────────────────
  const loadKecamatan = useCallback(async () => {
    try {
      const res = await getKecamatan();
      setKecamatanList(res.data || []);
    } catch {}
  }, []);

  useEffect(() => {
    if (isAdmin) loadKecamatan();
  }, [isAdmin, loadKecamatan]);

  // ─── Load data penduduk ───────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setDataLoading(true);
    try {
      const res = await getAdminDataPenduduk(filterKec || null);
      setDataPenduduk(res.data || []);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [filterKec]);

  useEffect(() => {
    if (isAdmin && activeTab === 'data') loadData();
  }, [isAdmin, activeTab, loadData]);

  // ─── CRUD handlers ────────────────────────────────────────────────────────
  const openTambah = () => {
    setForm({ kecamatan_id: kecamatanList[0]?.id || '', semester: 1, tahun: new Date().getFullYear(), jumlah_penduduk: '' });
    setFormError('');
    setModalMode('tambah');
  };

  const openEdit = (record) => {
    setEditRecord(record);
    setForm({ kecamatan_id: record.kecamatan_id, semester: record.semester, tahun: record.tahun, jumlah_penduduk: record.jumlah_penduduk });
    setFormError('');
    setModalMode('edit');
  };

  const handleSimpan = async () => {
    setFormError('');
    setFormLoading(true);
    try {
      if (modalMode === 'tambah') {
        await tambahDataPenduduk({
          kecamatan_id: Number(form.kecamatan_id),
          semester: Number(form.semester),
          tahun: Number(form.tahun),
          jumlah_penduduk: Number(form.jumlah_penduduk),
        });
        showToast('Data berhasil ditambahkan');
      } else {
        await updateDataPenduduk(editRecord.id, {
          semester: Number(form.semester),
          tahun: Number(form.tahun),
          jumlah_penduduk: Number(form.jumlah_penduduk),
        });
        showToast('Data berhasil diperbarui');
      }
      setModalMode(null);
      loadData();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleHapus = async (id) => {
    if (!window.confirm('Yakin ingin menghapus data ini?')) return;
    try {
      await hapusDataPenduduk(id);
      showToast('Data berhasil dihapus');
      loadData();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  // ─── Evaluasi ─────────────────────────────────────────────────────────────
  const handleEvaluasi = async () => {
    setEvaluasiLoading(true);
    try {
      const res = await evaluasiSemuaModel();
      setEvaluasiData(res.data || []);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setEvaluasiLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  if (authLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh', color: '#64748b' }}>
      Memuat...
    </div>
  );

  if (!isAdmin) return <LoginForm onLogin={handleLogin} />;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, color: '#1e293b' }}>⚙️ Dashboard Admin</h1>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
            Sistem Prediksi Penduduk Kabupaten Cilacap
          </p>
        </div>
        <button onClick={handleLogout} style={{ ...btnStyle, background: '#fee2e2', color: '#dc2626' }}>
          Keluar
        </button>
      </div>

      {/* Tab navigasi */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[
          { key: 'data', label: '📋 Kelola Data Penduduk' },
          { key: 'evaluasi', label: '📊 Evaluasi Model' },
          { key: 'unduh', label: '⬇️ Unduh Hasil' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              ...btnStyle,
              background: activeTab === tab.key ? '#1d4ed8' : '#f1f5f9',
              color: activeTab === tab.key ? '#fff' : '#475569',
              fontWeight: activeTab === tab.key ? 700 : 400,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ═══ TAB: KELOLA DATA PENDUDUK ════════════════════════════════════ */}
      {activeTab === 'data' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <select
              value={filterKec}
              onChange={e => setFilterKec(e.target.value)}
              style={inputStyle}
            >
              <option value="">Semua Kecamatan</option>
              {kecamatanList.map(k => (
                <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
              ))}
            </select>
            <button onClick={loadData} style={{ ...btnStyle, background: '#f1f5f9', color: '#475569' }}>
              🔄 Refresh
            </button>
            <button onClick={openTambah} style={{ ...btnStyle, background: '#16a34a', color: '#fff' }}>
              + Tambah Data
            </button>
          </div>

          {dataLoading ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: 32 }}>Memuat data...</div>
          ) : (
            <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    {['ID', 'Kecamatan', 'Semester', 'Tahun', 'Jumlah Penduduk', 'Aksi'].map(h => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dataPenduduk.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                        Tidak ada data
                      </td>
                    </tr>
                  ) : dataPenduduk.map((row, i) => (
                    <tr key={row.id} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                      <td style={tdStyle}>{row.id}</td>
                      <td style={tdStyle}>
                        {kecamatanList.find(k => k.id === row.kecamatan_id)?.nama_kecamatan || row.kecamatan_id}
                      </td>
                      <td style={tdStyle}>Sem {row.semester}</td>
                      <td style={tdStyle}>{row.tahun}</td>
                      <td style={{ ...tdStyle, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>
                        {row.jumlah_penduduk?.toLocaleString('id-ID')}
                      </td>
                      <td style={{ ...tdStyle, display: 'flex', gap: 6 }}>
                        <button onClick={() => openEdit(row)} style={{ ...btnSmall, background: '#dbeafe', color: '#1d4ed8' }}>Edit</button>
                        <button onClick={() => handleHapus(row.id)} style={{ ...btnSmall, background: '#fee2e2', color: '#dc2626' }}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p style={{ color: '#94a3b8', fontSize: 12, marginTop: 8 }}>
            Total {dataPenduduk.length} baris data
          </p>
        </div>
      )}

      {/* ═══ TAB: EVALUASI MODEL ══════════════════════════════════════════ */}
      {activeTab === 'evaluasi' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <button
              onClick={handleEvaluasi}
              disabled={evaluasiLoading}
              style={{ ...btnStyle, background: '#7c3aed', color: '#fff' }}
            >
              {evaluasiLoading ? '⏳ Menghitung...' : '▶ Jalankan Evaluasi Semua Kecamatan'}
            </button>
          </div>

          {evaluasiLoading && (
            <div style={{ background: '#f5f3ff', border: '1px solid #c4b5fd', borderRadius: 10, padding: 20, color: '#7c3aed', fontSize: 13 }}>
              ⏳ Menghitung evaluasi ARIMA dan DES untuk 24 kecamatan... Proses ini mungkin memakan 1–2 menit.
            </div>
          )}

          {evaluasiData.length > 0 && (
            <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    {['Kecamatan', 'Model Terbaik', 'MAPE ARIMA', 'MAE ARIMA', 'MAPE DES', 'MAE DES', 'Status'].map(h => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {evaluasiData.map((row, i) => (
                    <tr key={row.kecamatan_id} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                      <td style={tdStyle}>{row.nama}</td>
                      <td style={tdStyle}>
                        {row.model_terbaik ? (
                          <span style={{
                            padding: '2px 10px', borderRadius: 20,
                            background: row.model_terbaik === 'ARIMA' ? '#dbeafe' : '#dcfce7',
                            color: row.model_terbaik === 'ARIMA' ? '#1d4ed8' : '#16a34a',
                            fontWeight: 700, fontSize: 12
                          }}>
                            {row.model_terbaik}
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ ...tdStyle, color: row.ARIMA?.MAPE < 10 ? '#16a34a' : row.ARIMA?.MAPE < 20 ? '#d97706' : '#dc2626' }}>
                        {row.ARIMA?.MAPE != null ? `${row.ARIMA.MAPE}%` : '—'}
                      </td>
                      <td style={tdStyle}>{row.ARIMA?.MAE?.toLocaleString('id-ID') ?? '—'}</td>
                      <td style={{ ...tdStyle, color: row.DES?.MAPE < 10 ? '#16a34a' : row.DES?.MAPE < 20 ? '#d97706' : '#dc2626' }}>
                        {row.DES?.MAPE != null ? `${row.DES.MAPE}%` : '—'}
                      </td>
                      <td style={tdStyle}>{row.DES?.MAE?.toLocaleString('id-ID') ?? '—'}</td>
                      <td style={tdStyle}>
                        {row.status === 'ok' ? '✅' : row.status === 'data_kurang' ? '⚠️ Data kurang' : '❌ Error'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {evaluasiData.length > 0 && (
            <div style={{ marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <StatCard label="ARIMA Terbaik" value={evaluasiData.filter(r => r.model_terbaik === 'ARIMA').length} color="#1d4ed8" />
              <StatCard label="DES Terbaik" value={evaluasiData.filter(r => r.model_terbaik === 'DES').length} color="#16a34a" />
              <StatCard label="Data Kurang" value={evaluasiData.filter(r => r.status === 'data_kurang').length} color="#d97706" />
            </div>
          )}

          <div style={{ marginTop: 20, background: '#f8fafc', borderRadius: 10, padding: 16, fontSize: 13, color: '#475569' }}>
            <strong>Interpretasi MAPE:</strong>&nbsp;
            <span style={{ color: '#16a34a' }}>{'< 10% = Sangat Akurat'}</span> &nbsp;|&nbsp;
            <span style={{ color: '#d97706' }}>10–20% = Baik</span> &nbsp;|&nbsp;
            <span style={{ color: '#ea580c' }}>20–50% = Cukup</span> &nbsp;|&nbsp;
            <span style={{ color: '#dc2626' }}>{'≥ 50% = Tidak Akurat'}</span>
          </div>
        </div>
      )}

      {/* ═══ TAB: UNDUH HASIL ════════════════════════════════════════════ */}
      {activeTab === 'unduh' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Unduh data historis */}
          <UnduhCard
            icon="📂"
            title="Data Historis Penduduk"
            desc="Unduh seluruh data penduduk per kecamatan per semester dalam format CSV."
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={filterKec}
                onChange={e => setFilterKec(e.target.value)}
                style={{ ...inputStyle, width: 220 }}
              >
                <option value="">Semua Kecamatan</option>
                {kecamatanList.map(k => (
                  <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                ))}
              </select>
              <a
                href={urlUnduhDataCSV(filterKec || null)}
                download
                style={{ ...btnStyle, background: '#0f766e', color: '#fff', textDecoration: 'none' }}
              >
                ⬇️ Unduh CSV
              </a>
            </div>
          </UnduhCard>

          {/* Unduh hasil prediksi */}
          <UnduhCard
            icon="🔮"
            title="Hasil Prediksi (Model Terbaik)"
            desc="Unduh hasil prediksi dari model terbaik (ARIMA atau DES) untuk setiap kecamatan, berisi nilai prediksi n semester ke depan beserta evaluasi akurasi."
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={labelStyle}>Horizon prediksi:</label>
              <select
                value={nForecast}
                onChange={e => setNForecast(Number(e.target.value))}
                style={{ ...inputStyle, width: 140 }}
              >
                {[2, 4, 6].map(n => (
                  <option key={n} value={n}>{n} semester ({n / 2} tahun)</option>
                ))}
              </select>
              <a
                href={urlUnduhPrediksiCSV(nForecast)}
                download
                style={{ ...btnStyle, background: '#7c3aed', color: '#fff', textDecoration: 'none' }}
              >
                ⬇️ Unduh CSV Prediksi
              </a>
            </div>
            <p style={{ color: '#94a3b8', fontSize: 12, marginTop: 8, marginBottom: 0 }}>
              ⚠️ Proses ini menjalankan model untuk semua kecamatan — mungkin memakan beberapa detik.
            </p>
          </UnduhCard>

        </div>
      )}

      {/* ═══ MODAL TAMBAH/EDIT ════════════════════════════════════════════ */}
      {modalMode && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 28, width: 380, boxShadow: '0 8px 40px rgba(0,0,0,0.18)' }}>
            <h3 style={{ margin: '0 0 20px', color: '#1e293b' }}>
              {modalMode === 'tambah' ? '➕ Tambah Data Penduduk' : '✏️ Edit Data Penduduk'}
            </h3>

            {modalMode === 'tambah' && (
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Kecamatan</label>
                <select
                  style={inputStyle}
                  value={form.kecamatan_id}
                  onChange={e => setForm(f => ({ ...f, kecamatan_id: e.target.value }))}
                  required
                >
                  {kecamatanList.map(k => (
                    <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Semester</label>
                <select
                  style={inputStyle}
                  value={form.semester}
                  onChange={e => setForm(f => ({ ...f, semester: e.target.value }))}
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Tahun</label>
                <input
                  style={inputStyle}
                  type="number"
                  min={2000}
                  max={2050}
                  value={form.tahun}
                  onChange={e => setForm(f => ({ ...f, tahun: e.target.value }))}
                />
              </div>
            </div>

            <div style={{ marginBottom: 18 }}>
              <label style={labelStyle}>Jumlah Penduduk</label>
              <input
                style={inputStyle}
                type="number"
                min={0}
                value={form.jumlah_penduduk}
                onChange={e => setForm(f => ({ ...f, jumlah_penduduk: e.target.value }))}
                placeholder="contoh: 85432"
                required
              />
            </div>

            {formError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', color: '#dc2626', fontSize: 13, marginBottom: 16 }}>
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setModalMode(null)} style={{ ...btnStyle, background: '#f1f5f9', color: '#475569' }}>
                Batal
              </button>
              <button onClick={handleSimpan} disabled={formLoading} style={{ ...btnStyle, background: '#1d4ed8', color: '#fff' }}>
                {formLoading ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ TOAST ═══════════════════════════════════════════════════════ */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24,
          background: toast.type === 'error' ? '#dc2626' : '#16a34a',
          color: '#fff', borderRadius: 10, padding: '12px 20px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.2)', fontSize: 14, zIndex: 9999,
          animation: 'fadeIn 0.2s ease'
        }}>
          {toast.type === 'error' ? '❌ ' : '✅ '}{toast.msg}
        </div>
      )}
    </div>
  );
}

// ─── Sub-komponen ─────────────────────────────────────────────────────────────
function StatCard({ label, value, color }) {
  return (
    <div style={{ background: '#fff', border: `1px solid ${color}30`, borderRadius: 10, padding: '12px 20px', textAlign: 'center', minWidth: 120 }}>
      <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{label}</div>
    </div>
  );
}

function UnduhCard({ icon, title, desc, children }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 24px' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
        <span style={{ fontSize: 28 }}>{icon}</span>
        <div>
          <h3 style={{ margin: 0, fontSize: 15, color: '#1e293b' }}>{title}</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>{desc}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const labelStyle = {
  display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4
};

const inputStyle = {
  width: '100%', boxSizing: 'border-box', padding: '8px 12px',
  border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13,
  outline: 'none', background: '#fff', color: '#1e293b'
};

const btnStyle = {
  padding: '8px 18px', borderRadius: 8, border: 'none',
  cursor: 'pointer', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap'
};

const btnSmall = {
  padding: '4px 12px', borderRadius: 6, border: 'none',
  cursor: 'pointer', fontSize: 12, fontWeight: 600
};

const thStyle = {
  padding: '10px 14px', textAlign: 'left', fontSize: 12,
  fontWeight: 700, color: '#475569', borderBottom: '1px solid #e2e8f0',
  whiteSpace: 'nowrap'
};

const tdStyle = {
  padding: '10px 14px', fontSize: 13, color: '#334155',
  borderBottom: '1px solid #f1f5f9'
};

export default Admin;