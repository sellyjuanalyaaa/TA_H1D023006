"""
Layanan analisis statistik untuk deteksi outlier (aturan IQR 1,5x)
dan uji stasioneritas Augmented Dickey-Fuller (ADF) pada d=0 dan d=1.
Outlier hanya DITANDAI dan tidak pernah dihapus dari data.
"""
import warnings
import numpy as np
from statsmodels.tsa.stattools import adfuller


def _iqr_stats(vals):
    arr = np.array(vals, dtype=float)
    q1, med, q3 = np.percentile(arr, [25, 50, 75])
    iqr = q3 - q1
    lo = q1 - 1.5 * iqr
    hi = q3 + 1.5 * iqr
    inliers = arr[(arr >= lo) & (arr <= hi)]
    w_low = float(np.min(inliers)) if len(inliers) else float(np.min(arr))
    w_high = float(np.max(inliers)) if len(inliers) else float(np.max(arr))
    return {
        'min': float(np.min(arr)),
        'q1': float(q1),
        'median': float(med),
        'q3': float(q3),
        'max': float(np.max(arr)),
        'iqr': float(iqr),
        'batas_bawah': float(lo),
        'batas_atas': float(hi),
        'whisker_low': w_low,
        'whisker_high': w_high,
    }


def deteksi_outlier_kecamatan(records):
    """
    Mendeteksi periode outlier (selisih antar semester & level) untuk satu kecamatan.
    Mengembalikan dict {'selisih': [periode_str, ...], 'level': [periode_str, ...], 'detail': [...]}.
    """
    ordered = sorted(records, key=lambda r: (r.tahun, r.semester))
    if len(ordered) < 4:
        return {'selisih': [], 'level': [], 'detail': []}

    vals = [int(r.jumlah_penduduk) for r in ordered]
    diffs = [vals[i] - vals[i - 1] for i in range(1, len(vals))]

    diff_stats = _iqr_stats(diffs)
    level_stats = _iqr_stats(vals)

    selisih_periodes = []
    level_periodes = []
    detail = []

    for i, d in enumerate(diffs, start=1):
        if d < diff_stats['batas_bawah'] or d > diff_stats['batas_atas']:
            p_str = f"Sem{ordered[i].semester}-{ordered[i].tahun}"
            selisih_periodes.append(p_str)
            detail.append({
                'periode': p_str,
                'nilai': int(d),
                'batas_bawah': round(diff_stats['batas_bawah'], 2),
                'batas_atas': round(diff_stats['batas_atas'], 2),
                'jenis': 'selisih',
            })

    for r in ordered:
        if r.jumlah_penduduk < level_stats['batas_bawah'] or r.jumlah_penduduk > level_stats['batas_atas']:
            p_str = f"Sem{r.semester}-{r.tahun}"
            level_periodes.append(p_str)
            detail.append({
                'periode': p_str,
                'nilai': int(r.jumlah_penduduk),
                'batas_bawah': round(level_stats['batas_bawah'], 2),
                'batas_atas': round(level_stats['batas_atas'], 2),
                'jenis': 'level',
            })

    return {
        'selisih': selisih_periodes,
        'level': level_periodes,
        'detail': detail,
    }


