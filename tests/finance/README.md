# Finance (v22) tests

* `sql_fin_test.sql` – runs on the real database inside `begin … rollback`, after the body of
  `supabase/migrations/v22b_fin_guards.sql` (so the stricter guards are tried before they go live).
  Voucher and event counters are not rolled back by Postgres: afterwards run
  `select setval('public.fin_voucher_seq', <highest RV number in use>, true); select setval('public.fin_events_id_seq', <max id or 1>, <max id exists>);`

  Result of the last run (2026-12-05), after the null-safe receiver fix (v22c):
  A.insert_with_pay=new requests must be pending · A.pay_due={"at","status":"due"} (client amount dropped) · A.direct_pay=payment change not allowed ·
  A.fleet_pay=not allowed · A.no_proof=proof required · A.pay=ok sent/500.00/RV-… · A.pay_twice=already paid ·
  finance / CEO confirm for E-003 = refused (checked again after v22c) · A.own_ack=ok · ded=due/500/advance · A.deduct_bad_month=bad month · A.deduct=ok ·
  events pay+deduction · B custody: clear before receipt refused, direct edit refused, invoices required, submit ok, resubmit refused,
  employee cannot decide, finance approves → return 200, bad method refused, salary settle ok, holder confirms → collect voucher issued,
  events pay 1000 / clear 800 / collect 200 · C: receiver without account → only CEO; named receiver → only that person ·
  D: settle stripped on insert, server settle return/50/holder E-003 (client value ignored), fleet and finance direct edits refused,
  finance settles, holder confirms, event with vehicle and voucher · E: fleet cannot close, export mark needs a closed month,
  pay refused in a closed month, finance cannot reopen, CEO reopens, account codes and cost centres in the export, 8/8 marked exported ·
  F: audit keeps pay sent>done, audit log and events cannot be edited or inserted through the API, voucher numbers consecutive ·
  G: an employee sees 0 events.
* `test_fin_dashboard.py` – the finance screens in local test mode.
