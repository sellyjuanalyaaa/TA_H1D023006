import io
import json
import os
from datetime import datetime

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MplPolygon, Patch
from matplotlib.collections import PatchCollection

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Image,
    PageBreak,
)

from models.kecamatan import Kecamatan
from models.data_penduduk import DataPenduduk
from models.dinamika_kependudukan import DinamikaKependudukan
from models.demografis_usia import DemografisUsia
from models.komposisi_agama import KomposisiAgama
from models.komposisi_pekerjaan import KomposisiPekerjaan
from services.prediksi import prediksi_arima, prediksi_des
from services.split import split_data
from services.cv_cache import get_or_compute_cv

TEAL = colors.HexColor('#046161')
TEAL_LIGHT = colors.HexColor('#E8F3F3')
ZEBRA = colors.HexColor('#F6F9F9')
GOLD = colors.HexColor('#C8B682')
SLATE_DARK = colors.HexColor('#0F172A')
SLATE_MUTED = colors.HexColor('#475569')
BORDER_GRAY = colors.HexColor('#CBD5E1')

GEOJSON_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'cilacap_kecamatan.geojson')
)


def _fmt(n):
    if n is None:
        return '-'
    try:
        return f"{int(round(n)):,}".replace(',', '.')
    except Exception:
        return str(n)


def _fmt_float(n, digits=2):
    if n is None:
        return '-'
    return f"{float(n):,.{digits}f}".replace(',', 'X').replace('.', ',').replace('X', '.')


def _load_geojson():
    if not os.path.exists(GEOJSON_PATH):
        return None
    with open(GEOJSON_PATH, encoding='utf-8') as f:
        return json.load(f)


def _color_jumlah(jumlah):
    if not jumlah:
        return '#cccccc'
    if jumlah > 150000:
        return '#1d4ed8'
    if jumlah > 100000:
        return '#3b82f6'
    if jumlah > 75000:
        return '#60a5fa'
    if jumlah > 50000:
        return '#86efac'
    if jumlah > 30000:
        return '#4ade80'
    return '#bbf7d0'


def _extract_rings(geometry):
    gtype = geometry.get('type')
    coords = geometry.get('coordinates', [])
    if gtype == 'Polygon':
        return [coords[0]] if coords else []
    if gtype == 'MultiPolygon':
        return [poly[0] for poly in coords if poly]
    return []