def deteksi_outlier_semua(kec_list, all_records):
    """
    Deteksi outlier IQR 1,5x pada:
    1. Selisih antar semester deret total Kabupaten Cilacap (jenis='selisih_total')
    2. Selisih antar semester per kecamatan (jenis='selisih')
    3. Level jumlah penduduk per kecamatan (jenis='level')
    Serta statistik boxplot (selisih antar semester) per kecamatan.
    """
    by_period = {}
    by_kec = {}
    for r in all_records:
        p = (int(r.tahun), int(r.semester))
        by_period[p] = by_period.get(p, 0) + int(r.jumlah_penduduk)
        by_kec.setdefault(r.kecamatan_id, []).append(r)

    outliers = []
    boxplot_per_kecamatan = []

    # 1. Deret total Kabupaten Cilacap (selisih antar semester)
    p_sorted = sorted(by_period.keys())
    total_selisih_count = 0
    if len(p_sorted) >= 4:
        totals = [by_period[p] for p in p_sorted]
        diffs_tot = [totals[i] - totals[i - 1] for i in range(1, len(totals))]
        st_tot = _iqr_stats(diffs_tot)
        for i, d in enumerate(diffs_tot, start=1):
            if d < st_tot['batas_bawah'] or d > st_tot['batas_atas']:
                total_selisih_count += 1
                outliers.append({
                    'kecamatan_id': None,
                    'kecamatan': 'Total Kabupaten Cilacap',
                    'periode': f"{p_sorted[i][0]}-S{p_sorted[i][1]}",
                    'nilai': int(d),
                    'batas_bawah': round(st_tot['batas_bawah'], 2),
                    'batas_atas': round(st_tot['batas_atas'], 2),
                    'jenis': 'selisih_total',
                })

    # 2 & 3. Per kecamatan (selisih & level) + boxplot
    kec_selisih_count = 0
    kec_selisih_set = set()
    kec_level_count = 0

    for kec in kec_list:
        recs = sorted(by_kec.get(kec.id, []), key=lambda r: (r.tahun, r.semester))
        if len(recs) < 4:
            continue
        vals = [int(r.jumlah_penduduk) for r in recs]
        diffs = [vals[i] - vals[i - 1] for i in range(1, len(vals))]

        st_diff = _iqr_stats(diffs)
        st_lvl = _iqr_stats(vals)

        bp_outliers = []
        for i, d in enumerate(diffs, start=1):
            if d < st_diff['batas_bawah'] or d > st_diff['batas_atas']:
                kec_selisih_count += 1
                kec_selisih_set.add(kec.nama_kecamatan)
                p_str = f"{recs[i].tahun}-S{recs[i].semester}"
                bp_outliers.append({'periode': p_str, 'nilai': int(d)})
                outliers.append({
                    'kecamatan_id': kec.id,
                    'kecamatan': kec.nama_kecamatan,
                    'periode': p_str,
                    'nilai': int(d),
                    'batas_bawah': round(st_diff['batas_bawah'], 2),
                    'batas_atas': round(st_diff['batas_atas'], 2),
                    'jenis': 'selisih',
                })

        for r in recs:
            if r.jumlah_penduduk < st_lvl['batas_bawah'] or r.jumlah_penduduk > st_lvl['batas_atas']:
                kec_level_count += 1
                outliers.append({
                    'kecamatan_id': kec.id,
                    'kecamatan': kec.nama_kecamatan,
                    'periode': f"{r.tahun}-S{r.semester}",
                    'nilai': int(r.jumlah_penduduk),
                    'batas_bawah': round(st_lvl['batas_bawah'], 2),
                    'batas_atas': round(st_lvl['batas_atas'], 2),
                    'jenis': 'level',
                })

        boxplot_per_kecamatan.append({
            'kecamatan_id': kec.id,
            'kecamatan': kec.nama_kecamatan,
            'q1': round(st_diff['q1'], 2),
            'median': round(st_diff['median'], 2),
            'q3': round(st_diff['q3'], 2),
            'whisker_low': round(st_diff['whisker_low'], 2),
            'whisker_high': round(st_diff['whisker_high'], 2),
            'batas_bawah': round(st_diff['batas_bawah'], 2),
            'batas_atas': round(st_diff['batas_atas'], 2),
            'outliers': bp_outliers,
        })

    return {
        'ringkasan': {
            'total_selisih': total_selisih_count,
            'kecamatan_selisih': kec_selisih_count,
            'jumlah_kecamatan_selisih': len(kec_selisih_set),
            'kecamatan_level': kec_level_count,
            'total_outlier': len(outliers),
        },
        'outliers': outliers,
        'boxplot_per_kecamatan': boxplot_per_kecamatan,
    }


def hitung_adf_semua(kec_list, all_records):
    """
    Uji Augmented Dickey-Fuller (ADF) pada d=0 (level) dan d=1 (first difference)
    per kecamatan. Stasioner jika p-value <= 0,05.
    """
    by_kec = {}
    for r in all_records:
        by_kec.setdefault(r.kecamatan_id, []).append(r)

    hasil = []
    stasioner_d0_total = 0
    stasioner_d1_total = 0

    with warnings.catch_warnings():
        warnings.simplefilter('ignore', FutureWarning)
        for kec in kec_list:
            recs = sorted(by_kec.get(kec.id, []), key=lambda r: (r.tahun, r.semester))
            if len(recs) < 6:
                continue
            vals = np.array([int(r.jumlah_penduduk) for r in recs], dtype=float)
            diff1 = np.diff(vals)

            res0 = adfuller(vals)
            res1 = adfuller(diff1)
            stat0, p0 = float(res0[0]), float(res0[1])
            stat1, p1 = float(res1[0]), float(res1[1])
            is_stat0 = bool(p0 <= 0.05)
            is_stat1 = bool(p1 <= 0.05)

            if is_stat0:
                stasioner_d0_total += 1
            if is_stat1:
                stasioner_d1_total += 1

            hasil.append({
                'kecamatan_id': kec.id,
                'nama_kecamatan': kec.nama_kecamatan,
                'statistik_d0': round(stat0, 4),
                'pvalue_d0': round(p0, 4),
                'stasioner_d0': is_stat0,
                'statistik_d1': round(stat1, 4),
                'pvalue_d1': round(p1, 4),
                'stasioner_d1': is_stat1,
            })

    return {
        'total': len(hasil),
        'stasioner_d0_total': stasioner_d0_total,
        'stasioner_d1_total': stasioner_d1_total,
        'catatan': (
            'Parameter differencing d=1 dikunci pada model ARIMA. '
            'Kecamatan yang pada d=1 masih berstatus "Tidak" tetap dimodelkan.'
        ),
        'data': hasil,
    }
