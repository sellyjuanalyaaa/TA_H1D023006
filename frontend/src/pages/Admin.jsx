import { useState, useEffect } from 'react';

const API = 'http://localhost:5000/api';

// ─── Helper ───────────────────────────────────────────────────────────────────
const fmt = (n) => (n ?? 0).toLocaleString('id-ID');

function Badge({ children, color = 'blue' }) {
  const colors = {
    blue:  { background: '#dbeafe', color: '#1d4ed8' },
    green: { background: '#dcfce7', color: '#15803d' },
    gray:  { background: '#f3f4f6', color: '#374151' },
  };
  return (
    <span style={{
      ...colors[color],
      padding: '2px 8px',
      borderRadius: 12,
      fontSize: 12,
      fontWeight: 600,
    }}>{children}</span>
  );
}

function Alert({ type = 'error', msg, onClose }) {
  if (!msg) return null;
  const styles = {
    error:   { background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
    success: { background: '#dcfce7', color: '#166534', border: '1px solid #86efac' },
  };
  return (
    <div style={{ ...styles[type], padding: '10px 14px', borderRadius: 8, marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{msg}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: 'inherit' }}>✕</button>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <div style={{ background: 'white', borderRadius: 12, padding: 24, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 16, color: '#1e3a5f' }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6b7280' }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

const inputStyle = {
  width: '100%', padding: '8px 10px', border: '1px solid #d1d5db',
  borderRadius: 6, fontSize: 14, boxSizing: 'border-box',
};

const btnPrimary = {
  background: '#1e40af', color: 'white', border: 'none',
  padding: '8px 20px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 14,
};
const btnDanger = {
  background: '#dc2626', color: 'white', border: 'none',
  padding: '5px 12px', borderRadius: 5, cursor: 'pointer', fontSize: 12,
};
const btnSecondary = {
  background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db',
  padding: '5px 12px', borderRadius: 5, cursor: 'pointer', fontSize: 12,
};


// ═══════════════════════════════════════════════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════════════════════════════════════════════
function Login({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setErr('');
    try {
      const r = await fetch(`${API}/auth/login`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (r.ok) onLogin();
      else setErr(d.error || 'Login gagal');
    } catch { setErr('Tidak dapat terhubung ke server'); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f0f4ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: 'white', borderRadius: 16, padding: 40, width: 360, boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🔐</div>
          <h2 style={{ margin: 0, color: '#1e3a5f' }}>Admin Panel</h2>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 13 }}>Sistem Prediksi Penduduk Cilacap</p>
        </div>
        <Alert type="error" msg={err} onClose={() => setErr('')} />
        <form onSubmit={submit}>
          <FormField label="Username">
            <input style={inputStyle} value={form.username} onChange={e => setForm(p => ({...p, username: e.target.value}))} required />
          </FormField>
          <FormField label="Password">
            <input style={inputStyle} type="password" value={form.password} onChange={e => setForm(p => ({...p, password: e.target.value}))} required />
          </FormField>
          <button type="submit" style={{ ...btnPrimary, width: '100%', padding: '10px', marginTop: 8 }} disabled={loading}>
            {loading ? 'Masuk...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// TAB 1 — DATA PENDUDUK
// ═══════════════════════════════════════════════════════════════════════════════
function TabDataPenduduk({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [filterKec, setFilterKec] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [modal, setModal] = useState(null); // null | 'tambah' | {edit}
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterKec)   params.append('kecamatan_id', filterKec);
      const r = await fetch(`${API}/admin/data-penduduk?${params}`, { credentials: 'include' });
      const d = await r.json();
      let rows = d.data || [];
      if (filterJenis) rows = rows.filter(x => x.jenis_data === filterJenis);
      setData(rows);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterKec, filterJenis]);

  const openTambah = () => {
    setForm({ kecamatan_id: '', semester: 1, tahun: new Date().getFullYear(), jumlah_penduduk: '', jenis_data: 'testing' });
    setModal('tambah');
  };
  const openEdit = (row) => {
    setForm({ ...row });
    setModal({ edit: row });
  };

  const simpan = async () => {
    if (!form.jumlah_penduduk || form.jumlah_penduduk <= 0) return setAlert({ type: 'error', msg: 'Jumlah penduduk harus lebih dari 0' });
    try {
      const isEdit = modal?.edit;
      const url = isEdit ? `${API}/admin/data-penduduk/${modal.edit.id}` : `${API}/admin/data-penduduk`;
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), jumlah_penduduk: Number(form.jumlah_penduduk) }),
      });
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await fetch(`${API}/admin/data-penduduk/${id}`, { method: 'DELETE', credentials: 'include' });
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  return (
    <div>
      <Alert {...(alert||{})} onClose={() => setAlert(null)} />

      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <select style={{ ...inputStyle, width: 200 }} value={filterKec} onChange={e => setFilterKec(e.target.value)}>
          <option value="">Semua Kecamatan</option>
          {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
        </select>
        <select style={{ ...inputStyle, width: 160 }} value={filterJenis} onChange={e => setFilterJenis(e.target.value)}>
          <option value="">Semua Jenis</option>
          <option value="training">Training</option>
          <option value="testing">Testing</option>
        </select>
        <button style={btnPrimary} onClick={openTambah}>+ Tambah Data</button>
        <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>{data.length} baris</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              {['ID','Kecamatan','Sem','Tahun','Jumlah Penduduk','Jenis','Aksi'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Belum ada data</td></tr>
            ) : data.map(row => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '7px 10px', color: '#6b7280' }}>{row.id}</td>
                <td style={{ padding: '7px 10px' }}>{kecNama(row.kecamatan_id)}</td>
                <td style={{ padding: '7px 10px' }}>{row.semester}</td>
                <td style={{ padding: '7px 10px' }}>{row.tahun}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.jumlah_penduduk)}</td>
                <td style={{ padding: '7px 10px' }}>
                  <Badge color={row.jenis_data === 'training' ? 'blue' : 'green'}>{row.jenis_data}</Badge>
                </td>
                <td style={{ padding: '7px 10px', display: 'flex', gap: 6 }}>
                  <button style={btnSecondary} onClick={() => openEdit(row)}>Edit</button>
                  <button style={btnDanger} onClick={() => hapus(row.id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Data Penduduk' : 'Edit Data Penduduk'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select style={inputStyle} value={form.kecamatan_id} onChange={e => setForm(p => ({...p, kecamatan_id: e.target.value}))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <FormField label="Semester">
              <select style={inputStyle} value={form.semester} onChange={e => setForm(p => ({...p, semester: Number(e.target.value)}))}>
                <option value={1}>1</option>
                <option value={2}>2</option>
              </select>
            </FormField>
            <FormField label="Tahun">
              <input style={inputStyle} type="number" value={form.tahun} onChange={e => setForm(p => ({...p, tahun: Number(e.target.value)}))} />
            </FormField>
          </div>
          <FormField label="Jumlah Penduduk">
            <input style={inputStyle} type="number" value={form.jumlah_penduduk} onChange={e => setForm(p => ({...p, jumlah_penduduk: e.target.value}))} />
          </FormField>
          <FormField label="Jenis Data">
            <select style={inputStyle} value={form.jenis_data} onChange={e => setForm(p => ({...p, jenis_data: e.target.value}))}>
              <option value="testing">Testing (data terbaru/evaluasi)</option>
              <option value="training">Training (data historis/model)</option>
            </select>
          </FormField>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button style={btnSecondary} onClick={() => setModal(null)}>Batal</button>
            <button style={btnPrimary} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// TAB 2 — DINAMIKA KEPENDUDUKAN
// ═══════════════════════════════════════════════════════════════════════════════
function TabDinamika({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [filterKec, setFilterKec] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = filterKec ? `?kecamatan_id=${filterKec}` : '';
      const r = await fetch(`${API}/admin/dinamika${params}`, { credentials: 'include' });
      const d = await r.json();
      setData(d.data || []);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterKec]);

  const emptyForm = () => ({
    kecamatan_id: '', tahun: new Date().getFullYear(),
    kelahiran: 0, kematian: 0, migrasi_masuk: 0, migrasi_keluar: 0,
  });

  const simpan = async () => {
    try {
      const isEdit = modal?.edit;
      const url = isEdit ? `${API}/admin/dinamika/${modal.edit.id}` : `${API}/admin/dinamika`;
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id) }),
      });
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await fetch(`${API}/admin/dinamika/${id}`, { method: 'DELETE', credentials: 'include' });
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  const fields = [
    { key: 'kelahiran', label: 'Kelahiran' },
    { key: 'kematian', label: 'Kematian' },
    { key: 'migrasi_masuk', label: 'Migrasi Masuk' },
    { key: 'migrasi_keluar', label: 'Migrasi Keluar' },
  ];

  return (
    <div>
      <Alert {...(alert||{})} onClose={() => setAlert(null)} />
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <select style={{ ...inputStyle, width: 200 }} value={filterKec} onChange={e => setFilterKec(e.target.value)}>
          <option value="">Semua Kecamatan</option>
          {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
        </select>
        <button style={btnPrimary} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>+ Tambah Data</button>
        <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>{data.length} baris</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              {['ID','Kecamatan','Tahun','Kelahiran','Kematian','Migrasi Masuk','Migrasi Keluar','Pertumbuhan Alami','Migrasi Neto','Aksi'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={10} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Belum ada data</td></tr>
            ) : data.map(row => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '7px 10px', color: '#6b7280' }}>{row.id}</td>
                <td style={{ padding: '7px 10px' }}>{kecNama(row.kecamatan_id)}</td>
                <td style={{ padding: '7px 10px' }}>{row.tahun}</td>
                <td style={{ padding: '7px 10px', color: '#16a34a' }}>{fmt(row.kelahiran)}</td>
                <td style={{ padding: '7px 10px', color: '#dc2626' }}>{fmt(row.kematian)}</td>
                <td style={{ padding: '7px 10px', color: '#2563eb' }}>{fmt(row.migrasi_masuk)}</td>
                <td style={{ padding: '7px 10px', color: '#d97706' }}>{fmt(row.migrasi_keluar)}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.pertumbuhan_alami)}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.migrasi_neto)}</td>
                <td style={{ padding: '7px 10px', display: 'flex', gap: 6 }}>
                  <button style={btnSecondary} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>Edit</button>
                  <button style={btnDanger} onClick={() => hapus(row.id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Dinamika Kependudukan' : 'Edit Dinamika Kependudukan'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select style={inputStyle} value={form.kecamatan_id} onChange={e => setForm(p => ({...p, kecamatan_id: e.target.value}))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <FormField label="Tahun">
            <input style={inputStyle} type="number" value={form.tahun} onChange={e => setForm(p => ({...p, tahun: Number(e.target.value)}))} />
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {fields.map(f => (
              <FormField key={f.key} label={f.label}>
                <input style={inputStyle} type="number" min={0} value={form[f.key] || 0}
                  onChange={e => setForm(p => ({...p, [f.key]: Number(e.target.value)}))} />
              </FormField>
            ))}
          </div>
          <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 6, fontSize: 13, marginTop: 4 }}>
            Pertumbuhan alami: <strong>{((form.kelahiran||0) - (form.kematian||0)).toLocaleString('id-ID')}</strong> &nbsp;|&nbsp;
            Migrasi neto: <strong>{((form.migrasi_masuk||0) - (form.migrasi_keluar||0)).toLocaleString('id-ID')}</strong>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button style={btnSecondary} onClick={() => setModal(null)}>Batal</button>
            <button style={btnPrimary} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// TAB 3 — KOMPOSISI AGAMA