def _render_peta_png(penduduk_by_name, highlight_nama=None):
    geo = _load_geojson()
    if not geo:
        return None

    fig, ax = plt.subplots(figsize=(7.2, 4.1), dpi=160)
    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#EAF4F4')

    target_norm = highlight_nama.replace(' ', '').lower() if highlight_nama else None
    hl_xs, hl_ys = [], []
    all_xs, all_ys = [], []

    for feat in geo.get('features', []):
        nama = feat.get('properties', {}).get('nama_kecamatan', '')
        norm = nama.replace(' ', '').lower()
        rings = _extract_rings(feat.get('geometry', {}))
        if not rings:
            continue

        is_target = target_norm is not None and norm == target_norm
        if target_norm:
            facecolor = '#046161' if is_target else '#DCE7E7'
            edgecolor = '#C8B682' if is_target else '#FFFFFF'
            lw = 1.6 if is_target else 0.7
            zorder = 4 if is_target else 2
        else:
            jumlah = penduduk_by_name.get(norm)
            facecolor = _color_jumlah(jumlah)
            edgecolor = '#FFFFFF'
            lw = 0.75
            zorder = 2

        patches = []
        feat_xs, feat_ys = [], []
        for ring in rings:
            pts = [(p[0], p[1]) for p in ring]
            patches.append(MplPolygon(pts, closed=True))
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            feat_xs.extend(xs)
            feat_ys.extend(ys)
            all_xs.extend(xs)
            all_ys.extend(ys)
            if is_target:
                hl_xs.extend(xs)
                hl_ys.extend(ys)

        pc = PatchCollection(
            patches, facecolor=facecolor, edgecolor=edgecolor, linewidth=lw, zorder=zorder
        )
        ax.add_collection(pc)

        if feat_xs and feat_ys:
            cx = (min(feat_xs) + max(feat_xs)) / 2
            cy = (min(feat_ys) + max(feat_ys)) / 2
            if not target_norm:
                ax.text(
                    cx, cy, nama, fontsize=5.2, fontweight='bold', color='#0F172A',
                    ha='center', va='center', zorder=5,
                    bbox=dict(boxstyle='round,pad=0.12', facecolor='white', edgecolor='none', alpha=0.65)
                )
            elif is_target:
                ax.text(
                    cx, cy, f'Kec. {nama}', fontsize=8, fontweight='bold', color='#FFFFFF',
                    ha='center', va='center', zorder=6,
                    bbox=dict(boxstyle='round,pad=0.25', facecolor='#046161', edgecolor='#C8B682', alpha=0.92)
                )

    if target_norm and hl_xs and hl_ys:
        dx = max(max(hl_xs) - min(hl_xs), 0.04) * 0.45
        dy = max(max(hl_ys) - min(hl_ys), 0.04) * 0.45
        ax.set_xlim(min(hl_xs) - dx, max(hl_xs) + dx)
        ax.set_ylim(min(hl_ys) - dy, max(hl_ys) + dy)
        ax.set_title(f'Potongan Peta Wilayah Kecamatan {highlight_nama}', fontsize=9.5, fontweight='bold', color='#046161', pad=8)
    elif all_xs and all_ys:
        dx = (max(all_xs) - min(all_xs)) * 0.04
        dy = (max(all_ys) - min(all_ys)) * 0.06
        ax.set_xlim(min(all_xs) - dx, max(all_xs) + dx)
        ax.set_ylim(min(all_ys) - dy, max(all_ys) + dy)
        ax.set_title('Peta Persebaran Penduduk 24 Kecamatan Kabupaten Cilacap', fontsize=9.5, fontweight='bold', color='#046161', pad=8)
        legend_items = [
            Patch(facecolor='#1d4ed8', edgecolor='#ccc', label='> 150 rb'),
            Patch(facecolor='#3b82f6', edgecolor='#ccc', label='100-150 rb'),
            Patch(facecolor='#60a5fa', edgecolor='#ccc', label='75-100 rb'),
            Patch(facecolor='#86efac', edgecolor='#ccc', label='50-75 rb'),
            Patch(facecolor='#4ade80', edgecolor='#ccc', label='30-50 rb'),
            Patch(facecolor='#bbf7d0', edgecolor='#ccc', label='<= 30 rb'),
        ]
        ax.legend(
            handles=legend_items, loc='lower left', ncol=3, fontsize=6.5,
            frameon=True, facecolor='white', edgecolor='#CBD5E1', title='Jumlah Penduduk', title_fontsize=6.5
        )

    ax.set_aspect('equal')
    ax.set_xticks([])
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_edgecolor('#C8B682')
        spine.set_linewidth(1.4)

    buf = io.BytesIO()
    plt.tight_layout(pad=0.4)
    fig.savefig(buf, format='png', dpi=160)
    plt.close(fig)
    buf.seek(0)
    return buf


