export function formatPeriodePanjang(periode) {
  if (!periode) return '';
  const m = String(periode).match(/^Sem([12])-(\d{4})$/i);
  if (!m) return periode;
  return `Semester ${m[1]} ${m[2]}`;
}

export function getAkurasiInfo(mape) {
  if (mape === null || mape === undefined || Number.isNaN(Number(mape))) {
    return {
      label: 'Belum tersedia',
      ringkas: 'Tingkat akurasi belum dapat dihitung.',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  }
  const val = Number(mape);
  const valStr = val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  if (val < 10) {
    return {
      label: 'Sangat Akurat',
      ringkas: `Rata-rata kesalahan hanya ${valStr}% dari data sebenarnya (di bawah 10% tergolong sangat akurat).`,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (val < 20) {
    return {
      label: 'Baik',
      ringkas: `Rata-rata kesalahan sekitar ${valStr}% dari data sebenarnya (10% sampai 20% tergolong baik).`,
      badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    };
  }
  if (val < 50) {
    return {
      label: 'Cukup',
      ringkas: `Rata-rata kesalahan sekitar ${valStr}% dari data sebenarnya (20% sampai 50% tergolong cukup).`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    };
  }
  return {
    label: 'Kurang Akurat',
    ringkas: `Rata-rata kesalahan ${valStr}% (di atas 50%, gunakan dengan hati-hati).`,
    badgeClass: 'bg-red-100 text-red-800 border-red-200',
  };
}

export function getNamaMetodeRamah(metode) {
  const m = String(metode || '').toUpperCase();
  if (m === 'ARIMA') {
    return {
      singkat: 'ARIMA',
      penjelasan: 'Metode statistik yang membaca pola naik-turun data penduduk masa lalu.',
    };
  }
  return {
    singkat: 'DES (Double Exponential Smoothing)',
    penjelasan: 'Metode peramalan yang menekankan tren perubahan data penduduk terbaru.',
  };
}

export const PENJELASAN_METRIK = {
  MAE: 'Rata-rata selisih perkiraan terhadap data sebenarnya (dalam satuan jiwa). Semakin kecil angkanya, semakin akurat.',
  RMSE: 'Ukuran selisih perkiraan yang memberi bobot lebih besar pada kesalahan besar (dalam satuan jiwa). Semakin kecil, semakin akurat.',
  MAPE: 'Persentase rata-rata kesalahan perkiraan terhadap data sebenarnya. Di bawah 10% tergolong sangat akurat; semakin mendekati 0%, semakin baik.',
};

export const PENJELASAN_ISTILAH = {
  tsCV: 'Uji berulang secara berurutan mengikuti waktu: model diuji di beberapa titik waktu berbeda lalu dirata-rata agar hasil akurasi lebih adil.',
  fold: 'Tahap pengujian berurutan. Setiap tahap memakai data masa lalu yang lebih panjang untuk menebak 4 semester berikutnya.',
  outlierPublik: 'Lonjakan tidak biasa: perubahan jumlah penduduk pada semester tertentu yang jauh lebih besar atau kecil dibanding pola normalnya. Data tetap dipertahankan dan hanya ditandai.',
  iqr: 'Aturan rentang antarkuartil (1,5x IQR) untuk menandai perubahan atau nilai yang menyimpang jauh dari mayoritas data.',
  adf: 'Uji kestabilan tren deret waktu (stasioneritas) untuk memeriksa apakah pola perubahan penduduk sudah stabil setelah pembedaan.',
  horizonBerbeda: 'Catatan: prediksi ke depan ditampilkan untuk 6 semester mendatang, sedangkan pengujian akurasi dilakukan secara berulang dengan horizon 4 semester per tahap uji. Kedua angka ini memang berbeda.',
};