// ═══════════════════════════════════════════════════════════════════════════════
function TabAgama({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const agamaFields = ['islam','kristen','katolik','hindu','budha','khonghucu','kepercayaan'];

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/admin/agama`, { credentials: 'include' });
      const d = await r.json();
      setData(d.data || []);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const emptyForm = () => ({
    kecamatan_id: '', islam: 0, kristen: 0, katolik: 0, hindu: 0, budha: 0, khonghucu: 0, kepercayaan: 0,
  });

  const totalForm = agamaFields.reduce((s, k) => s + (Number(form[k]) || 0), 0);

  const simpan = async () => {
    try {
      const isEdit = modal?.edit;
      const url = isEdit ? `${API}/admin/agama/${modal.edit.id}` : `${API}/admin/agama`;
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), total: totalForm }),
      });
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await fetch(`${API}/admin/agama/${id}`, { method: 'DELETE', credentials: 'include' });
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  return (
    <div>
      <Alert {...(alert||{})} onClose={() => setAlert(null)} />
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <button style={btnPrimary} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>+ Tambah Data</button>
        <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>{data.length} kecamatan</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              {['Kecamatan','Islam','Kristen','Katolik','Hindu','Budha','Konghucu','Kepercayaan','Total','Aksi'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={10} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Belum ada data</td></tr>
            ) : data.map(row => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{kecNama(row.kecamatan_id)}</td>
                {agamaFields.map(f => (
                  <td key={f} style={{ padding: '7px 10px' }}>{fmt(row[f])}</td>
                ))}
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.total)}</td>
                <td style={{ padding: '7px 10px', display: 'flex', gap: 6 }}>
                  <button style={btnSecondary} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>Edit</button>
                  <button style={btnDanger} onClick={() => hapus(row.id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Komposisi Agama' : 'Edit Komposisi Agama'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select style={inputStyle} value={form.kecamatan_id} onChange={e => setForm(p => ({...p, kecamatan_id: e.target.value}))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {agamaFields.map(f => (
              <FormField key={f} label={f.charAt(0).toUpperCase() + f.slice(1)}>
                <input style={inputStyle} type="number" min={0} value={form[f] || 0}
                  onChange={e => setForm(p => ({...p, [f]: Number(e.target.value)}))} />
              </FormField>
            ))}
          </div>
          <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 6, fontSize: 13, marginTop: 4 }}>
            Total otomatis: <strong>{totalForm.toLocaleString('id-ID')}</strong>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button style={btnSecondary} onClick={() => setModal(null)}>Batal</button>
            <button style={btnPrimary} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// TAB 4 — DEMOGRAFIS USIA
// ═══════════════════════════════════════════════════════════════════════════════
function TabUsia({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const usiaFields = [
    { key: 'usia_muda', label: 'Usia Muda (0-14)' },
    { key: 'usia_produktif', label: 'Usia Produktif (15-64)' },
    { key: 'usia_lansia', label: 'Usia Lansia (65+)' },
    { key: 'jenis_kelamin_l', label: 'Laki-laki' },
    { key: 'jenis_kelamin_p', label: 'Perempuan' },
  ];

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/admin/usia`, { credentials: 'include' });
      const d = await r.json();
      setData(d.data || []);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const emptyForm = () => ({
    kecamatan_id: '', usia_muda: 0, usia_produktif: 0, usia_lansia: 0,
    jenis_kelamin_l: 0, jenis_kelamin_p: 0,
  });

  const totalUsia = (Number(form.usia_muda)||0) + (Number(form.usia_produktif)||0) + (Number(form.usia_lansia)||0);

  const simpan = async () => {
    try {
      const isEdit = modal?.edit;
      const url = isEdit ? `${API}/admin/usia/${modal.edit.id}` : `${API}/admin/usia`;
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), total: totalUsia }),
      });
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await fetch(`${API}/admin/usia/${id}`, { method: 'DELETE', credentials: 'include' });
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  return (
    <div>
      <Alert {...(alert||{})} onClose={() => setAlert(null)} />
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <button style={btnPrimary} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>+ Tambah Data</button>
        <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>{data.length} kecamatan</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              {['Kecamatan','Usia Muda','Usia Produktif','Usia Lansia','Laki-laki','Perempuan','Total','Aksi'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Belum ada data</td></tr>
            ) : data.map(row => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{kecNama(row.kecamatan_id)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.usia_muda)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.usia_produktif)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.usia_lansia)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.laki_laki)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.perempuan)}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.total)}</td>
                <td style={{ padding: '7px 10px', display: 'flex', gap: 6 }}>
                  <button style={btnSecondary} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>Edit</button>
                  <button style={btnDanger} onClick={() => hapus(row.id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Data Demografis Usia' : 'Edit Data Demografis Usia'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select style={inputStyle} value={form.kecamatan_id} onChange={e => setForm(p => ({...p, kecamatan_id: e.target.value}))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {usiaFields.map(f => (
              <FormField key={f.key} label={f.label}>
                <input style={inputStyle} type="number" min={0} value={form[f.key] || 0}
                  onChange={e => setForm(p => ({...p, [f.key]: Number(e.target.value)}))} />
              </FormField>
            ))}
          </div>
          <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 6, fontSize: 13, marginTop: 4 }}>
            Total usia: <strong>{totalUsia.toLocaleString('id-ID')}</strong>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button style={btnSecondary} onClick={() => setModal(null)}>Batal</button>
            <button style={btnPrimary} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// TAB 5 — KOMPOSISI PEKERJAAN (tingkat kabupaten, tidak per kecamatan)
