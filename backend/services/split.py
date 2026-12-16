"""
Pembagian data training dan testing berbasis aturan kronologis.

Aturan:
- Urutkan data per kecamatan berdasarkan (tahun, semester) naik.
- Tidak boleh ada periode (tahun, semester) ganda dalam satu kecamatan.
- N_TEST periode terakhir adalah testing; semua periode sebelumnya adalah training.
- Minimal N_TEST + MIN_TRAINING (14) periode agar model dapat dilatih dan dievaluasi (10 latih awal + 4 uji).
"""
from collections import defaultdict

N_TEST = 4
MIN_TRAINING = 10


def validate_ordered_records(records):
    """
    Mengurutkan records berdasarkan (tahun, semester) naik, lalu memastikan:
    1. Tidak ada periode (tahun, semester) ganda.
    2. Tidak ada semester yang bolong/hilang di antara periode pertama dan terakhir.
    """
    ordered = sorted(records, key=lambda r: (int(r.tahun), int(r.semester)))

    seen = set()
    for r in ordered:
        key = (int(r.tahun), int(r.semester))
        if key in seen:
            raise ValueError(
                f'Periode ganda terdeteksi: Semester {r.semester} Tahun {r.tahun}.'
            )
        seen.add(key)

    missing = []
    for i in range(1, len(ordered)):
        prev_idx = int(ordered[i - 1].tahun) * 2 + (int(ordered[i - 1].semester) - 1)
        curr_idx = int(ordered[i].tahun) * 2 + (int(ordered[i].semester) - 1)
        if curr_idx > prev_idx + 1:
            for m in range(prev_idx + 1, curr_idx):
                missing.append(f'Semester {(m % 2) + 1} Tahun {m // 2}')

    if missing:
        raise ValueError(
            f"Periode semester bolong (hilang): {', '.join(missing)}."
        )

    return ordered


def split_data(records, n_test=N_TEST):
    """
    Menerima list DataPenduduk sembarang urutan untuk satu kecamatan.
    Mengurutkan berdasarkan (tahun, semester) naik, memvalidasi tidak ada periode ganda
    atau semester bolong dan jumlah periode minimal n_test + MIN_TRAINING (14),
    lalu mengembalikan (training_records, testing_records).
    """
    if not records:
        raise ValueError(
            f'Data tidak ditemukan. Minimal diperlukan {n_test + MIN_TRAINING} periode '
            f'({MIN_TRAINING} training + {n_test} testing).'
        )

    ordered = validate_ordered_records(records)

    min_total = n_test + MIN_TRAINING
    if len(ordered) < min_total:
        raise ValueError(
            f'Data tidak cukup: ditemukan {len(ordered)} periode, minimal diperlukan '
            f'{min_total} periode ({MIN_TRAINING} training + {n_test} testing).'
        )

    return ordered[:-n_test], ordered[-n_test:]


def label_jenis_data(records, n_test=N_TEST):
    """
    Menghitung label 'training' / 'testing' secara dinamis per kecamatan berdasarkan aturan
    (n_test periode terakhir = 'testing', sisanya = 'training').
    Mengembalikan dict {record.id: 'training' | 'testing'}.
    """
    grouped = defaultdict(list)
    for r in records:
        grouped[r.kecamatan_id].append(r)

    labels = {}
    for kec_records in grouped.values():
        ordered = sorted(kec_records, key=lambda r: (r.tahun, r.semester))
        split_idx = max(0, len(ordered) - n_test)
        for i, r in enumerate(ordered):
            labels[r.id] = 'testing' if i >= split_idx else 'training'

    return labels
