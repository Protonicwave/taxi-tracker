#!/usr/bin/env python3
"""
Python port of migrate.js — same normalization, same idempotent doc IDs.
Used because Node.js isn't installed on this machine yet; migrate.js remains
the canonical script for future re-runs once Node is available.

Usage:
  python migrate.py --dry-run   # parse + summary, writes nothing
  python migrate.py             # import into Firestore
  python migrate.py --verify    # read back from Firestore and check totals
"""
import re, csv, sys, os
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(HERE, '..', 'daily_logs.csv')
KEY_PATH = os.path.join(HERE, 'serviceAccountKey.json')
COLLECTION = 'transactions'

CATEGORY_MAP = {
    'standard fare': ('income', 'standard_fare'),
    'standard':      ('income', 'standard_fare'),
    'school run':    ('income', 'school_run'),
    'school':        ('income', 'school_run'),
    'fuel':          ('expense', 'fuel'),
    # 'board rate' intentionally omitted -> skipped
}

def normalize_date(raw):
    s = (raw or '').strip()
    if re.match(r'^\d{4}-\d{2}-\d{2}$', s):
        return s
    m = re.match(r'^(\d{2})/(\d{2})/(\d{4})$', s)
    return f'{m[3]}-{m[2]}-{m[1]}' if m else None

def parse_created_at(raw_ts, iso_date):
    s = (raw_ts or '').strip()
    m = re.match(r'^(\d{2})/(\d{2})/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$', s)
    if m:
        return datetime(int(m[3]), int(m[2]), int(m[1]), int(m[4]), int(m[5]), int(m[6]), tzinfo=timezone.utc)
    m = re.match(r'^(\d{2})/(\d{2})/(\d{4})$', s)
    if m:
        return datetime(int(m[3]), int(m[2]), int(m[1]), 12, 0, 0, tzinfo=timezone.utc)
    if iso_date:
        y, mo, d = iso_date.split('-')
        return datetime(int(y), int(mo), int(d), 12, 0, 0, tzinfo=timezone.utc)
    return None

def parse():
    records, skipped, negatives = [], [], []
    with open(CSV_PATH, encoding='utf-8') as f:
        rows = list(csv.reader(f))[1:]
    for i, p in enumerate(rows, start=2):
        if len(p) != 6:
            skipped.append((i, f'expected 6 fields, got {len(p)}')); continue
        ts, dt, amt, typ, cat, idr = [x.strip() for x in p]
        key = (cat or typ).lower()
        mapped = CATEGORY_MAP.get(key)
        if not mapped:
            skipped.append((i, f'unmapped category "{cat or typ}"')); continue
        nd = normalize_date(dt)
        if not nd:
            skipped.append((i, f'unrecognized date "{dt}"')); continue
        try:
            a = float(amt)
        except ValueError:
            skipped.append((i, f'bad amount "{amt}"')); continue
        rec = {'id': idr or None, 'date': nd, 'amount': a,
               'type': mapped[0], 'category': mapped[1],
               'createdAt': parse_created_at(ts, nd)}
        if a < 0:
            negatives.append(rec)
        records.append(rec)
    return records, skipped, negatives

def summarize(records, skipped, negatives):
    inc = sum(r['amount'] for r in records if r['type'] == 'income')
    exp = sum(r['amount'] for r in records if r['type'] == 'expense')
    by = {}
    for r in records:
        by[r['category']] = by.get(r['category'], 0) + 1
    ds = sorted(r['date'] for r in records)
    print('\n-------- Migration summary --------')
    print(f'Rows to import : {len(records)}')
    print(f'Skipped        : {len(skipped)}')
    print(f'Date range     : {ds[0]} -> {ds[-1]}')
    print(f'By category    : {by}')
    print(f'Total income   : GBP {inc:.2f}')
    print(f'Total expense  : GBP {exp:.2f}')
    print(f'Net            : GBP {inc - exp:.2f}')
    for r in negatives:
        print(f'  ! negative   : {r["date"]}  GBP {r["amount"]:.2f}  {r["category"]}  [{r["id"]}]')
    for rowno, why in skipped:
        print(f'  - skipped row {rowno}: {why}')
    print('-----------------------------------\n')
    return {'count': len(records), 'income': round(inc, 2), 'expense': round(exp, 2)}

def get_db():
    import firebase_admin
    from firebase_admin import credentials, firestore
    if not firebase_admin._apps:
        firebase_admin.initialize_app(credentials.Certificate(KEY_PATH))
    return firestore.client()

def write(records):
    from firebase_admin import firestore
    db = get_db()
    CHUNK = 450
    done = 0
    for i in range(0, len(records), CHUNK):
        batch = db.batch()
        for r in records[i:i + CHUNK]:
            ref = db.collection(COLLECTION).document(r['id']) if r['id'] \
                  else db.collection(COLLECTION).document()
            batch.set(ref, {
                'date': r['date'],
                'amount': r['amount'],
                'type': r['type'],
                'category': r['category'],
                'note': '',
                'createdAt': r['createdAt'],
                'importedAt': firestore.SERVER_TIMESTAMP,
            })
        batch.commit()
        done += len(records[i:i + CHUNK])
        print(f'Committed {done}/{len(records)}')

def verify(expected):
    db = get_db()
    docs = list(db.collection(COLLECTION).stream())
    inc = sum(d.get('amount') for d in docs if d.get('type') == 'income')
    exp = sum(d.get('amount') for d in docs if d.get('type') == 'expense')
    by = {}
    for d in docs:
        c = d.get('category'); by[c] = by.get(c, 0) + 1
    print('\n======== Firestore verification ========')
    print(f'Docs in Firestore : {len(docs)}   (expected {expected["count"]})')
    print(f'Income in DB      : GBP {inc:.2f}   (expected {expected["income"]:.2f})')
    print(f'Expense in DB     : GBP {exp:.2f}   (expected {expected["expense"]:.2f})')
    print(f'By category       : {by}')
    ok = (len(docs) == expected['count']
          and abs(inc - expected['income']) < 0.01
          and abs(exp - expected['expense']) < 0.01)
    print('RESULT            :', 'PASS - Firestore matches the CSV exactly' if ok else 'MISMATCH - investigate')
    print('========================================\n')
    return ok

if __name__ == '__main__':
    records, skipped, negatives = parse()
    expected = summarize(records, skipped, negatives)
    if '--dry-run' in sys.argv:
        print('DRY RUN - nothing written.')
    elif '--verify' in sys.argv:
        verify(expected)
    else:
        write(records)
        print('Import complete. Verifying...')
        verify(expected)