def _render_trend_chart_png(history_periodes, history_vals, forecast_periodes, pred_arima, pred_des, nama):
    fig, ax = plt.subplots(figsize=(7.2, 3.0), dpi=160)
    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FAFCFC')

    all_labels = history_periodes + forecast_periodes
    x_hist = list(range(len(history_periodes)))
    x_fc = list(range(len(history_periodes), len(all_labels)))

    ax.plot(x_hist, history_vals, color='#046161', marker='o', markersize=3.5, linewidth=2, label='History Aktual')
    if pred_arima:
        ax.plot(x_fc, pred_arima, color='#2563eb', marker='s', markersize=3.5, linewidth=1.8, linestyle='--', label='Prediksi ARIMA')
    if pred_des:
        ax.plot(x_fc, pred_des, color='#10b981', marker='^', markersize=3.5, linewidth=1.8, linestyle='--', label='Prediksi DES')

    ax.set_title(f'Tren History & Prediksi 6 Semester - Kecamatan {nama}', fontsize=9.5, fontweight='bold', color='#046161', pad=8)
    ax.set_xticks(range(0, len(all_labels), max(1, len(all_labels) // 10)))
    ax.set_xticklabels([all_labels[i] for i in range(0, len(all_labels), max(1, len(all_labels) // 10))], rotation=30, ha='right', fontsize=6.5)
    ax.tick_params(axis='y', labelsize=7)
    ax.yaxis.set_major_formatter(plt.FuncFormatter(lambda x, _: _fmt(x)))
    ax.grid(True, linestyle='--', alpha=0.4, color='#CBD5E1')
    ax.legend(fontsize=7, frameon=True, facecolor='white', edgecolor='#CBD5E1')

    buf = io.BytesIO()
    plt.tight_layout(pad=0.5)
    fig.savefig(buf, format='png', dpi=160)
    plt.close(fig)
    buf.seek(0)
    return buf


def _make_styles():
    styles = getSampleStyleSheet()
    return {
        'title': ParagraphStyle(
            'TitleGov', parent=styles['Heading1'],
            fontName='Helvetica-Bold', fontSize=15, leading=19,
            textColor=colors.white, spaceAfter=2
        ),
        'subtitle': ParagraphStyle(
            'SubGov', parent=styles['Normal'],
            fontName='Helvetica', fontSize=9, leading=12,
            textColor=colors.HexColor('#E5D7AE')
        ),
        'h2': ParagraphStyle(
            'H2Gov', parent=styles['Heading2'],
            fontName='Helvetica-Bold', fontSize=11, leading=14,
            textColor=TEAL, spaceBefore=10, spaceAfter=5
        ),
        'body': ParagraphStyle(
            'BodyGov', parent=styles['Normal'],
            fontName='Helvetica', fontSize=8.5, leading=12.5,
            textColor=SLATE_DARK, spaceAfter=4
        ),
        'small': ParagraphStyle(
            'SmallGov', parent=styles['Normal'],
            fontName='Helvetica', fontSize=7.5, leading=10.5,
            textColor=SLATE_MUTED
        ),
        'cell': ParagraphStyle(
            'CellGov', parent=styles['Normal'],
            fontName='Helvetica', fontSize=7.2, leading=9.5,
            textColor=SLATE_DARK
        ),
    }


def _styled_table(rows, col_widths=None, align_right_cols=None, font_size=7.5):
    t = Table(rows, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), TEAL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), font_size),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -1), font_size),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, ZEBRA]),
        ('GRID', (0, 0), (-1, -1), 0.35, BORDER_GRAY),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]
    if align_right_cols:
        for col in align_right_cols:
            style_cmds.append(('ALIGN', (col, 1), (col, -1), 'RIGHT'))
            style_cmds.append(('ALIGN', (col, 0), (col, 0), 'RIGHT'))
    t.setStyle(TableStyle(style_cmds))
    return t


def _header_banner(title_text, subtitle_text, st):
    banner = Table(
        [[Paragraph(title_text, st['title'])], [Paragraph(subtitle_text, st['subtitle'])]],
        colWidths=[18 * cm]
    )
    banner.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), TEAL),
        ('LEFTPADDING', (0, 0), (-1, -1), 14),
        ('RIGHTPADDING', (0, 0), (-1, -1), 14),
        ('TOPPADDING', (0, 0), (0, 0), 12),
        ('BOTTOMPADDING', (0, 0), (0, 0), 2),
        ('TOPPADDING', (0, 1), (0, 1), 0),
        ('BOTTOMPADDING', (0, 1), (0, 1), 12),
        ('LINEBELOW', (0, 1), (-1, 1), 2, GOLD),
    ]))
    return banner


def _draw_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(SLATE_MUTED)
    canvas.drawString(1.5 * cm, 1.0 * cm, 'Portal Data & Prediksi Penduduk Kabupaten Cilacap (ARIMA & DES)')
    canvas.drawRightString(A4[0] - 1.5 * cm, 1.0 * cm, f'Halaman {doc.page}')
    canvas.restoreState()


def _generate_forecast_periodes(last_tahun, last_sem, n_forecast):
    periodes = []
    t, s = last_tahun, last_sem
    for _ in range(n_forecast):
        s += 1
        if s > 2:
            s = 1
            t += 1
        periodes.append(f'Sem{s}-{t}')
    return periodes


