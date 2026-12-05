# Operations page tests (v23)

- `sql_ops_test.sql` runs on the database inside one transaction and rolls back (nothing is kept). Last run on 2026-12-05: **19/19 PASS**
  (revenue rank without amounts for ops roles, amounts for finance, month-to-date, quality this month vs last, app hours,
  violation closed only by the operations manager with a note, cash notices after a wallet upload once per day, courier sees none of it).
  It includes the v23b `hs_import` change, which is applied to the live database only together with publishing.
- `test_ops_dashboard.py` drives the dashboard against `mock-ops.js`. Last run: **24/24 passed**. Screenshots in `shots/`.
