# Courier notices from the management (v25)

- `sql_notify_test.sql` runs on the database inside one transaction and rolls back. Last run on 2026-12-06: **10/10 PASS**
  (rejected request reaches the courier with the note in Arabic and English, a pending notice sends nothing, an approved
  deduction notice reaches him with the amount and the reason in both languages, a maintenance update reaches the reporter,
  the push is queued, the courier cannot send notices, the edge function's token is checked and each notice is pushed once).
- `test_sw_lang.js` (node): the phone notification follows the app language. Last run: **3/3 passed**.
- The courier app checks (inbox in the app language, language shared with the service worker) are in `tests/courier-v2/test_cv2.py`.
