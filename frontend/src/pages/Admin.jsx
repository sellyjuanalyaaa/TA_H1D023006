import { useState, useEffect } from 'react';
import {
  urlUnduhDataCSV,
  urlUnduhPrediksiCSV,
  urlTemplateDataCSV,
  importDataPendudukCSV,
} from '../api/adminApi';
import {
  Lock,
  ShieldCheck,
  LogOut,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  X,
  Users,
  TrendingUp,
  Landmark,
  Baby,
  Briefcase,
  AlertTriangle,
  Loader2,
  Download,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';

const API = 'http://localhost:5000/api';

const fmt = (n) => (n ?? 0).toLocaleString('id-ID');

async function downloadCsv(url, fallbackFilename) {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Sesi admin habis atau belum login. Silakan login kembali.');
    }
    const err = await res.json().catch(() => null);
    throw new Error(err?.error || err?.message || `Gagal mengunduh CSV (${res.status})`);
  }
  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="?([^";]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const blob = await res.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
  return filename;
}

const inputClass =
  'w-full px-3.5 py-2.5 text-sm bg-[#F6F9F9] border border-[#046161]/25 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#046161]/30 focus:border-[#046161] transition-colors';

const btnPrimaryClass =
  'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-xs transition-colors';

const btnSecondaryClass =
  'inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[32px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors';

const btnDangerClass =
  'inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[32px] bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors';

