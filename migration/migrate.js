#!/usr/bin/env node
/**
 * One-time migration: daily_logs.csv  ->  Firestore `transactions` collection.
 *
 * Normalizes the three CSV "generations" (see README) into one clean shape:
 *   { date, amount, type, category, createdAt, note }
 *
 * Idempotent: each row's original ID becomes the Firestore document ID, so
 * re-running overwrites the same docs instead of creating duplicates.
 *
 * Usage:
 *   node migrate.js --dry-run   # parse + validate + print summary, writes nothing
 *   node migrate.js             # actually import into Firestore
 *
 * Live-app warning: run this only for the INITIAL import(s), before the PWA is
 * writing to Firestore. Re-running later would overwrite edits made in the app.
 */

const fs = require('fs');
const path = require('path');

const DRY_RUN = process.argv.includes('--dry-run');
const CSV_PATH = path.join(__dirname, '..', 'daily_logs.csv');
const COLLECTION = 'transactions';

// (category or type token, lowercased)  ->  normalized { type, category }
const CATEGORY_MAP = {
  'standard fare': { type: 'income',  category: 'standard_fare' },
  'standard':      { type: 'income',  category: 'standard_fare' },
  'school run':    { type: 'income',  category: 'school_run' },
  'school':        { type: 'income',  category: 'school_run' },
  'fuel':          { type: 'expense', category: 'fuel' },
  // 'board rate' intentionally omitted -> skipped per project decision
};

// DD/MM/YYYY or YYYY-MM-DD  ->  YYYY-MM-DD  (null if unrecognized)
function normalizeDate(raw) {
  const s = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

// Timestamp column is messy: full datetime, date-only, or empty.
// Falls back to the (already normalized) business date at noon UTC.
function parseCreatedAt(rawTs, isoDate) {
  const s = (rawTs || '').trim();
  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]));
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12, 0, 0));
  if (isoDate) return new Date(`${isoDate}T12:00:00Z`);
  return null;
}

function parse() {
  const raw = fs.readFileSync(CSV_PATH, 'utf8');
  const lines = raw.split(/\r?\n/).filter(l => l.trim() !== '');
  lines.shift(); // drop header

  const records = [], skipped = [], negatives = [];

  lines.forEach((line, idx) => {
    const rowNo = idx + 2; // 1-based, including header row
    const parts = line.split(',');
    if (parts.length !== 6) {
      return skipped.push({ rowNo, reason: `expected 6 fields, got ${parts.length}` });
    }

    const [tsRaw, dateRaw, amountRaw, typeRaw, categoryRaw, idRaw] = parts.map(s => s.trim());

    // Newest rows put the category token in the Type column with Category blank;
    // older rows use Type=Income/Expense with a human-readable Category.
    const key = (categoryRaw || typeRaw).toLowerCase();
    const mapped = CATEGORY_MAP[key];
    if (!mapped) {
      return skipped.push({ rowNo, reason: `unmapped category "${categoryRaw || typeRaw}"` });
    }

    const date = normalizeDate(dateRaw);
    if (!date) return skipped.push({ rowNo, reason: `unrecognized date "${dateRaw}"` });

    const amount = parseFloat(amountRaw);
    if (Number.isNaN(amount)) return skipped.push({ rowNo, reason: `bad amount "${amountRaw}"` });

    const rec = { id: idRaw || null, date, amount, type: mapped.type, category: mapped.category,
                  createdAt: parseCreatedAt(tsRaw, date) };
    if (amount < 0) negatives.push(rec);
    records.push(rec);
  });

  return { records, skipped, negatives };
}

function summarize({ records, skipped, negatives }) {
  const gbp = n => '£' + n.toFixed(2);
  const income  = records.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const expense = records.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  const byCat = {};
  for (const r of records) byCat[r.category] = (byCat[r.category] || 0) + 1;
  const dates = records.map(r => r.date).sort();

  console.log('\n──────── Migration summary ────────');
  console.log(`Rows to import : ${records.length}`);
  console.log(`Skipped        : ${skipped.length}`);
  console.log(`Date range     : ${dates[0]} -> ${dates[dates.length - 1]}`);
  console.log(`By category    :`, byCat);
  console.log(`Total income   : ${gbp(income)}`);
  console.log(`Total expense  : ${gbp(expense)}`);
  console.log(`Net            : ${gbp(income - expense)}`);
  if (negatives.length) {
    console.log(`\n!  ${negatives.length} negative amount(s) (review - likely refunds/corrections):`);
    negatives.forEach(r => console.log(`   ${r.date}  ${gbp(r.amount)}  ${r.category}  [${r.id}]`));
  }
  if (skipped.length) {
    console.log(`\nSkipped rows:`);
    skipped.forEach(s => console.log(`   row ${s.rowNo}: ${s.reason}`));
  }
  console.log('───────────────────────────────────\n');
}

async function write(records) {
  const admin = require('firebase-admin');
  const serviceAccount = require('./serviceAccountKey.json');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  const db = admin.firestore();

  const CHUNK = 450; // Firestore hard limit is 500 writes per batch
  let done = 0;
  for (let i = 0; i < records.length; i += CHUNK) {
    const batch = db.batch();
    for (const r of records.slice(i, i + CHUNK)) {
      const ref = r.id ? db.collection(COLLECTION).doc(r.id) : db.collection(COLLECTION).doc();
      batch.set(ref, {
        date: r.date,
        amount: r.amount,
        type: r.type,
        category: r.category,
        note: '',
        createdAt: r.createdAt
          ? admin.firestore.Timestamp.fromDate(r.createdAt)
          : admin.firestore.FieldValue.serverTimestamp(),
        importedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    done += Math.min(CHUNK, records.length - i);
    console.log(`Committed ${done}/${records.length}`);
  }
}

(async () => {
  const result = parse();
  summarize(result);
  if (DRY_RUN) {
    console.log('DRY RUN - nothing written. Re-run without --dry-run to import.');
    return;
  }
  await write(result.records);
  console.log('Import complete.');
})().catch(err => { console.error(err); process.exit(1); });
