# Attendance tests

- `sql_att_test.sql` — runs on the real database inside one transaction that is rolled back at the end.
  It links two temporary employee records to the ops supervisor and HR manager accounts for the duration of the test only, and checks:
  day statuses (rest, holiday, present, late, early, absent, leave), overtime and break, check-in rules (duplicate, too soon, stale session,
  same key sent twice), what each role can see and do, that originals cannot be changed or deleted, corrections and their cancelling,
  that HR cannot correct their own record, and the audit chain.
- `test_att_dashboard.py` — the dashboard page against `mock-att.js`, an in-memory stand-in for the database functions.

Run: `python3 test_att_dashboard.py` (Playwright with Chromium).