function Badge({ children, color = 'blue' }) {
  const colors = {
    blue:  'bg-blue-100 text-blue-700 border-blue-200',
    green: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    gray:  'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
        colors[color] || colors.gray
      }`}
    >
      {children}
    </span>
  );
}

function Alert({ type = 'error', msg, onClose }) {
  if (!msg) return null;
  const styles = {
    error:   'bg-red-50 text-red-800 border-red-200',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };
  return (
    <div
      className={`${
        styles[type] || styles.error
      } border px-4 py-3 rounded-2xl mb-4 flex items-center justify-between gap-3 text-sm font-medium`}
    >
      <span>{msg}</span>
      <button
        type="button"
        onClick={onClose}
        className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 text-current transition-colors"
        aria-label="Tutup pesan"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 bg-slate-900/55 flex items-center justify-center z-[1200] p-4"
    >
      <div className="bg-white rounded-2xl border border-[#046161]/20 p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-[#046161]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div className="mb-3.5">
      <label className="block text-xs font-bold text-slate-700 mb-1.5">{label}</label>
      {children}
    </div>
  );
}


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
    <div className="min-h-[calc(100vh-4rem)] bg-batik-teal flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#C8B682]/40 p-8 sm:p-10 w-full max-w-md shadow-2xl">
        <div className="text-center mb-7">
          <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#046161]/10 text-[#046161] flex items-center justify-center ring-1 ring-[#046161]/20">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Admin Panel</h1>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Sistem Prediksi Penduduk Kabupaten Cilacap
          </p>
        </div>

        <Alert type="error" msg={err} onClose={() => setErr('')} />

        <form onSubmit={submit}>
          <FormField label="Username">
            <input
              className={inputClass}
              value={form.username}
              onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Password">
            <input
              className={inputClass}
              type="password"
              value={form.password}
              onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
              required
            />
          </FormField>
          <button
            type="submit"
            className={`${btnPrimaryClass} w-full py-3 mt-2`}
            disabled={loading}
          >
            {loading ? 'Masuk...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}


function TabDataPenduduk({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [filterKec, setFilterKec] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [modal, setModal] = useState(null); // null | 'tambah' | {edit}
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importResult, setImportResult] = useState(null);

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

  const unduhCsv = async () => {
    setDownloadingCsv(true);
    setAlert(null);
    try {
      const filename = await downloadCsv(
        urlUnduhDataCSV(filterKec || undefined),
        'data_penduduk_cilacap.csv'
      );
      setAlert({ type: 'success', msg: `Berhasil mengunduh ${filename}` });
    } catch (e) {
      setAlert({ type: 'error', msg: e.message || 'Gagal mengunduh CSV' });
    } finally {
      setDownloadingCsv(false);
    }
  };

  const unduhTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await downloadCsv(urlTemplateDataCSV(), 'template_import_data_penduduk.csv');
    } catch (e) {
      setImportResult({ type: 'error', msg: e.message || 'Gagal mengunduh template' });
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const jalankanImport = async () => {
    if (!importFile) {
      setImportResult({ type: 'error', msg: 'Pilih file CSV terlebih dahulu.' });
      return;
    }
    setImportingCsv(true);
    setImportResult(null);
    try {
      const res = await importDataPendudukCSV(importFile);
      setImportResult({ type: 'success', msg: res.message, gagal: res.gagal || [] });
      setAlert({ type: 'success', msg: res.message });
      setImportFile(null);
      load();
    } catch (e) {
      setImportResult({ type: 'error', msg: e.message || 'Gagal mengimport CSV' });
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div>
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select aria-label="Filter kecamatan" className={`${inputClass} !w-52`} value={filterKec} onChange={e => setFilterKec(e.target.value)}>
          <option value="">Semua Kecamatan</option>
          {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
        </select>
        <select aria-label="Filter jenis data" className={`${inputClass} !w-44`} value={filterJenis} onChange={e => setFilterJenis(e.target.value)}>
          <option value="">Semua Jenis</option>
          <option value="training">Training</option>
          <option value="testing">Testing</option>
        </select>
        <button type="button" className={btnPrimaryClass} onClick={openTambah}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Data
        </button>
        <button
          type="button"
          onClick={unduhCsv}
          disabled={downloadingCsv}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-white hover:bg-[#046161]/8 disabled:opacity-50 text-[#046161] border border-[#046161]/35 px-4 py-2 rounded-xl font-bold text-sm transition-colors"
        >
          {downloadingCsv ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="w-4 h-4" aria-hidden="true" />
          )}
          {downloadingCsv ? 'Mengunduh...' : 'Unduh CSV'}
        </button>
        <button
          type="button"
          onClick={() => {
            setImportFile(null);
            setImportResult(null);
            setImportModal(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-white hover:bg-[#046161]/8 text-[#046161] border border-[#046161]/35 px-4 py-2 rounded-xl font-bold text-sm transition-colors"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          Import CSV
        </button>
        <span className="text-xs font-bold text-slate-600 ml-auto">{data.length} baris</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#046161]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#046161] text-white">
              {['ID','Kecamatan','Sem','Tahun','Jumlah Penduduk','Jenis','Aksi'].map(h => (
                <th key={h} className="px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-500">Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-500">Belum ada data</td></tr>
            ) : data.map((row, idx) => (
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 text-slate-500">{row.id}</td>
                <td className="px-3.5 py-2.5 font-medium text-slate-800">{kecNama(row.kecamatan_id)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{row.semester}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{row.tahun}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.jumlah_penduduk)}</td>
                <td className="px-3.5 py-2.5">
                  <Badge color={row.jenis_data === 'training' ? 'blue' : 'green'}>{row.jenis_data}</Badge>
                </td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button className={btnSecondaryClass} onClick={() => openEdit(row)}>
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button className={btnDangerClass} onClick={() => hapus(row.id)}>
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Data Penduduk' : 'Edit Data Penduduk'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Semester">
              <select className={inputClass} value={form.semester} onChange={e => setForm(p => ({ ...p, semester: Number(e.target.value) }))}>
                <option value={1}>1</option>
                <option value={2}>2</option>
              </select>
            </FormField>
            <FormField label="Tahun">
              <input className={inputClass} type="number" value={form.tahun} onChange={e => setForm(p => ({ ...p, tahun: Number(e.target.value) }))} />
            </FormField>
          </div>
          <FormField label="Jumlah Penduduk">
            <input className={inputClass} type="number" value={form.jumlah_penduduk} onChange={e => setForm(p => ({ ...p, jumlah_penduduk: e.target.value }))} />
          </FormField>
          <FormField label="Jenis Data">
            <select className={inputClass} value={form.jenis_data} onChange={e => setForm(p => ({ ...p, jenis_data: e.target.value }))}>
              <option value="testing">Testing (data terbaru/evaluasi)</option>
              <option value="training">Training (data historis/model)</option>
            </select>
          </FormField>
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}

      {importModal && (
        <Modal title="Import Data Penduduk (CSV)" onClose={() => setImportModal(false)}>
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F6F9F9] border border-[#046161]/20 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#046161]">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>1. Unduh Template Import</span>
                </div>
                <button
                  type="button"
                  onClick={unduhTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white text-xs font-bold transition-colors"
                >
                  {downloadingTemplate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {downloadingTemplate ? 'Mengunduh...' : 'Unduh Template CSV'}
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kolom wajib: <strong>Kecamatan, Semester, Tahun, Jumlah Penduduk, Jenis Data</strong>{' '}
                (<code>training</code> atau <code>testing</code>). Mendukung pemisah koma (<code>,</code>) maupun titik koma (<code>;</code>) dari Excel. Data dengan kecamatan, semester, dan tahun yang sama akan diperbarui otomatis.
              </p>
            </div>

            <FormField label="2. Pilih File CSV">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] || null);
                  setImportResult(null);
                }}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#046161]/10 file:text-[#046161] hover:file:bg-[#046161]/20 border border-[#046161]/25 rounded-xl p-2 bg-[#F6F9F9]"
              />
            </FormField>

            {importResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs space-y-1.5 ${
                  importResult.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="font-bold">{importResult.msg}</div>
                {importResult.gagal && importResult.gagal.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] max-h-28 overflow-y-auto">
                    {importResult.gagal.map((g, idx) => (
                      <li key={idx}>{g}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" className={btnSecondaryClass} onClick={() => setImportModal(false)}>
                Tutup
              </button>
              <button
                type="button"
                className={btnPrimaryClass}
                onClick={jalankanImport}
                disabled={importingCsv || !importFile}
              >
                {importingCsv ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-4 h-4" aria-hidden="true" />
                )}
                {importingCsv ? 'Mengimport...' : 'Upload & Import'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}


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
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select aria-label="Filter kecamatan dinamika" className={`${inputClass} !w-52`} value={filterKec} onChange={e => setFilterKec(e.target.value)}>
          <option value="">Semua Kecamatan</option>
          {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
        </select>
        <button type="button" className={btnPrimaryClass} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Data
        </button>
        <span className="text-xs font-bold text-slate-600 ml-auto">{data.length} baris</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#046161]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#046161] text-white">
              {['ID','Kecamatan','Tahun','Kelahiran','Kematian','Migrasi Masuk','Migrasi Keluar','Pertumbuhan Alami','Migrasi Neto','Aksi'].map(h => (
                <th key={h} className="px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={10} className="p-8 text-center text-slate-500">Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={10} className="p-8 text-center text-slate-500">Belum ada data</td></tr>
            ) : data.map((row, idx) => (
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 text-slate-500">{row.id}</td>
                <td className="px-3.5 py-2.5 font-medium text-slate-800">{kecNama(row.kecamatan_id)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{row.tahun}</td>
                <td className="px-3.5 py-2.5 text-emerald-600 font-medium">{fmt(row.kelahiran)}</td>
                <td className="px-3.5 py-2.5 text-red-600 font-medium">{fmt(row.kematian)}</td>
                <td className="px-3.5 py-2.5 text-blue-600 font-medium">{fmt(row.migrasi_masuk)}</td>
                <td className="px-3.5 py-2.5 text-amber-600 font-medium">{fmt(row.migrasi_keluar)}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.pertumbuhan_alami)}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.migrasi_neto)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button className={btnSecondaryClass} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button className={btnDangerClass} onClick={() => hapus(row.id)}>
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Dinamika Kependudukan' : 'Edit Dinamika Kependudukan'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <FormField label="Tahun">
            <input className={inputClass} type="number" value={form.tahun} onChange={e => setForm(p => ({ ...p, tahun: Number(e.target.value) }))} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            {fields.map(f => (
              <FormField key={f.key} label={f.label}>
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  value={form[f.key] || 0}
                  onChange={e => setForm(p => ({ ...p, [f.key]: Number(e.target.value) }))}
                />
              </FormField>
            ))}
          </div>
          <div className="bg-[#046161]/8 border border-[#046161]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Pertumbuhan alami: <strong className="text-[#046161]">{((form.kelahiran || 0) - (form.kematian || 0)).toLocaleString('id-ID')}</strong> &nbsp;|&nbsp;
            Migrasi neto: <strong className="text-[#046161]">{((form.migrasi_masuk || 0) - (form.migrasi_keluar || 0)).toLocaleString('id-ID')}</strong>
          </div>
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


function TabAgama({ kecamatanList }) {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const agamaFields = ['islam', 'kristen', 'katolik', 'hindu', 'budha', 'khonghucu', 'kepercayaan'];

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
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button className={btnPrimaryClass} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>
          <Plus className="w-4 h-4" />
          Tambah Data
        </button>
        <span className="text-xs font-bold text-slate-500 ml-auto">{data.length} kecamatan</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#046161]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#046161] text-white">
              {['Kecamatan','Islam','Kristen','Katolik','Hindu','Budha','Konghucu','Kepercayaan','Total','Aksi'].map(h => (
                <th key={h} className="px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={10} className="p-8 text-center text-slate-500">Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={10} className="p-8 text-center text-slate-500">Belum ada data</td></tr>
            ) : data.map((row, idx) => (
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{kecNama(row.kecamatan_id)}</td>
                {agamaFields.map(f => (
                  <td key={f} className="px-3.5 py-2.5 text-slate-700">{fmt(row[f])}</td>
                ))}
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.total)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button className={btnSecondaryClass} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button className={btnDangerClass} onClick={() => hapus(row.id)}>
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Komposisi Agama' : 'Edit Komposisi Agama'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            {agamaFields.map(f => (
              <FormField key={f} label={f.charAt(0).toUpperCase() + f.slice(1)}>
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  value={form[f] || 0}
                  onChange={e => setForm(p => ({ ...p, [f]: Number(e.target.value) }))}
                />
              </FormField>
            ))}
          </div>
          <div className="bg-[#046161]/8 border border-[#046161]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total otomatis: <strong className="text-[#046161]">{totalForm.toLocaleString('id-ID')}</strong>
          </div>
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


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

  const totalUsia = (Number(form.usia_muda) || 0) + (Number(form.usia_produktif) || 0) + (Number(form.usia_lansia) || 0);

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
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button className={btnPrimaryClass} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>
          <Plus className="w-4 h-4" />
          Tambah Data
        </button>
        <span className="text-xs font-bold text-slate-500 ml-auto">{data.length} kecamatan</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#046161]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#046161] text-white">
              {['Kecamatan','Usia Muda','Usia Produktif','Usia Lansia','Laki-laki','Perempuan','Total','Aksi'].map(h => (
                <th key={h} className="px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-500">Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-500">Belum ada data</td></tr>
            ) : data.map((row, idx) => (
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{kecNama(row.kecamatan_id)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_muda)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_produktif)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_lansia)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.laki_laki)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.perempuan)}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.total)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button className={btnSecondaryClass} onClick={() => { setForm({ ...row }); setModal({ edit: row }); }}>
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button className={btnDangerClass} onClick={() => hapus(row.id)}>
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Data Demografis Usia' : 'Edit Data Demografis Usia'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            {usiaFields.map(f => (
              <FormField key={f.key} label={f.label}>
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  value={form[f.key] || 0}
                  onChange={e => setForm(p => ({ ...p, [f.key]: Number(e.target.value) }))}
                />
              </FormField>
            ))}
          </div>
          <div className="bg-[#046161]/8 border border-[#046161]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total usia: <strong className="text-[#046161]">{totalUsia.toLocaleString('id-ID')}</strong>
          </div>
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


// Data pekerjaan bersifat tingkat kabupaten (bukan per kecamatan).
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
  const totalForm = (Number(form.jenis_kelamin_l) || 0) + (Number(form.jenis_kelamin_p) || 0);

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
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />
      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4 text-xs sm:text-sm text-amber-900 flex items-center gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          Data pekerjaan adalah tingkat <strong>kabupaten</strong> (bukan per kecamatan)
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button className={btnPrimaryClass} onClick={() => { setForm(emptyForm()); setModal('tambah'); }}>
          <Plus className="w-4 h-4" />
          Tambah Kategori
        </button>
        <span className="text-xs font-bold text-slate-500 ml-auto">{data.length} kategori</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#046161]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#046161] text-white">
              {['ID','Kategori Pekerjaan','Laki-laki','Perempuan','Total','Aksi'].map(h => (
                <th key={h} className="px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-500">Memuat...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-500">Belum ada data</td></tr>
            ) : data.map((row, idx) => (
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F9F9]'} hover:bg-[#046161]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 text-slate-500">{row.id}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{row.kategori}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.laki_laki)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.perempuan)}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.total)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      className={btnSecondaryClass}
                      onClick={() => {
                        setForm({ ...row, jenis_kelamin_l: row.laki_laki, jenis_kelamin_p: row.perempuan });
                        setModal({ edit: row });
                      }}
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button className={btnDangerClass} onClick={() => hapus(row.id)}>
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Kategori Pekerjaan' : 'Edit Kategori Pekerjaan'} onClose={() => setModal(null)}>
          <FormField label="Kategori Pekerjaan">
            <input
              className={inputClass}
              value={form.kategori || ''}
              onChange={e => setForm(p => ({ ...p, kategori: e.target.value }))}
              placeholder="mis. Petani, PNS, Wiraswasta"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Laki-laki">
              <input
                className={inputClass}
                type="number"
                min={0}
                value={form.jenis_kelamin_l || 0}
                onChange={e => setForm(p => ({ ...p, jenis_kelamin_l: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Perempuan">
              <input
                className={inputClass}
                type="number"
                min={0}
                value={form.jenis_kelamin_p || 0}
                onChange={e => setForm(p => ({ ...p, jenis_kelamin_p: Number(e.target.value) }))}
              />
            </FormField>
          </div>
          <div className="bg-[#046161]/8 border border-[#046161]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total otomatis: <strong className="text-[#046161]">{totalForm.toLocaleString('id-ID')}</strong>
          </div>
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


export default function Admin() {
  const [isAdmin, setIsAdmin] = useState(null);
  const [tab, setTab] = useState('penduduk');
  const [kecamatanList, setKecamatanList] = useState([]);
  const [downloadingPrediksi, setDownloadingPrediksi] = useState(false);
  const [prediksiAlert, setPrediksiAlert] = useState(null);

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

  const unduhPrediksiCsv = async () => {
    setDownloadingPrediksi(true);
    setPrediksiAlert(null);
    try {
      const filename = await downloadCsv(
        urlUnduhPrediksiCSV(6),
        'prediksi_penduduk_cilacap.csv'
      );
      setPrediksiAlert({ type: 'success', msg: `Berhasil mengunduh ${filename}` });
    } catch (e) {
      setPrediksiAlert({ type: 'error', msg: e.message || 'Gagal mengunduh Prediksi CSV' });
    } finally {
      setDownloadingPrediksi(false);
    }
  };

  if (isAdmin === null) return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center gap-2.5 text-sm font-semibold text-[#046161]">
      <Loader2 className="w-5 h-5 animate-spin" />
      Memeriksa sesi...
    </div>
  );
  if (!isAdmin) return <Login onLogin={() => setIsAdmin(true)} />;

  const tabs = [
    { key: 'penduduk',  label: 'Data Penduduk',   icon: Users },
    { key: 'dinamika',  label: 'Dinamika',        icon: TrendingUp },
    { key: 'agama',     label: 'Agama',           icon: Landmark },
    { key: 'usia',      label: 'Demografis Usia', icon: Baby },
    { key: 'pekerjaan', label: 'Pekerjaan',       icon: Briefcase },
  ];

  return (
    <div className="min-h-screen bg-[#F6F9F9] pb-16">
      {/* Header */}
      <div className="bg-batik-teal text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-[#E5D7AE]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-base sm:text-lg leading-tight">Admin Panel</div>
              <div className="text-xs text-teal-100/80">
                Sistem Prediksi Penduduk Kabupaten Cilacap
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E5D7AE] hover:text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Ke Dashboard
            </a>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3.5 py-2 rounded-xl cursor-pointer text-xs font-bold shadow-xs transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
        <Alert {...(prediksiAlert || {})} onClose={() => setPrediksiAlert(null)} />

        {/* Tab nav */}
        <div className="flex gap-2 flex-wrap items-center justify-between bg-white p-2 rounded-2xl border border-[#046161]/20 shadow-xs">
          <div className="flex gap-2 flex-wrap">
            {tabs.map(t => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition ${
                    active
                      ? 'bg-[#046161] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#046161] hover:bg-[#046161]/8'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={unduhPrediksiCsv}
            disabled={downloadingPrediksi}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] bg-[#046161] hover:bg-[#034A4A] disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-xs transition-colors"
          >
            {downloadingPrediksi ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            {downloadingPrediksi ? 'Menghitung & Mengunduh...' : 'Unduh Prediksi CSV'}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-[#046161]/20 p-5 sm:p-6 shadow-xs">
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