def _compute_kecamatan_prediksi(kec_id, n_forecast=6):
    records = DataPenduduk.query.filter_by(kecamatan_id=kec_id).all()
    try:
        train_rec, test_rec = split_data(records)
    except ValueError:
        return None

    train = [r.jumlah_penduduk for r in train_rec]
    test = [r.jumlah_penduduk for r in test_rec]
    hasil_arima = prediksi_arima(train, test, n_forecast)
    hasil_des = prediksi_des(train, test, n_forecast)

    last = test_rec[-1]
    periodes = _generate_forecast_periodes(last.tahun, last.semester, n_forecast)

    jumlah_fold = None
    try:
        cv = get_or_compute_cv(kec_id, records)['hasil']
        hasil_arima['evaluasi'] = cv['rata_rata']['ARIMA']
        hasil_des['evaluasi'] = cv['rata_rata']['DES']
        terbaik = cv['model_terbaik']
        jumlah_fold = cv['jumlah_fold']
    except ValueError:
        terbaik = 'ARIMA' if hasil_arima['evaluasi']['MAPE'] <= hasil_des['evaluasi']['MAPE'] else 'DES'

    return {
        'arima': hasil_arima,
        'des': hasil_des,
        'periodes': periodes,
        'terbaik': terbaik,
        'jumlah_fold': jumlah_fold,
    }


