import { Info } from 'lucide-react';

export default function DisclaimerNote({ variant = 'light' }) {
  const isDark = variant === 'dark';
  return (
    <aside
      aria-label="Catatan batasan dan sumber data"
      className={`rounded-2xl border px-4 py-3.5 text-xs leading-relaxed flex items-start gap-3 ${
        isDark
          ? 'bg-white/10 border-white/20 text-teal-50'
          : 'bg-[#F6F9F9] border-[#046161]/20 text-slate-700'
      }`}
    >
      <Info
        className={`w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-[#E5D7AE]' : 'text-[#046161]'}`}
        aria-hidden="true"
      />
      <p>
        <strong>Catatan Batasan:</strong> Angka prediksi merupakan perkiraan statistik berdasarkan data
        kependudukan semesteran tahun 2017 sampai 2026, bukan data resmi pemerintah, dan dapat berubah
        mengikuti dinamika kelahiran, kematian, maupun perpindahan penduduk.{' '}
        <strong>Sumber data:</strong> Dinas Kependudukan dan Pencatatan Sipil (Disdukcapil) Kabupaten
        Cilacap.
      </p>
    </aside>
  );
}