// ═══════════════════════════════════════════════════════════════════════════════
function TabPekerjaan() {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/admin/pekerjaan`, { credentials: 'include' });
      const d = await r.json();
      setData(d.data || []);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const emptyForm = () => ({ kategori: '', jenis_kelamin_l: 0, jenis_kelamin_p: 0 });
  const totalForm = (Number(form.jenis_kelamin_l)||0) + (Number(form.jenis_kelamin_p)||0);

  const simpan = async () => {
    if (!form.kategori?.trim()) return setAlert({ type: 'error', msg: 'Kategori tidak boleh kosong' });
    try {
      const isEdit = modal?.edit;
      const url = isEdit ? `${API}/admin/pekerjaan/${modal.edit.id}` : `${API}/admin/pekerjaan`;
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, total: totalForm }),
      });
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await fetch(`${API}/admin/pekerjaan/${id}`, { method: 'DELETE', credentials: 'include' });
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  return (
    <div>
      <Alert {...(alert||{})} onClose={() => setAlert(null)} />
      <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13, color: '#92400e' }}>
        ⚠️ Data pekerjaan adalah tingkat <strong>kabupaten</strong> (bukan per kecamatan)
      </div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <button style={btnPrimary} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>+ Tambah Kategori</button>
        <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>{data.length} kategori</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              {['ID','Kategori Pekerjaan','Laki-laki','Perempuan','Total','Aksi'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Belum ada data</td></tr>
            ) : data.map(row => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '7px 10px', color: '#6b7280' }}>{row.id}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{row.kategori}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.laki_laki)}</td>
                <td style={{ padding: '7px 10px' }}>{fmt(row.perempuan)}</td>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{fmt(row.total)}</td>
                <td style={{ padding: '7px 10px', display: 'flex', gap: 6 }}>
                  <button style={btnSecondary} onClick={() => { setForm({ ...row, jenis_kelamin_l: row.laki_laki, jenis_kelamin_p: row.perempuan }); setModal({ edit: row }); }}>Edit</button>
                  <button style={btnDanger} onClick={() => hapus(row.id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Kategori Pekerjaan' : 'Edit Kategori Pekerjaan'} onClose={() => setModal(null)}>
          <FormField label="Kategori Pekerjaan">
            <input style={inputStyle} value={form.kategori || ''} onChange={e => setForm(p => ({...p, kategori: e.target.value}))} placeholder="mis. Petani, PNS, Wiraswasta" />
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <FormField label="Laki-laki">
              <input style={inputStyle} type="number" min={0} value={form.jenis_kelamin_l || 0}
                onChange={e => setForm(p => ({...p, jenis_kelamin_l: Number(e.target.value)}))} />
            </FormField>
            <FormField label="Perempuan">
              <input style={inputStyle} type="number" min={0} value={form.jenis_kelamin_p || 0}
                onChange={e => setForm(p => ({...p, jenis_kelamin_p: Number(e.target.value)}))} />
            </FormField>
          </div>
          <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 6, fontSize: 13, marginTop: 4 }}>
            Total otomatis: <strong>{totalForm.toLocaleString('id-ID')}</strong>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button style={btnSecondary} onClick={() => setModal(null)}>Batal</button>
            <button style={btnPrimary} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════════
// MAIN ADMIN
// ═══════════════════════════════════════════════════════════════════════════════
export default function Admin() {
  const [isAdmin, setIsAdmin] = useState(null);
  const [tab, setTab] = useState('penduduk');
  const [kecamatanList, setKecamatanList] = useState([]);

  useEffect(() => {
    fetch(`${API}/auth/check`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => setIsAdmin(d.is_admin))
      .catch(() => setIsAdmin(false));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    fetch(`${API}/kecamatan`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => setKecamatanList(Array.isArray(d) ? d : (d.data || [])));
  }, [isAdmin]);

  const logout = async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' });
    setIsAdmin(false);
  };

  if (isAdmin === null) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280' }}>
      Memeriksa sesi...
    </div>
  );
  if (!isAdmin) return <Login onLogin={() => setIsAdmin(true)} />;

  const tabs = [
    { key: 'penduduk',  label: '👥 Data Penduduk' },
    { key: 'dinamika',  label: '📈 Dinamika' },
    { key: 'agama',     label: '🕌 Agama' },
    { key: 'usia',      label: '👶 Demografis Usia' },
    { key: 'pekerjaan', label: '💼 Pekerjaan' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      {/* Header */}
      <div style={{ background: '#1e3a5f', color: 'white', padding: '14px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <span style={{ fontWeight: 700, fontSize: 16 }}>⚙️ Admin Panel</span>
          <span style={{ marginLeft: 12, fontSize: 13, opacity: 0.7 }}>Sistem Prediksi Penduduk Kabupaten Cilacap</span>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <a href="/" style={{ color: '#93c5fd', fontSize: 13, textDecoration: 'none' }}>← Ke Dashboard</a>
          <button onClick={logout} style={{ background: '#dc2626', color: 'white', border: 'none', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>
            Logout
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 16px' }}>
        {/* Tab nav */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '2px solid #e2e8f0', flexWrap: 'wrap' }}>
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              padding: '10px 16px', border: 'none', background: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: tab === t.key ? 700 : 400,
              color: tab === t.key ? '#1e40af' : '#6b7280',
              borderBottom: tab === t.key ? '3px solid #1e40af' : '3px solid transparent',
              marginBottom: -2,
            }}>{t.label}</button>
          ))}
        </div>

        {/* Tab content */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          {tab === 'penduduk'  && <TabDataPenduduk kecamatanList={kecamatanList} />}
          {tab === 'dinamika'  && <TabDinamika kecamatanList={kecamatanList} />}
          {tab === 'agama'     && <TabAgama kecamatanList={kecamatanList} />}
          {tab === 'usia'      && <TabUsia kecamatanList={kecamatanList} />}
          {tab === 'pekerjaan' && <TabPekerjaan />}
        </div>
      </div>
    </div>
  );
}