def generate_laporan_pdf(kecamatan_id=None, n_forecast=6):
    n_forecast = max(1, min(6, int(n_forecast or 6)))
    st = _make_styles()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=1.5 * cm, rightMargin=1.5 * cm,
        topMargin=1.4 * cm, bottomMargin=1.6 * cm,
        title='Laporan Data & Prediksi Penduduk Kabupaten Cilacap'
    )
    story = []
    tgl_cetak = datetime.now().strftime('%d-%m-%Y %H:%M')

    # Peta lookup jumlah penduduk terbaru per kecamatan untuk pewarnaan peta
    semua_kec = Kecamatan.query.order_by(Kecamatan.id).all()
    penduduk_by_name = {}
    latest_by_kec = {}
    first_by_kec = {}
    for k in semua_kec:
        hist = DataPenduduk.query.filter_by(kecamatan_id=k.id)\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        if hist:
            first_by_kec[k.id] = hist[0]
            latest_by_kec[k.id] = hist[-1]
            penduduk_by_name[k.nama_kecamatan.replace(' ', '').lower()] = hist[-1].jumlah_penduduk

    if kecamatan_id:
        kec = Kecamatan.query.get_or_404(kecamatan_id)
        kec_dict = kec.to_dict()
        hist = DataPenduduk.query.filter_by(kecamatan_id=kec.id)\
            .order_by(DataPenduduk.tahun, DataPenduduk.semester).all()
        pred = _compute_kecamatan_prediksi(kec.id, n_forecast)
        dem = DemografisUsia.query.filter_by(kecamatan_id=kec.id).first()
        aga = KomposisiAgama.query.filter_by(kecamatan_id=kec.id).first()
        din_list = DinamikaKependudukan.query.filter_by(kecamatan_id=kec.id)\
            .order_by(DinamikaKependudukan.tahun).all()

        # 1. Header & Profil Kecamatan
        story.append(_header_banner(
            f'Laporan Data & Prediksi Penduduk: Kecamatan {kec.nama_kecamatan}',
            f'Kabupaten Cilacap | Kode Wilayah: {kec.kode_wilayah or "-"} | Dicetak: {tgl_cetak}',
            st
        ))
        story.append(Spacer(1, 0.35 * cm))

        kepadatan = round(kec.penduduk_2025 / float(kec.luas_wilayah_km2)) if kec.penduduk_2025 and kec.luas_wilayah_km2 else None
        ringkasan = [
            ['Penduduk (Des 2025)', 'Kepala Keluarga', 'Luas Wilayah', 'Kepadatan', 'Administrasi'],
            [
                f'{_fmt(kec.penduduk_2025)} jiwa',
                f'{_fmt(kec.jumlah_kk)} KK',
                f'{_fmt_float(kec.luas_wilayah_km2)} km²',
                f'{_fmt(kepadatan)} jiwa/km²' if kepadatan else '-',
                f'{kec.jumlah_desa_kel or "-"} {kec.tipe_desa_kel or "Desa"} ({kec.jumlah_rt or "-"} RT / {kec.jumlah_rw or "-"} RW)',
            ],
        ]
        story.append(_styled_table(ringkasan, col_widths=[3.2*cm, 3.0*cm, 2.8*cm, 3.0*cm, 6.0*cm], font_size=7.5))
        story.append(Spacer(1, 0.25 * cm))

        if kec.narasi_penduduk:
            story.append(Paragraph(f'<b>a. Penduduk:</b> {kec.narasi_penduduk}', st['body']))
        if kec.narasi_pemerintahan:
            story.append(Paragraph(f'<b>b. Pemerintahan:</b> {kec.narasi_pemerintahan}', st['body']))
        if kec_dict.get('daftar_desa'):
            story.append(Paragraph(
                f'<b>Daftar {kec.tipe_desa_kel or "Desa"}:</b> {", ".join(kec_dict["daftar_desa"])}.',
                st['small']
            ))

        # 2. Potongan Peta Kecamatan
        story.append(Paragraph('1. Peta Wilayah Kecamatan', st['h2']))
        peta_buf = _render_peta_png(penduduk_by_name, highlight_nama=kec.nama_kecamatan)
        if peta_buf:
            story.append(Image(peta_buf, width=16.5 * cm, height=9.4 * cm))
            story.append(Spacer(1, 0.2 * cm))

        # 3. Grafik History + Prediksi
        if hist and pred:
            story.append(Paragraph(f'2. Grafik Tren History & Prediksi {n_forecast} Semester', st['h2']))
            chart_buf = _render_trend_chart_png(
                [f'Sem{h.semester}-{h.tahun}' for h in hist],
                [h.jumlah_penduduk for h in hist],
                pred['periodes'],
                [round(v) for v in pred['arima']['hasil_prediksi']],
                [round(v) for v in pred['des']['hasil_prediksi']],
                kec.nama_kecamatan
            )
            story.append(Image(chart_buf, width=17.0 * cm, height=7.1 * cm))

        story.append(PageBreak())

        # 4. Data History Penduduk
        story.append(Paragraph(f'3. Data History Penduduk Kecamatan {kec.nama_kecamatan}', st['h2']))
        if hist:
            # Tampilkan 2 kolom berdampingan agar ringkas dan rapi
            half = (len(hist) + 1) // 2
            hist_rows = [['Periode', 'Jumlah Penduduk', 'Periode', 'Jumlah Penduduk']]
            for i in range(half):
                left = hist[i]
                right = hist[i + half] if i + half < len(hist) else None
                hist_rows.append([
                    f'Sem{left.semester}-{left.tahun}', f'{_fmt(left.jumlah_penduduk)} jiwa',
                    f'Sem{right.semester}-{right.tahun}' if right else '',
                    f'{_fmt(right.jumlah_penduduk)} jiwa' if right else ''
                ])
            story.append(_styled_table(hist_rows, col_widths=[4.0*cm, 5.0*cm, 4.0*cm, 5.0*cm], align_right_cols=[1, 3]))

        # 5. Rekap Prediksi & Evaluasi
        if pred:
            story.append(Paragraph(f'4. Rekap Prediksi {n_forecast} Semester & Evaluasi Model', st['h2']))
            eval_rows = [
                ['Metode', 'Parameter', 'MAE', 'RMSE', 'MAPE (%)', 'Status'],
                [
                    'ARIMA', pred['arima'].get('order_final', pred['arima'].get('order', '-')),
                    _fmt_float(pred['arima']['evaluasi']['MAE']),
                    _fmt_float(pred['arima']['evaluasi']['RMSE']),
                    f"{pred['arima']['evaluasi']['MAPE']}%",
                    'Terbaik' if pred['terbaik'] == 'ARIMA' else '-'
                ],
                [
                    'DES (Holt)', f"alpha={pred['des'].get('alpha')}, beta={pred['des'].get('beta')}",
                    _fmt_float(pred['des']['evaluasi']['MAE']),
                    _fmt_float(pred['des']['evaluasi']['RMSE']),
                    f"{pred['des']['evaluasi']['MAPE']}%",
                    'Terbaik' if pred['terbaik'] == 'DES' else '-'
                ],
            ]
            story.append(_styled_table(eval_rows, col_widths=[2.6*cm, 4.2*cm, 2.8*cm, 2.8*cm, 2.8*cm, 2.8*cm], align_right_cols=[2, 3, 4]))
            story.append(Spacer(1, 0.25 * cm))

            fc_rows = [['Periode', 'Prediksi ARIMA', 'Prediksi DES', f'Rekomendasi ({pred["terbaik"]})']]
            for i, p in enumerate(pred['periodes']):
                va = round(pred['arima']['hasil_prediksi'][i])
                vd = round(pred['des']['hasil_prediksi'][i])
                vbest = va if pred['terbaik'] == 'ARIMA' else vd
                fc_rows.append([p, f'{_fmt(va)} jiwa', f'{_fmt(vd)} jiwa', f'{_fmt(vbest)} jiwa'])
            story.append(_styled_table(fc_rows, col_widths=[3.6*cm, 4.8*cm, 4.8*cm, 4.8*cm], align_right_cols=[1, 2, 3]))

        # 6. Dinamika Kependudukan
        if din_list:
            story.append(Paragraph('5. History Dinamika Kependudukan', st['h2']))
            din_rows = [['Tahun', 'Kelahiran', 'Kematian', 'Pertumbuhan Alami', 'Migrasi Masuk', 'Migrasi Keluar', 'Migrasi Neto']]
            for d in din_list:
                pa = d.kelahiran - d.kematian
                mn = d.migrasi_masuk - d.migrasi_keluar
                din_rows.append([
                    str(d.tahun), _fmt(d.kelahiran), _fmt(d.kematian),
                    f'{"+" if pa >= 0 else ""}{_fmt(pa)}',
                    _fmt(d.migrasi_masuk), _fmt(d.migrasi_keluar),
                    f'{"+" if mn >= 0 else ""}{_fmt(mn)}',
                ])
            story.append(_styled_table(din_rows, col_widths=[1.8*cm, 2.5*cm, 2.5*cm, 3.0*cm, 2.7*cm, 2.7*cm, 2.8*cm], align_right_cols=[1, 2, 3, 4, 5, 6]))

        # 7. Demografis Usia & Agama
        if dem:
            story.append(Paragraph('6. Komposisi Demografis Usia & Jenis Kelamin', st['h2']))
            dem_rows = [
                ['Usia Muda (0-14)', 'Usia Produktif (15-64)', 'Usia Lansia (65+)', 'Laki-laki', 'Perempuan', 'Total'],
                [_fmt(dem.usia_muda), _fmt(dem.usia_produktif), _fmt(dem.usia_lansia),
                 _fmt(dem.jenis_kelamin_l), _fmt(dem.jenis_kelamin_p), _fmt(dem.total)]
            ]
            story.append(_styled_table(dem_rows, col_widths=[3.0*cm]*6, align_right_cols=[0, 1, 2, 3, 4, 5]))

        if aga:
            story.append(Paragraph('7. Komposisi Agama', st['h2']))
            aga_rows = [
                ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Budha', 'Khonghucu', 'Kepercayaan', 'Total'],
                [_fmt(aga.islam), _fmt(aga.kristen), _fmt(aga.katolik), _fmt(aga.hindu),
                 _fmt(aga.budha), _fmt(aga.khonghucu), _fmt(aga.kepercayaan), _fmt(aga.total)]
            ]
            story.append(_styled_table(aga_rows, col_widths=[2.4*cm, 2.1*cm, 2.1*cm, 2.0*cm, 2.0*cm, 2.2*cm, 2.4*cm, 2.8*cm], align_right_cols=list(range(8))))

        slug = kec.nama_kecamatan.lower().replace(' ', '_')
        filename = f'laporan_penduduk_{slug}.pdf'

    else:
        # ═══════════════════════════════════════════════════════════════════
        # LAPORAN LENGKAP KABUPATEN CILACAP (24 KECAMATAN)
        # ═══════════════════════════════════════════════════════════════════
        total_luas = sum(float(k.luas_wilayah_km2 or 0) for k in semua_kec)
        total_pend_2025 = sum(k.penduduk_2025 or 0 for k in semua_kec)
        total_kk = sum(k.jumlah_kk or 0 for k in semua_kec)
        total_desa = sum(k.jumlah_desa_kel or 0 for k in semua_kec)

        story.append(_header_banner(
            'Laporan Lengkap Data & Prediksi Penduduk Kabupaten Cilacap',
            f'24 Kecamatan | Metode ARIMA & Double Exponential Smoothing ({n_forecast} Semester) | Dicetak: {tgl_cetak}',
            st
        ))
        story.append(Spacer(1, 0.35 * cm))

        ringkasan_kab = [
            ['Jumlah Kecamatan', 'Total Luas Wilayah', 'Penduduk (Des 2025)', 'Total Kepala Keluarga', 'Total Desa / Kelurahan'],
            [
                f'{len(semua_kec)} Kecamatan',
                f'{_fmt_float(total_luas)} km²',
                f'{_fmt(total_pend_2025)} jiwa',
                f'{_fmt(total_kk)} KK',
                f'{_fmt(total_desa)} Wilayah',
            ],
        ]
        story.append(_styled_table(ringkasan_kab, col_widths=[3.2*cm, 3.6*cm, 3.8*cm, 3.8*cm, 3.6*cm], font_size=7.8))
        story.append(Spacer(1, 0.25 * cm))
        story.append(Paragraph(
            f'Kabupaten Cilacap merupakan kabupaten terluas di Provinsi Jawa Tengah dengan luas wilayah '
            f'<b>{_fmt_float(total_luas)} km²</b> yang terdiri dari <b>{len(semua_kec)} kecamatan</b>. '
            f'Laporan ini merangkum peta persebaran penduduk, data history kependudukan, rekap prediksi '
            f'{n_forecast} semester ke depan menggunakan metode ARIMA dan Double Exponential Smoothing (DES), '
            f'serta komposisi demografis usia, agama, dan pekerjaan.',
            st['body']
        ))

        # 1. Peta 24 Kecamatan
        story.append(Paragraph('1. Peta Persebaran Penduduk Kabupaten Cilacap', st['h2']))
        peta_buf = _render_peta_png(penduduk_by_name)
        if peta_buf:
            story.append(Image(peta_buf, width=17.2 * cm, height=9.8 * cm))
            story.append(Spacer(1, 0.2 * cm))

        story.append(PageBreak())

        # 2. Ringkasan Profil & History 24 Kecamatan
        story.append(Paragraph('2. Ringkasan Profil & Data History 24 Kecamatan', st['h2']))
        prof_rows = [['No', 'Kecamatan', 'Kode', 'Luas (km²)', 'Desa/Kel', 'History Awal', 'History Terbaru', 'Penduduk 2025']]
        for idx, k in enumerate(semua_kec, start=1):
            f_rec = first_by_kec.get(k.id)
            l_rec = latest_by_kec.get(k.id)
            prof_rows.append([
                str(idx), k.nama_kecamatan, k.kode_wilayah or '-',
                _fmt_float(k.luas_wilayah_km2),
                f'{k.jumlah_desa_kel or "-"} {k.tipe_desa_kel or ""}'.strip(),
                f'{_fmt(f_rec.jumlah_penduduk)} (S{f_rec.semester}/{f_rec.tahun})' if f_rec else '-',
                f'{_fmt(l_rec.jumlah_penduduk)} (S{l_rec.semester}/{l_rec.tahun})' if l_rec else '-',
                _fmt(k.penduduk_2025),
            ])
        story.append(_styled_table(
            prof_rows,
            col_widths=[0.8*cm, 3.0*cm, 1.5*cm, 1.9*cm, 2.2*cm, 3.0*cm, 3.1*cm, 2.5*cm],
            align_right_cols=[3, 5, 6, 7],
            font_size=6.8
        ))

        story.append(PageBreak())

        # 3. Rekap Evaluasi & Prediksi 6 Semester (24 Kecamatan)
        story.append(Paragraph(f'3. Rekap Evaluasi & Prediksi {n_forecast} Semester ke Depan (Metode Terbaik)', st['h2']))
        sample_periodes = None
        pred_cache = {}
        for k in semua_kec:
            try:
                p = _compute_kecamatan_prediksi(k.id, n_forecast)
                if p:
                    pred_cache[k.id] = p
                    if sample_periodes is None:
                        sample_periodes = p['periodes']
            except Exception:
                continue

        if sample_periodes:
            hdr = ['Kecamatan', 'Terbaik', 'MAPE ARIMA', 'MAPE DES'] + sample_periodes
            pred_rows = [hdr]
            for k in semua_kec:
                p = pred_cache.get(k.id)
                if not p:
                    continue
                best_key = 'arima' if p['terbaik'] == 'ARIMA' else 'des'
                vals = [_fmt(round(v)) for v in p[best_key]['hasil_prediksi']]
                pred_rows.append([
                    k.nama_kecamatan,
                    p['terbaik'],
                    f"{p['arima']['evaluasi']['MAPE']:.2f}%",
                    f"{p['des']['evaluasi']['MAPE']:.2f}%",
                    *vals
                ])
            fc_w = 10.2 / len(sample_periodes)
            story.append(_styled_table(
                pred_rows,
                col_widths=[2.8*cm, 1.4*cm, 1.8*cm, 1.8*cm] + [fc_w * cm] * len(sample_periodes),
                align_right_cols=list(range(2, 4 + len(sample_periodes))),
                font_size=6.5
            ))
            story.append(Spacer(1, 0.2 * cm))
            story.append(Paragraph(
                'Catatan: Nilai prediksi pada tabel di atas menggunakan metode terbaik (MAPE terkecil antara ARIMA dan DES) untuk masing-masing kecamatan.',
                st['small']
            ))

        story.append(PageBreak())

        # 4. Komposisi Demografis Usia & Jenis Kelamin (24 Kecamatan)
        dem_all = {d.kecamatan_id: d for d in DemografisUsia.query.all()}
        if dem_all:
            story.append(Paragraph('4. Komposisi Demografis Usia & Jenis Kelamin (24 Kecamatan)', st['h2']))
            dem_rows = [['Kecamatan', 'Usia Muda', 'Usia Produktif', 'Usia Lansia', 'Laki-laki', 'Perempuan', 'Total']]
            for k in semua_kec:
                d = dem_all.get(k.id)
                if not d:
                    continue
                dem_rows.append([
                    k.nama_kecamatan, _fmt(d.usia_muda), _fmt(d.usia_produktif), _fmt(d.usia_lansia),
                    _fmt(d.jenis_kelamin_l), _fmt(d.jenis_kelamin_p), _fmt(d.total)
                ])
            story.append(_styled_table(
                dem_rows,
                col_widths=[3.6*cm, 2.3*cm, 2.6*cm, 2.3*cm, 2.4*cm, 2.4*cm, 2.4*cm],
                align_right_cols=[1, 2, 3, 4, 5, 6],
                font_size=7.0
            ))

        # 5. Komposisi Agama (24 Kecamatan)
        aga_all = {a.kecamatan_id: a for a in KomposisiAgama.query.all()}
        if aga_all:
            story.append(Paragraph('5. Komposisi Agama (24 Kecamatan)', st['h2']))
            aga_rows = [['Kecamatan', 'Islam', 'Kristen', 'Katolik', 'Hindu', 'Budha', 'Khonghucu', 'Kepercayaan', 'Total']]
            for k in semua_kec:
                a = aga_all.get(k.id)
                if not a:
                    continue
                aga_rows.append([
                    k.nama_kecamatan, _fmt(a.islam), _fmt(a.kristen), _fmt(a.katolik),
                    _fmt(a.hindu), _fmt(a.budha), _fmt(a.khonghucu), _fmt(a.kepercayaan), _fmt(a.total)
                ])
            story.append(_styled_table(
                aga_rows,
                col_widths=[3.0*cm, 2.1*cm, 1.8*cm, 1.8*cm, 1.6*cm, 1.6*cm, 1.8*cm, 2.0*cm, 2.3*cm],
                align_right_cols=[1, 2, 3, 4, 5, 6, 7, 8],
                font_size=6.5
            ))

        # 6. Komposisi Pekerjaan Kabupaten
        pek_all = KomposisiPekerjaan.query.order_by(KomposisiPekerjaan.total.desc()).all()
        if pek_all:
            story.append(PageBreak())
            story.append(Paragraph('6. Komposisi Pekerjaan Kabupaten Cilacap', st['h2']))
            pek_rows = [['Kategori Pekerjaan', 'Laki-laki', 'Perempuan', 'Total']]
            for p in pek_all:
                pek_rows.append([p.kategori, _fmt(p.jenis_kelamin_l), _fmt(p.jenis_kelamin_p), _fmt(p.total)])
            story.append(_styled_table(
                pek_rows,
                col_widths=[8.4*cm, 3.2*cm, 3.2*cm, 3.2*cm],
                align_right_cols=[1, 2, 3],
                font_size=7.5
            ))

        filename = 'laporan_penduduk_cilacap.pdf'

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    buf.seek(0)
    return buf.getvalue(), filename
