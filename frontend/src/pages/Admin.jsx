import { useState, useEffect } from 'react';
import {
  urlUnduhDataCSV,
  urlUnduhPrediksiCSV,
  urlTemplateDataCSV,
  importDataPendudukCSV,
  evaluasiModel,
  evaluasiSemuaModel,
  hitungUlangEvaluasiCV,
  getStatusEvaluasiCV,
  getAnalisisOutlier,
  getAnalisisAdf,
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
  RefreshCw,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const API = 'http://localhost:5000/api';

const fmt = (n) => (n ?? 0).toLocaleString('id-ID');

async function adminFetch(url, options = {}, onUnauthorized = null) {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (res.status === 401 && onUnauthorized) {
    onUnauthorized();
  }
  return res;
}

async function downloadCsv(url, fallbackFilename, onUnauthorized = null) {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    if (res.status === 401) {
      if (onUnauthorized) onUnauthorized();
      const err = new Error('Sesi admin habis atau belum login. Silakan login kembali.');
      err.status = 401;
      throw err;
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
  'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#2b6cb0]/25 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#2b6cb0]/30 focus:border-[#2b6cb0] transition-colors';

const btnPrimaryClass =
  'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-xs transition-colors';

const btnSecondaryClass =
  'inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[32px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors';

const btnDangerClass =
  'inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[32px] bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors';

function Badge({ children, color = 'blue' }) {
  const colors = {
    blue:  'bg-blue-100 text-blue-700 border-blue-200',
    green: 'bg-blue-100 text-blue-700 border-blue-200',
    red:   'bg-red-100 text-red-700 border-red-200',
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
    success: 'bg-blue-50 text-blue-800 border-blue-200',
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
      <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-4 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-[#2b6cb0]">{title}</h3>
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
          <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#2b6cb0]/10 text-[#2b6cb0] flex items-center justify-center ring-1 ring-[#2b6cb0]/20">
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


function TabDataPenduduk({ kecamatanList, onUnauthorized }) {
  const [data, setData] = useState([]);
  const [filterKec, setFilterKec] = useState('');
  const [expandedKec, setExpandedKec] = useState({});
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
      const r = await adminFetch(`${API}/admin/data-penduduk?${params}`, {}, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      setData(d.data || []);
    } catch { setAlert({ type: 'error', msg: 'Gagal memuat data' }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterKec]);

  const openTambah = () => {
    setForm({ kecamatan_id: '', semester: 1, tahun: new Date().getFullYear(), jumlah_penduduk: '' });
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
      const r = await adminFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), jumlah_penduduk: Number(form.jumlah_penduduk) }),
      }, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await adminFetch(`${API}/admin/data-penduduk/${id}`, { method: 'DELETE' }, onUnauthorized);
    if (r.status === 401) return;
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  const groupedByKec = (() => {
    const map = new Map();
    data.forEach((row) => {
      if (!map.has(row.kecamatan_id)) {
        map.set(row.kecamatan_id, []);
      }
      map.get(row.kecamatan_id).push(row);
    });
    return Array.from(map.entries()).map(([kecId, rows]) => {
      const sorted = [...rows].sort((a, b) => (a.tahun - b.tahun) || (a.semester - b.semester));
      const first = sorted[0];
      const latest = sorted[sorted.length - 1];
      return {
        kecamatan_id: kecId,
        nama: kecNama(kecId),
        rows: sorted,
        rentang: first && latest ? `Sem${first.semester}-${first.tahun} s.d. Sem${latest.semester}-${latest.tahun}` : '-',
        terbaru: latest ? latest.jumlah_penduduk : null,
      };
    });
  })();

  const toggleKec = (kecId) => {
    setExpandedKec((prev) => ({ ...prev, [kecId]: !prev[kecId] }));
  };

  const unduhCsv = async () => {
    setDownloadingCsv(true);
    setAlert(null);
    try {
      const filename = await downloadCsv(
        urlUnduhDataCSV(filterKec || undefined),
        'data_penduduk_cilacap.csv',
        onUnauthorized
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
      await downloadCsv(urlTemplateDataCSV(), 'template_import_data_penduduk.csv', onUnauthorized);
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
      setImportResult({
        type: 'success',
        msg: res.message,
        gagal: res.gagal || [],
        peringatan: res.peringatan || [],
      });
      setAlert({ type: 'success', msg: res.message });
      setImportFile(null);
      load();
    } catch (e) {
      if (e.status === 401 && onUnauthorized) { onUnauthorized(); return; }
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
        <button type="button" className={btnPrimaryClass} onClick={openTambah}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Data
        </button>
        <button
          type="button"
          onClick={unduhCsv}
          disabled={downloadingCsv}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-white hover:bg-[#2b6cb0]/8 disabled:opacity-50 text-[#2b6cb0] border border-[#2b6cb0]/35 px-4 py-2 rounded-xl font-bold text-sm transition-colors"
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
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-white hover:bg-[#2b6cb0]/8 text-[#2b6cb0] border border-[#2b6cb0]/35 px-4 py-2 rounded-xl font-bold text-sm transition-colors"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          Import CSV
        </button>
        <span className="text-xs font-bold text-slate-600 ml-auto">
          {groupedByKec.length} kecamatan · {data.length} baris
        </span>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#2b6cb0]/20 bg-white p-10 text-center text-sm text-slate-500">
          Memuat data penduduk...
        </div>
      ) : groupedByKec.length === 0 ? (
        <div className="rounded-2xl border border-[#2b6cb0]/20 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada data
        </div>
      ) : (
        <div className="space-y-2.5">
          {groupedByKec.map((grp) => {
            const isOpen = Boolean(filterKec) || Boolean(expandedKec[grp.kecamatan_id]);
            return (
              <div
                key={grp.kecamatan_id}
                className="rounded-2xl border border-[#2b6cb0]/20 bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleKec(grp.kecamatan_id)}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#2b6cb0]/5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-extrabold text-sm text-slate-900">{grp.nama}</span>
                    <Badge color="blue">{grp.rows.length} periode</Badge>
                    <span className="text-xs text-slate-500 hidden sm:inline">{grp.rentang}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    {grp.terbaru != null && (
                      <span className="text-xs font-semibold text-slate-600">
                        Terbaru: <strong className="text-slate-900">{fmt(grp.terbaru)}</strong> jiwa
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2b6cb0]">
                      {isOpen ? 'Tutup' : 'Lihat Data'}
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 overflow-x-auto">
                    <table className="w-full border-collapse text-sm tabular-nums">
                      <thead>
                        <tr className="bg-[#2b6cb0] text-white">
                          {['ID', 'Sem', 'Tahun', 'Jumlah Penduduk', 'Aksi'].map((h) => (
                            <th key={h} className="px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {grp.rows.map((row, idx) => (
                          <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
                            <td className="px-3.5 py-2 text-slate-500">{row.id}</td>
                            <td className="px-3.5 py-2 text-slate-700">{row.semester}</td>
                            <td className="px-3.5 py-2 text-slate-700">{row.tahun}</td>
                            <td className="px-3.5 py-2 font-bold text-slate-900">{fmt(row.jumlah_penduduk)}</td>
                            <td className="px-3.5 py-2">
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
                )}
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <Modal title={modal === 'tambah' ? 'Tambah Data Penduduk' : 'Edit Data Penduduk'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} disabled={modal !== 'tambah'} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="flex justify-end gap-2.5 mt-6">
            <button className={btnSecondaryClass} onClick={() => setModal(null)}>Batal</button>
            <button className={btnPrimaryClass} onClick={simpan}>Simpan</button>
          </div>
        </Modal>
      )}

      {importModal && (
        <Modal title="Import Data Penduduk (CSV)" onClose={() => setImportModal(false)}>
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#2b6cb0]/20 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#2b6cb0]">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>1. Unduh Template Import</span>
                </div>
                <button
                  type="button"
                  onClick={unduhTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white text-xs font-bold transition-colors"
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
                Kolom wajib: <strong>Kecamatan, Semester, Tahun, Jumlah Penduduk</strong>. Mendukung pemisah koma (<code>,</code>) maupun titik koma (<code>;</code>) dari Excel. Data dengan kecamatan, semester, dan tahun yang sama akan diperbarui otomatis.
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
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#2b6cb0]/10 file:text-[#2b6cb0] hover:file:bg-[#2b6cb0]/20 border border-[#2b6cb0]/25 rounded-xl p-2 bg-[#F8FAFC]"
              />
            </FormField>

            {importResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs space-y-1.5 ${
                  importResult.type === 'success'
                    ? 'bg-blue-50 border-blue-200 text-blue-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="font-bold">{importResult.msg}</div>
                {importResult.peringatan && importResult.peringatan.length > 0 && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 space-y-0.5 text-[11px]">
                    <div className="font-bold">Peringatan kualitas data:</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {importResult.peringatan.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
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


function TabDinamika({ kecamatanList, onUnauthorized }) {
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
      const r = await adminFetch(`${API}/admin/dinamika${params}`, {}, onUnauthorized);
      if (r.status === 401) return;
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
      const r = await adminFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id) }),
      }, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await adminFetch(`${API}/admin/dinamika/${id}`, { method: 'DELETE' }, onUnauthorized);
    if (r.status === 401) return;
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  const groupedByKec = (() => {
    const map = new Map();
    data.forEach((row) => {
      if (!map.has(row.kecamatan_id)) {
        map.set(row.kecamatan_id, []);
      }
      map.get(row.kecamatan_id).push(row);
    });
    return Array.from(map.entries()).map(([kecId, rows]) => {
      const sorted = [...rows].sort((a, b) => (a.tahun - b.tahun) || (a.semester - b.semester));
      const first = sorted[0];
      const latest = sorted[sorted.length - 1];
      return {
        kecamatan_id: kecId,
        nama: kecNama(kecId),
        rows: sorted,
        rentang: first && latest ? `Sem${first.semester}-${first.tahun} s.d. Sem${latest.semester}-${latest.tahun}` : '-',
        terbaru: latest ? latest.jumlah_penduduk : null,
      };
    });
  })();

  const toggleKec = (kecId) => {
    setExpandedKec((prev) => ({ ...prev, [kecId]: !prev[kecId] }));
  };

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

      <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#2b6cb0] text-white">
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
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 text-slate-500">{row.id}</td>
                <td className="px-3.5 py-2.5 font-medium text-slate-800">{kecNama(row.kecamatan_id)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{row.tahun}</td>
                <td className="px-3.5 py-2.5 text-blue-600 font-medium">{fmt(row.kelahiran)}</td>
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
            <select className={inputClass} value={form.kecamatan_id} disabled={modal !== 'tambah'} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <FormField label="Tahun">
            <input className={inputClass} type="number" value={form.tahun} onChange={e => setForm(p => ({ ...p, tahun: Number(e.target.value) }))} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="bg-[#2b6cb0]/8 border border-[#2b6cb0]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Pertumbuhan alami: <strong className="text-[#2b6cb0]">{((form.kelahiran || 0) - (form.kematian || 0)).toLocaleString('id-ID')}</strong> &nbsp;|&nbsp;
            Migrasi neto: <strong className="text-[#2b6cb0]">{((form.migrasi_masuk || 0) - (form.migrasi_keluar || 0)).toLocaleString('id-ID')}</strong>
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


function TabAgama({ kecamatanList, onUnauthorized }) {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const agamaFields = ['islam', 'kristen', 'katolik', 'hindu', 'budha', 'khonghucu', 'kepercayaan'];

  const load = async () => {
    setLoading(true);
    try {
      const r = await adminFetch(`${API}/admin/agama`, {}, onUnauthorized);
      if (r.status === 401) return;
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
      const r = await adminFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), total: totalForm }),
      }, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await adminFetch(`${API}/admin/agama/${id}`, { method: 'DELETE' }, onUnauthorized);
    if (r.status === 401) return;
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  const groupedByKec = (() => {
    const map = new Map();
    data.forEach((row) => {
      if (!map.has(row.kecamatan_id)) {
        map.set(row.kecamatan_id, []);
      }
      map.get(row.kecamatan_id).push(row);
    });
    return Array.from(map.entries()).map(([kecId, rows]) => {
      const sorted = [...rows].sort((a, b) => (a.tahun - b.tahun) || (a.semester - b.semester));
      const first = sorted[0];
      const latest = sorted[sorted.length - 1];
      return {
        kecamatan_id: kecId,
        nama: kecNama(kecId),
        rows: sorted,
        rentang: first && latest ? `Sem${first.semester}-${first.tahun} s.d. Sem${latest.semester}-${latest.tahun}` : '-',
        terbaru: latest ? latest.jumlah_penduduk : null,
      };
    });
  })();

  const toggleKec = (kecId) => {
    setExpandedKec((prev) => ({ ...prev, [kecId]: !prev[kecId] }));
  };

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

      <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#2b6cb0] text-white">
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
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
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
            <select className={inputClass} value={form.kecamatan_id} disabled={modal !== 'tambah'} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="bg-[#2b6cb0]/8 border border-[#2b6cb0]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total otomatis: <strong className="text-[#2b6cb0]">{totalForm.toLocaleString('id-ID')}</strong>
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


function TabUsia({ kecamatanList, onUnauthorized }) {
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
      const r = await adminFetch(`${API}/admin/usia`, {}, onUnauthorized);
      if (r.status === 401) return;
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
      const r = await adminFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, kecamatan_id: Number(form.kecamatan_id), total: totalUsia }),
      }, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await adminFetch(`${API}/admin/usia/${id}`, { method: 'DELETE' }, onUnauthorized);
    if (r.status === 401) return;
    const d = await r.json();
    if (r.ok) { setAlert({ type: 'success', msg: d.message }); load(); }
    else setAlert({ type: 'error', msg: d.error });
  };

  const kecNama = (id) => kecamatanList.find(k => k.id === id)?.nama_kecamatan || id;

  const groupedByKec = (() => {
    const map = new Map();
    data.forEach((row) => {
      if (!map.has(row.kecamatan_id)) {
        map.set(row.kecamatan_id, []);
      }
      map.get(row.kecamatan_id).push(row);
    });
    return Array.from(map.entries()).map(([kecId, rows]) => {
      const sorted = [...rows].sort((a, b) => (a.tahun - b.tahun) || (a.semester - b.semester));
      const first = sorted[0];
      const latest = sorted[sorted.length - 1];
      return {
        kecamatan_id: kecId,
        nama: kecNama(kecId),
        rows: sorted,
        rentang: first && latest ? `Sem${first.semester}-${first.tahun} s.d. Sem${latest.semester}-${latest.tahun}` : '-',
        terbaru: latest ? latest.jumlah_penduduk : null,
      };
    });
  })();

  const toggleKec = (kecId) => {
    setExpandedKec((prev) => ({ ...prev, [kecId]: !prev[kecId] }));
  };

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

      <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#2b6cb0] text-white">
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
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{kecNama(row.kecamatan_id)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_muda)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_produktif)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.usia_lansia)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.laki_laki)}</td>
                <td className="px-3.5 py-2.5 text-slate-700">{fmt(row.perempuan)}</td>
                <td className="px-3.5 py-2.5 font-bold text-slate-900">{fmt(row.total)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      className={btnSecondaryClass}
                      onClick={() => {
                        setForm({
                          ...row,
                          jenis_kelamin_l: row.laki_laki ?? row.jenis_kelamin_l ?? 0,
                          jenis_kelamin_p: row.perempuan ?? row.jenis_kelamin_p ?? 0,
                        });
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
        <Modal title={modal === 'tambah' ? 'Tambah Data Demografis Usia' : 'Edit Data Demografis Usia'} onClose={() => setModal(null)}>
          <FormField label="Kecamatan">
            <select className={inputClass} value={form.kecamatan_id} disabled={modal !== 'tambah'} onChange={e => setForm(p => ({ ...p, kecamatan_id: e.target.value }))}>
              <option value="">Pilih kecamatan</option>
              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.nama_kecamatan}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="bg-[#2b6cb0]/8 border border-[#2b6cb0]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total usia: <strong className="text-[#2b6cb0]">{totalUsia.toLocaleString('id-ID')}</strong>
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
function TabPekerjaan({ onUnauthorized }) {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await adminFetch(`${API}/admin/pekerjaan`, {}, onUnauthorized);
      if (r.status === 401) return;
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
      const r = await adminFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, total: totalForm }),
      }, onUnauthorized);
      if (r.status === 401) return;
      const d = await r.json();
      if (r.ok) { setAlert({ type: 'success', msg: d.message }); setModal(null); load(); }
      else setAlert({ type: 'error', msg: d.error });
    } catch { setAlert({ type: 'error', msg: 'Terjadi kesalahan' }); }
  };

  const hapus = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    const r = await adminFetch(`${API}/admin/pekerjaan/${id}`, { method: 'DELETE' }, onUnauthorized);
    if (r.status === 401) return;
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

      <div className="overflow-x-auto rounded-2xl border border-[#2b6cb0]/20">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#2b6cb0] text-white">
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
              <tr key={row.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'} hover:bg-[#2b6cb0]/5 transition-colors`}>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="bg-[#2b6cb0]/8 border border-[#2b6cb0]/15 px-4 py-2.5 rounded-xl text-xs text-slate-700 mt-1">
            Total otomatis: <strong className="text-[#2b6cb0]">{totalForm.toLocaleString('id-ID')}</strong>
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


function BoxplotOutlierChart({ items }) {
  if (!items || items.length === 0) return null;
  const allVals = [];
  items.forEach(it => {
    allVals.push(it.whisker_low, it.whisker_high, it.q1, it.q3);
    (it.outliers || []).forEach(o => allVals.push(o.nilai));
  });
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const pad = Math.max((maxVal - minVal) * 0.08, 100);
  const yMin = minVal - pad;
  const yMax = maxVal + pad;

  const width = 960;
  const height = 360;
  const margin = { top: 20, right: 20, bottom: 105, left: 78 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;

  const yScale = (v) => margin.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const stepX = plotW / items.length;
  const boxW = Math.min(18, stepX * 0.55);

  const yTicks = Array.from({ length: 6 }, (_, i) => yMin + ((yMax - yMin) * i) / 5);

  return (
    <div className="rounded-xl border border-[#2b6cb0]/20 bg-[#F8FAFC] p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-slate-900">
          Boxplot Selisih Penduduk Antar Semester per Kecamatan (Aturan IQR 1,5x)
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-2.5 bg-[#2b6cb0]/30 border border-[#2b6cb0] inline-block" /> Kotak Q1–Q3
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Titik merah = Outlier
          </span>
        </div>
      </div>

      <div
        className="overflow-x-auto"
        role="img"
        aria-label="Boxplot selisih penduduk antar semester untuk 24 kecamatan Kabupaten Cilacap dengan titik merah menandai outlier berdasarkan aturan IQR 1,5x."
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[760px] h-auto">
          {/* Grid horizontal & Y ticks */}
          {yTicks.map((t, idx) => {
            const y = yScale(t);
            return (
              <g key={idx}>
                <line x1={margin.left} x2={width - margin.right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                <text x={margin.left - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#475569">
                  {Math.round(t).toLocaleString('id-ID')}
                </text>
              </g>
            );
          })}

          {/* Garis y=0 jika masuk rentang */}
          {yMin < 0 && yMax > 0 && (
            <line x1={margin.left} x2={width - margin.right} y1={yScale(0)} y2={yScale(0)} stroke="#94a3b8" strokeWidth="1" />
          )}

          {/* Axis Y & X */}
          <line x1={margin.left} x2={margin.left} y1={margin.top} y2={height - margin.bottom} stroke="#64748b" />
          <line x1={margin.left} x2={width - margin.right} y1={height - margin.bottom} y2={height - margin.bottom} stroke="#64748b" />

          {/* Label sumbu Y */}
          <text
            x={16}
            y={margin.top + plotH / 2}
            transform={`rotate(-90, 16, ${margin.top + plotH / 2})`}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#334155"
          >
            Selisih penduduk antar semester (jiwa)
          </text>

          {/* Label sumbu X */}
          <text
            x={margin.left + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#334155"
          >
            Kecamatan
          </text>

          {/* Boxplot per kecamatan */}
          {items.map((it, idx) => {
            const cx = margin.left + stepX * idx + stepX / 2;
            const yQ1 = yScale(it.q1);
            const yQ3 = yScale(it.q3);
            const yMed = yScale(it.median);
            const yWLow = yScale(it.whisker_low);
            const yWHigh = yScale(it.whisker_high);
            const boxTop = Math.min(yQ1, yQ3);
            const boxH = Math.max(2, Math.abs(yQ1 - yQ3));

            return (
              <g key={it.kecamatan_id}>
                {/* Whisker line */}
                <line x1={cx} x2={cx} y1={yWHigh} y2={yWLow} stroke="#2b6cb0" strokeWidth="1.3" />
                <line x1={cx - boxW * 0.35} x2={cx + boxW * 0.35} y1={yWHigh} y2={yWHigh} stroke="#2b6cb0" strokeWidth="1.3" />
                <line x1={cx - boxW * 0.35} x2={cx + boxW * 0.35} y1={yWLow} y2={yWLow} stroke="#2b6cb0" strokeWidth="1.3" />

                {/* Box Q1-Q3 */}
                <rect
                  x={cx - boxW / 2}
                  y={boxTop}
                  width={boxW}
                  height={boxH}
                  fill="#2b6cb0"
                  fillOpacity="0.24"
                  stroke="#2b6cb0"
                  strokeWidth="1.4"
                  rx="2"
                />

                {/* Median */}
                <line x1={cx - boxW / 2} x2={cx + boxW / 2} y1={yMed} y2={yMed} stroke="#0f172a" strokeWidth="2" />

                {/* Titik merah outlier */}
                {(it.outliers || []).map((o, oi) => (
                  <circle key={oi} cx={cx} cy={yScale(o.nilai)} r="3.6" fill="#dc2626" stroke="#ffffff" strokeWidth="1">
                    <title>{`${it.kecamatan} (${o.periode}): ${o.nilai > 0 ? '+' : ''}${o.nilai.toLocaleString('id-ID')} jiwa`}</title>
                  </circle>
                ))}

                {/* Label kecamatan */}
                <text
                  x={cx}
                  y={height - margin.bottom + 10}
                  transform={`rotate(-48, ${cx}, ${height - margin.bottom + 10})`}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#334155"
                >
                  {it.kecamatan}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="text-[11px] text-slate-600">
        Sumbu X menunjukkan nama 24 kecamatan di Kabupaten Cilacap; sumbu Y menunjukkan selisih jumlah penduduk antar semester (jiwa). Titik merah menandai nilai outlier di luar batas Q1 - 1,5xIQR hingga Q3 + 1,5xIQR (data hanya ditandai, tidak dihapus).
      </p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB 6: EVALUASI MODEL (TIME SERIES CROSS-VALIDATION), ADF, & OUTLIER
// ═══════════════════════════════════════════════════════════════════════════════
function TabEvaluasiCV({ onUnauthorized }) {
  const [subTab, setSubTab] = useState('cv');
  const [filterKecId, setFilterKecId] = useState('');
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, terhitung: 0, belum_dihitung_total: 0 });
  const [loading, setLoading] = useState(true);
  const [jobStatus, setJobStatus] = useState(null);
  const [starting, setStarting] = useState(false);
  const [alert, setAlert] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [adfData, setAdfData] = useState(null);
  const [loadingAdf, setLoadingAdf] = useState(false);
  const [outlierData, setOutlierData] = useState(null);
  const [loadingOutlier, setLoadingOutlier] = useState(false);

  const handleAuthErr = (e) => {
    if (e?.status === 401 && onUnauthorized) {
      onUnauthorized();
      return true;
    }
    return false;
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await evaluasiSemuaModel();
      setRows(res.data || []);
      setMeta({
        total: res.total || 0,
        terhitung: res.terhitung || 0,
        belum_dihitung_total: res.belum_dihitung_total || 0,
      });
    } catch (e) {
      if (handleAuthErr(e)) return;
      setAlert({ type: 'error', msg: e.message || 'Gagal memuat evaluasi CV' });
    } finally {
      setLoading(false);
    }
  };

  const loadStatus = async () => {
    try {
      const res = await getStatusEvaluasiCV();
      setJobStatus(res.status || null);
      return res.status || null;
    } catch (e) {
      handleAuthErr(e);
      return null;
    }
  };

  const loadAdf = async () => {
    setLoadingAdf(true);
    try {
      const res = await getAnalisisAdf();
      setAdfData(res);
    } catch (e) {
      if (handleAuthErr(e)) return;
      setAlert({ type: 'error', msg: e.message || 'Gagal memuat uji ADF' });
    } finally {
      setLoadingAdf(false);
    }
  };

  const loadOutlier = async () => {
    setLoadingOutlier(true);
    try {
      const res = await getAnalisisOutlier();
      setOutlierData(res);
    } catch (e) {
      if (handleAuthErr(e)) return;
      setAlert({ type: 'error', msg: e.message || 'Gagal memuat analisis outlier' });
    } finally {
      setLoadingOutlier(false);
    }
  };

  useEffect(() => {
    loadData();
    loadStatus();
  }, []);

  useEffect(() => {
    if (subTab === 'adf' && !adfData && !loadingAdf) loadAdf();
    if (subTab === 'outlier' && !outlierData && !loadingOutlier) loadOutlier();
  }, [subTab]);

  useEffect(() => {
    if (!jobStatus?.running) return undefined;
    const id = setInterval(async () => {
      const st = await loadStatus();
      if (st && !st.running) {
        loadData();
      }
    }, 2500);
    return () => clearInterval(id);
  }, [jobStatus?.running]);

  const handleHitungUlang = async (kecamatanId = null) => {
    setStarting(true);
    setAlert(null);
    try {
      const res = await hitungUlangEvaluasiCV(kecamatanId);
      setJobStatus(res.status || null);
      setAlert({
        type: 'success',
        msg: res.queued
          ? (res.message || 'Permintaan hitung ulang dimasukkan ke antrean.')
          : (res.message || 'Hitung ulang evaluasi CV dimulai.'),
      });
    } catch (e) {
      if (handleAuthErr(e)) return;
      setAlert({ type: 'error', msg: e.message || 'Gagal memulai hitung ulang evaluasi.' });
    } finally {
      setStarting(false);
    }
  };

  const openDetail = async (kecamatanId) => {
    setLoadingDetail(true);
    setDetail({ loading: true });
    try {
      const res = await evaluasiModel(kecamatanId);
      setDetail(res);
      loadData();
    } catch (e) {
      setDetail(null);
      if (handleAuthErr(e)) return;
      setAlert({ type: 'error', msg: e.message || 'Gagal memuat detail fold evaluasi.' });
    } finally {
      setLoadingDetail(false);
    }
  };

  const cachedRows = rows.filter(r => !r.belum_dihitung && r.evaluasi);
  const avgArima = cachedRows.length
    ? (cachedRows.reduce((s, r) => s + r.evaluasi.ARIMA.MAPE, 0) / cachedRows.length).toFixed(4)
    : null;
  const avgDes = cachedRows.length
    ? (cachedRows.reduce((s, r) => s + r.evaluasi.DES.MAPE, 0) / cachedRows.length).toFixed(4)
    : null;

  return (
    <div className="space-y-5">
      <Alert {...(alert || {})} onClose={() => setAlert(null)} />

      {/* Sub-tab Evaluasi & Analisis (KF-A-11 & KF-A-12) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
          {[
            { key: 'cv', label: 'MAPE per Fold (tsCV)' },
            { key: 'adf', label: 'Uji Stasioneritas (ADF)' },
            { key: 'outlier', label: 'Outlier (IQR 1,5x) & Boxplot' },
          ].map(st => (
            <button
              key={st.key}
              type="button"
              onClick={() => setSubTab(st.key)}
              className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                subTab === st.key
                  ? 'bg-[#2b6cb0] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#2b6cb0]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {subTab === 'cv' && (
          <button
            type="button"
            onClick={() => handleHitungUlang(null)}
            disabled={starting}
            className="inline-flex items-center gap-1.5 bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${(starting || jobStatus?.running) ? 'animate-spin' : ''}`} />
            {jobStatus?.running
              ? (jobStatus.queued
                ? `Antrean aktif (${jobStatus.selesai}/${jobStatus.total})...`
                : `Menghitung (${jobStatus.selesai}/${jobStatus.total}) — Klik untuk antrekan`)
              : 'Hitung ulang evaluasi'}
          </button>
        )}
      </div>

      {/* SUB-TAB 1: MAPE PER FOLD & RATA-RATA tsCV */}
      {subTab === 'cv' && (() => {
        const selectedRow = filterKecId
          ? rows.find((r) => String(r.kecamatan_id) === String(filterKecId))
          : null;

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-800">
                  Evaluasi Model — Time Series Cross-Validation (Expanding Window)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Horizon uji H = 4 semester, data latih awal 10 periode (model final tetap dilatih pada seluruh data dengan n_forecast = 6). Tersedia di cache:{' '}
                  <strong>{meta.terhitung}/{meta.total}</strong> kecamatan
                  {meta.belum_dihitung_total > 0 && ` (${meta.belum_dihitung_total} belum dihitung)`}.
                  {avgArima && avgDes && (
                    <>
                      {' '}Rata-rata MAPE tsCV: <strong>ARIMA {avgArima}%</strong> | <strong>DES {avgDes}%</strong>.
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter kecamatan evaluasi CV"
                  className={`${inputClass} !w-52 !py-2 !text-xs`}
                  value={filterKecId}
                  onChange={(e) => setFilterKecId(e.target.value)}
                >
                  <option value="">Semua Kecamatan (24)</option>
                  {rows.map((r) => (
                    <option key={r.kecamatan_id} value={r.kecamatan_id}>
                      {r.nama_kecamatan}
                    </option>
                  ))}
                </select>
                {filterKecId && (
                  <button
                    type="button"
                    onClick={() => setFilterKecId('')}
                    className={btnSecondaryClass}
                  >
                    Semua
                  </button>
                )}
              </div>
            </div>

            {jobStatus?.running && (
              <div className="px-4 py-3 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  Sedang memproses <strong>{jobStatus.sedang_diproses || '...'}</strong> ({jobStatus.selesai}/{jobStatus.total} selesai)
                  {jobStatus.queued && (
                    <span className="ml-2 font-bold text-amber-800">
                      • Permintaan berikutnya dalam antrean ({jobStatus.antrean === 'semua' ? 'semua kecamatan' : `${jobStatus.antrean} kecamatan`})
                    </span>
                  )}
                </span>
                <span className="font-bold">
                  {jobStatus.total > 0 ? Math.round((jobStatus.selesai / jobStatus.total) * 100) : 0}%
                </span>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-[#2b6cb0]" /> Memuat hasil evaluasi tsCV...
              </div>
            ) : selectedRow ? (
              <div className="space-y-4">
                {selectedRow.belum_dihitung ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-6 text-center space-y-3">
                    <p className="text-sm text-slate-700">
                      Evaluasi tsCV untuk <strong>{selectedRow.nama_kecamatan}</strong> belum tersedia di cache.
                    </p>
                    <button
                      type="button"
                      onClick={() => openDetail(selectedRow.kecamatan_id)}
                      className={btnPrimaryClass}
                    >
                      Hitung Evaluasi {selectedRow.nama_kecamatan}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                      <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200">
                        <div className="font-bold text-[#2b6cb0] mb-1">Rata-rata ARIMA ({selectedRow.jumlah_fold} fold)</div>
                        <div className="text-lg font-extrabold text-slate-900">MAPE {selectedRow.evaluasi.ARIMA.MAPE}%</div>
                        <div className="text-slate-600 mt-0.5">
                          MAE: <strong>{selectedRow.evaluasi.ARIMA.MAE}</strong> jiwa · RMSE: <strong>{selectedRow.evaluasi.ARIMA.RMSE}</strong> jiwa
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="font-bold text-slate-700 mb-1">Rata-rata DES ({selectedRow.jumlah_fold} fold)</div>
                        <div className="text-lg font-extrabold text-slate-900">MAPE {selectedRow.evaluasi.DES.MAPE}%</div>
                        <div className="text-slate-600 mt-0.5">
                          MAE: <strong>{selectedRow.evaluasi.DES.MAE}</strong> jiwa · RMSE: <strong>{selectedRow.evaluasi.DES.RMSE}</strong> jiwa
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-white border border-blue-200 flex flex-col justify-between">
                        <div className="font-bold text-slate-600">Model Terpilih — {selectedRow.nama_kecamatan}</div>
                        <div className="mt-1">
                          <Badge color="blue">{selectedRow.model_terbaik}</Badge>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Jumlah data: {selectedRow.jumlah_data} semester
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-blue-200/80">
                      <table className="w-full text-xs border-collapse tabular-nums">
                        <thead>
                          <tr className="bg-[#2b6cb0] text-white">
                            <th className="px-3 py-2.5 text-left font-bold">Fold</th>
                            <th className="px-3 py-2.5 text-center font-bold">Latih</th>
                            <th className="px-3 py-2.5 text-left font-bold">Orde ARIMA</th>
                            <th className="px-3 py-2.5 text-right font-bold">MAE ARIMA</th>
                            <th className="px-3 py-2.5 text-right font-bold">RMSE ARIMA</th>
                            <th className="px-3 py-2.5 text-right font-bold">MAPE ARIMA</th>
                            <th className="px-3 py-2.5 text-left font-bold">DES (α, β)</th>
                            <th className="px-3 py-2.5 text-right font-bold">MAE DES</th>
                            <th className="px-3 py-2.5 text-right font-bold">RMSE DES</th>
                            <th className="px-3 py-2.5 text-right font-bold">MAPE DES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(selectedRow.per_fold || []).map((f, idx) => (
                            <tr key={f.fold} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                              <td className="px-3 py-2 font-bold text-slate-800">Fold {f.fold}</td>
                              <td className="px-3 py-2 text-center text-slate-600">{f.n_latih}</td>
                              <td className="px-3 py-2 text-slate-700">{f.orde_arima}</td>
                              <td className="px-3 py-2 text-right text-slate-700">{f.ARIMA.MAE}</td>
                              <td className="px-3 py-2 text-right text-slate-700">{f.ARIMA.RMSE}</td>
                              <td className="px-3 py-2 text-right font-bold text-[#2b6cb0]">{f.ARIMA.MAPE}%</td>
                              <td className="px-3 py-2 text-slate-700">({f.alpha}, {f.beta})</td>
                              <td className="px-3 py-2 text-right text-slate-700">{f.DES.MAE}</td>
                              <td className="px-3 py-2 text-right text-slate-700">{f.DES.RMSE}</td>
                              <td className="px-3 py-2 text-right font-bold text-slate-800">{f.DES.MAPE}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#2b6cb0]/20">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#2b6cb0]/10 text-[#2b6cb0]">
                      <th className="px-3 py-2.5 text-left font-extrabold uppercase">Kecamatan</th>
                      <th className="px-3 py-2.5 text-center font-extrabold uppercase">Fold</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">MAE ARIMA</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">RMSE ARIMA</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">MAPE ARIMA</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">MAE DES</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">RMSE DES</th>
                      <th className="px-3 py-2.5 text-right font-extrabold uppercase">MAPE DES</th>
                      <th className="px-3 py-2.5 text-center font-extrabold uppercase">Terbaik</th>
                      <th className="px-3 py-2.5 text-left font-extrabold uppercase">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                      <tr key={row.kecamatan_id} className="hover:bg-[#2b6cb0]/[0.03] transition">
                        <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">{row.nama_kecamatan}</td>
                        <td className="px-3 py-2 text-center text-slate-600 whitespace-nowrap">
                          {row.belum_dihitung ? <Badge color="gray">Belum dihitung</Badge> : `${row.jumlah_fold} fold`}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {row.belum_dihitung ? '-' : row.evaluasi.ARIMA.MAE}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {row.belum_dihitung ? '-' : row.evaluasi.ARIMA.RMSE}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#2b6cb0]">
                          {row.belum_dihitung ? '-' : `${row.evaluasi.ARIMA.MAPE}%`}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {row.belum_dihitung ? '-' : row.evaluasi.DES.MAE}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {row.belum_dihitung ? '-' : row.evaluasi.DES.RMSE}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-slate-800">
                          {row.belum_dihitung ? '-' : `${row.evaluasi.DES.MAPE}%`}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {row.belum_dihitung ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <Badge color={row.model_terbaik === 'ARIMA' ? 'blue' : 'gray'}>
                              {row.model_terbaik}
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => (row.belum_dihitung ? openDetail(row.kecamatan_id) : setFilterKecId(String(row.kecamatan_id)))}
                            className="bg-blue-50 hover:bg-blue-100 text-[#2b6cb0] border border-blue-200 px-2.5 py-1 rounded-lg text-[11px] font-bold transition whitespace-nowrap"
                          >
                            {row.belum_dihitung ? 'Hitung' : 'Per Fold'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* SUB-TAB 2: UJI ADF (d=0 & d=1) */}
      {subTab === 'adf' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">
              Uji Stasioneritas Augmented Dickey-Fuller (ADF) — d=0 dan d=1
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {adfData?.catatan || 'Parameter differencing d=1 dikunci pada model ARIMA; kecamatan yang pada d=1 masih berstatus "Tidak" tetap dimodelkan.'}
              {adfData && (
                <>
                  {' '}Stasioner (p ≤ 0,05): <strong>d=0: {adfData.stasioner_d0_total}/{adfData.total}</strong> |{' '}
                  <strong>d=1: {adfData.stasioner_d1_total}/{adfData.total}</strong> kecamatan.
                </>
              )}
            </p>
          </div>

          {loadingAdf ? (
            <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#2b6cb0]" /> Menjalankan uji ADF 24 kecamatan...
            </div>
          ) : adfData ? (
            <div className="overflow-x-auto rounded-xl border border-[#2b6cb0]/15">
              <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#2b6cb0]/8 text-[#2b6cb0]">
                    <th className="px-3.5 py-2.5 text-left font-extrabold uppercase text-xs">Kecamatan</th>
                    <th className="px-3.5 py-2.5 text-right font-extrabold uppercase text-xs">Statistik ADF (d=0)</th>
                    <th className="px-3.5 py-2.5 text-right font-extrabold uppercase text-xs">p-value (d=0)</th>
                    <th className="px-3.5 py-2.5 text-center font-extrabold uppercase text-xs">Stasioner d=0</th>
                    <th className="px-3.5 py-2.5 text-right font-extrabold uppercase text-xs">Statistik ADF (d=1)</th>
                    <th className="px-3.5 py-2.5 text-right font-extrabold uppercase text-xs">p-value (d=1)</th>
                    <th className="px-3.5 py-2.5 text-center font-extrabold uppercase text-xs">Stasioner d=1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adfData.data.map(row => (
                    <tr key={row.kecamatan_id} className="hover:bg-[#2b6cb0]/[0.03]">
                      <td className="px-3.5 py-2 font-semibold text-slate-800">{row.nama_kecamatan}</td>
                      <td className="px-3.5 py-2 text-right text-slate-700">{row.statistik_d0.toFixed(4)}</td>
                      <td className="px-3.5 py-2 text-right text-slate-700">{row.pvalue_d0.toFixed(4)}</td>
                      <td className="px-3.5 py-2 text-center">
                        <Badge color={row.stasioner_d0 ? 'green' : 'gray'}>{row.stasioner_d0 ? 'Ya' : 'Tidak'}</Badge>
                      </td>
                      <td className="px-3.5 py-2 text-right text-slate-700">{row.statistik_d1.toFixed(4)}</td>
                      <td className="px-3.5 py-2 text-right font-bold text-slate-900">{row.pvalue_d1.toFixed(4)}</td>
                      <td className="px-3.5 py-2 text-center">
                        <Badge color={row.stasioner_d1 ? 'green' : 'red'}>{row.stasioner_d1 ? 'Ya' : 'Tidak'}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}

      {/* SUB-TAB 3: DETEKSI OUTLIER (IQR 1,5x) & BOXPLOT */}
      {subTab === 'outlier' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">
              Deteksi Outlier (Aturan IQR 1,5x) — Selisih Antar Semester &amp; Level
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Batas bawah = Q1 - 1,5×IQR, batas atas = Q3 + 1,5×IQR. Outlier hanya ditandai untuk analisis kualitas data dan <strong>tidak dihapus</strong> dari pemodelan.
            </p>
          </div>

          {loadingOutlier ? (
            <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#2b6cb0]" /> Mendeteksi outlier IQR...
            </div>
          ) : outlierData ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-amber-800 font-semibold">Outlier Selisih Deret Total</div>
                  <div className="text-xl font-extrabold text-amber-950 mt-0.5">{outlierData.ringkasan.total_selisih} titik</div>
                </div>
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                  <div className="text-red-800 font-semibold">Outlier Selisih per Kecamatan</div>
                  <div className="text-xl font-extrabold text-red-950 mt-0.5">
                    {outlierData.ringkasan.kecamatan_selisih} titik ({outlierData.ringkasan.jumlah_kecamatan_selisih} kec.)
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200">
                  <div className="text-slate-700 font-semibold">Outlier Level Jumlah Penduduk</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-0.5">{outlierData.ringkasan.kecamatan_level} titik</div>
                </div>
              </div>

              <BoxplotOutlierChart items={outlierData.boxplot_per_kecamatan} />

              <div className="overflow-x-auto rounded-xl border border-[#2b6cb0]/15">
                <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#2b6cb0]/8 text-[#2b6cb0]">
                      {['Kecamatan', 'Periode', 'Jenis', 'Nilai (jiwa)', 'Batas Bawah', 'Batas Atas'].map(h => (
                        <th key={h} className="px-3.5 py-2.5 text-left font-extrabold uppercase text-xs">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {outlierData.outliers.map((o, idx) => (
                      <tr key={`${o.kecamatan}-${o.periode}-${o.jenis}-${idx}`} className="hover:bg-[#2b6cb0]/[0.03]">
                        <td className="px-3.5 py-2 font-semibold text-slate-800">{o.kecamatan}</td>
                        <td className="px-3.5 py-2 text-slate-700">{o.periode}</td>
                        <td className="px-3.5 py-2">
                          <Badge color={o.jenis === 'level' ? 'blue' : 'red'}>
                            {o.jenis === 'selisih_total' ? 'Selisih Total' : o.jenis === 'selisih' ? 'Selisih' : 'Level'}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2 font-bold text-slate-900">
                          {o.jenis !== 'level' && o.nilai > 0 ? '+' : ''}{o.nilai.toLocaleString('id-ID')}
                        </td>
                        <td className="px-3.5 py-2 text-slate-600">{o.batas_bawah.toLocaleString('id-ID')}</td>
                        <td className="px-3.5 py-2 text-slate-600">{o.batas_atas.toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      )}

      {detail && (
        <Modal
          title={detail.loading ? 'Memuat Evaluasi CV...' : `Detail Time Series Cross-Validation (${detail.jumlah_fold} fold) — ${detail.kecamatan}`}
          onClose={() => !loadingDetail && setDetail(null)}
        >
          {detail.loading ? (
            <div className="flex items-center justify-center py-8 text-slate-500 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#2b6cb0]" /> Menghitung evaluasi CV...
            </div>
          ) : (
            <div className="space-y-4">
              <div className="text-xs text-slate-600">
                Jumlah data: <strong>{detail.jumlah_data} periode</strong> |{' '}
                Evaluasi: <strong>Time Series Cross-Validation ({detail.jumlah_fold} fold)</strong> |{' '}
                Model terbaik: <strong>{detail.model_terbaik}</strong>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">Rata-rata ARIMA</div>
                  <div>MAPE: <strong>{detail.evaluasi.ARIMA.MAPE}%</strong></div>
                  <div>MAE: {detail.evaluasi.ARIMA.MAE} | RMSE: {detail.evaluasi.ARIMA.RMSE}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">Rata-rata DES</div>
                  <div>MAPE: <strong>{detail.evaluasi.DES.MAPE}%</strong></div>
                  <div>MAE: {detail.evaluasi.DES.MAE} | RMSE: {detail.evaluasi.DES.RMSE}</div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="px-2.5 py-2 text-left">Fold</th>
                      <th className="px-2.5 py-2 text-left">Latih</th>
                      <th className="px-2.5 py-2 text-left">Orde ARIMA</th>
                      <th className="px-2.5 py-2 text-left">MAPE ARIMA</th>
                      <th className="px-2.5 py-2 text-left">DES (α, β)</th>
                      <th className="px-2.5 py-2 text-left">MAPE DES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail.per_fold || []).map(f => (
                      <tr key={f.fold}>
                        <td className="px-2.5 py-1.5 font-semibold">{f.fold}</td>
                        <td className="px-2.5 py-1.5">{f.n_latih}</td>
                        <td className="px-2.5 py-1.5">{f.orde_arima}</td>
                        <td className="px-2.5 py-1.5 font-bold">{f.ARIMA.MAPE}%</td>
                        <td className="px-2.5 py-1.5">({f.alpha}, {f.beta})</td>
                        <td className="px-2.5 py-1.5 font-bold">{f.DES.MAPE}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button type="button" className={btnSecondaryClass} onClick={() => setDetail(null)}>Tutup</button>
              </div>
            </div>
          )}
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
        'prediksi_penduduk_cilacap.csv',
        () => setIsAdmin(false)
      );
      setPrediksiAlert({ type: 'success', msg: `Berhasil mengunduh ${filename}` });
    } catch (e) {
      setPrediksiAlert({ type: 'error', msg: e.message || 'Gagal mengunduh Prediksi CSV' });
    } finally {
      setDownloadingPrediksi(false);
    }
  };

  if (isAdmin === null) return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center gap-2.5 text-sm font-semibold text-[#2b6cb0]">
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
    { key: 'evaluasi',  label: 'Evaluasi CV',     icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Header */}
      <div className="bg-batik-teal text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-base sm:text-lg leading-tight">Admin Panel</div>
              <div className="text-xs text-white/95">
                Sistem Prediksi Penduduk Kabupaten Cilacap
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white hover:text-white transition"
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
        <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center lg:justify-between bg-white p-2.5 rounded-2xl border border-[#2b6cb0]/20 shadow-xs">
          <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 lg:pb-0">
            {tabs.map(t => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                    active
                      ? 'bg-[#2b6cb0] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#2b6cb0] hover:bg-[#2b6cb0]/8'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={unduhPrediksiCsv}
            disabled={downloadingPrediksi}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] bg-[#2b6cb0] hover:bg-[#1e4e8c] disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-xs transition-colors shrink-0"
          >
            {downloadingPrediksi ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            {downloadingPrediksi ? 'Menghitung & Mengunduh...' : 'Unduh Prediksi CSV'}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-[#2b6cb0]/20 p-4 sm:p-6 shadow-xs">
          {tab === 'penduduk'  && <TabDataPenduduk kecamatanList={kecamatanList} onUnauthorized={() => setIsAdmin(false)} />}
          {tab === 'dinamika'  && <TabDinamika kecamatanList={kecamatanList} onUnauthorized={() => setIsAdmin(false)} />}
          {tab === 'agama'     && <TabAgama kecamatanList={kecamatanList} onUnauthorized={() => setIsAdmin(false)} />}
          {tab === 'usia'      && <TabUsia kecamatanList={kecamatanList} onUnauthorized={() => setIsAdmin(false)} />}
          {tab === 'pekerjaan' && <TabPekerjaan onUnauthorized={() => setIsAdmin(false)} />}
          {tab === 'evaluasi'  && <TabEvaluasiCV onUnauthorized={() => setIsAdmin(false)} />}
        </div>
      </div>
    </div>
  );
}
