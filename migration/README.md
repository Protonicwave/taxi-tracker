# Migration: `daily_logs.csv` → Firestore

One-time importer that normalizes the old Apps Script CSV into a clean
`transactions` collection.

## What it fixes

The CSV grew over time and has three inconsistent "generations":

| Generation | Date format  | Type column        | Category column     | ID        |
| ---------- | ------------ | ------------------ | ------------------- | --------- |
| Oldest     | `13/03/2026` | `Income`/`Expense` | `Standard Fare` etc | `legacy_` |
| Middle     | `2025-12-14` | `Income`/`Expense` | `Standard Fare` etc | `mn6e35…` |
| Newest     | `2026-06-12` | `standard`/`school`| *(blank)*           | UUID      |

The script normalizes all of them into one shape:

```
transactions/{originalId}
  date:      "2026-06-12"      // ISO, the day it counts for
  amount:    6.8              // GBP; positive, except a few refund corrections
  type:      "income"         // "income" | "expense"
  category:  "standard_fare"  // standard_fare | school_run | fuel
  createdAt: <Timestamp>      // from the CSV Timestamp col, else the date at noon
  note:      ""
  importedAt:<Timestamp>
```

`Board Rate` rows are **skipped** by design.

## Run it

1. Create the Firebase project + Firestore (see top-level project setup steps).
2. In the Firebase console: **Project settings → Service accounts → Generate new
   private key**. Save the downloaded file here as `serviceAccountKey.json`
   (already git-ignored — never commit it).
3. Install deps and preview (writes nothing):

   ```
   cd migration
   npm install
   npm run dry-run
   ```

4. When the summary looks right, do the real import:

   ```
   npm run migrate
   ```

The import is **idempotent** — each row's original ID becomes its Firestore
document ID, so re-running overwrites the same docs instead of duplicating.

> ⚠️ Run this only for the initial import(s), **before** the PWA starts writing
> to Firestore. Re-running after that would overwrite in-app edits.
