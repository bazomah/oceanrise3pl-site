# Correspondence (v18) tests

* `sql_corr_test.sql` – runs on the real database inside `begin … rollback` (nothing is kept).
  Expected line: ceo_admin_ok; sup_assign=false sup_write=false; send_draft=false num=م/1448/0001 edit_after_approve=false sent;
  ops_sees=1 inbox=1 overdue=1 can_receive=true can_edit=false log_hidden=true inbox_after=0; fleet_sees=0 fleet_open=false;
  sup_sees=1 sup_refs=1 responded; reply_num=ع/1448/0001 memo_replied=true; v2_num=م/1448/0001 v=2 old_superseded=true …;
  fin_dele=hr fin_approved=م/1448/0002; courier_sees=0 courier_ok=false; ceo_sees=4 report_hr_int=1 report_ops_replies=1
* `test_corr_dashboard.py` – the dashboard page against an in-memory stand-in for the server (`mock-corr.js`).
