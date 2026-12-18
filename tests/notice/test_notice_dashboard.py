"""Warning / deduction notice in the dashboard (local test mode, fake data; the real rules are tested in SQL)."""
import os, sys, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8097; results = []
def check(n, c, x=''):
    results.append(c); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1500)
    r = pg.evaluate("""() => {
      const out = {}; const as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active'); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
      let subj = DB.employees.find(e => e.dept === 'operations'); if (!subj) { subj = { id: 'E-901', name: 'مندوب تجريبي', job: 'مندوب', dept: 'operations', annual: 21 }; DB.employees.push(subj); }
      // HR manager issues a deduction notice
      as('hr_manager');
      const n1 = addRequest({ type: 'notice', from: userName(user()), empId: subj.id, subjectName: subj.name, details: 'تأخير متكرر', noticeKind: 'deduction', deduct: 300 });
      out.route1 = n1.workflow.map(w => w.role + ':' + w.status).join(',');
      // operations manager: sees it, cannot approve, cannot delegate
      as('ops_manager'); out.opsCanAct = canAct(n1); n1.assignedTo = user().id; out.opsCanActAssigned = canAct(n1); delete n1.assignedTo;
      A_.reqDetail({ id: n1.id }); out.opsAssignUI = !!document.querySelector('#f-assign'); out.opsApproveBtn = !!document.querySelector('[data-act=rejectReq]'); closeModal();
      out.opsSees = reqMeta(n1).join(' ').includes('300');
      // finance cannot approve
      as('finance_manager'); out.finCanAct = canAct(n1);
      // CEO approves -> deduction for finance
      as('ceo'); out.ceoCanAct = canAct(n1); advanceReq(n1.id, 'approve', '');
      out.after = { status: n1.status, ded: n1.ded };
      // finance: deductions tab, mark deducted
      as('finance_manager'); UI.page = 'finance'; UI.tab.finance = 'deductions'; render(true);
      const tab = document.querySelector('#view') || document.body; out.finTab = tab.innerText.includes(subj.name) && tab.innerText.includes('300');
      out.finBadge = finBadge();
      A_.finDeduct({ id: n1.id }); const sel = document.querySelector('#f-month'); out.monthOpts = sel ? sel.options.length : 0;
      document.querySelector('.modal [type=submit], .modal .btn.pri, [data-modal-submit]')?.click();
      out.dedAfter = n1.ded;
      // employee file shows the deduction
      as('hr_manager'); A_.empProfile({ id: subj.id }); out.empFile = (document.querySelector('.modal') || document.body).innerText.includes(n1.id); closeModal();
      // print in Arabic and in English (whatever the dashboard language is)
      LANG = 'en'; const ar = withLang('ar', () => noticeFormHTML(n1)), en = withLang('en', () => noticeFormHTML(n1));
      out.printAr = ar.includes('dir="rtl"') && ar.includes('إشعار خصم') && ar.includes('مبلغ الخصم') && ar.includes('أقر بأنني') && !ar.includes('Deduction notice');
      out.printEn = en.includes('dir="ltr"') && en.includes('Deduction notice') && en.includes('Deduction amount') && en.includes('I acknowledge') && !en.includes('إشعار خصم');
      out.langRestored = LANG === 'en';
      // CEO issues: CEO step done, HR manager must approve; CEO cannot pass HR step
      as('ceo'); const n2 = addRequest({ type: 'notice', from: userName(user()), empId: subj.id, subjectName: subj.name, details: 'x', noticeKind: 'warning', deduct: 0 });
      out.route2 = n2.workflow.map(w => w.role + ':' + w.status).join(',');
      out.ceoCanActOwn = canAct(n2);
      as('hr_manager'); out.hrCanAct2 = canAct(n2); advanceReq(n2.id, 'approve', ''); out.n2 = { status: n2.status, ded: !!n2.ded };
      // other types unchanged
      out.leaveRoute = wfRoute('leave', '', 0).join(','); out.expenseRoute = wfRoute('expense', '', 0).join(',');
      return out; }""")
    print(json.dumps(r, ensure_ascii=False)[:900])
    check('HR manager issues: HR step done, CEO step current', r['route1'] == 'hrx:done,ceo:current', r['route1'])
    check('operations cannot approve, even if assigned', r['opsCanAct'] is False and r['opsCanActAssigned'] is False)
    check('operations: no assign box, no approve/reject buttons', not r['opsAssignUI'] and not r['opsApproveBtn'])
    check('operations sees the deduction amount on the notice', r['opsSees'])
    check('finance cannot approve a notice', r['finCanAct'] is False)
    check('CEO approves -> deduction recorded for Finance', r['ceoCanAct'] and r['after']['status'] == 'approved' and r['after']['ded'] and r['after']['ded']['status'] == 'due' and r['after']['ded']['amount'] == 300)
    check('Finance has a Deductions tab with the deduction, counted in its badge', r['finTab'] and r['finBadge'] >= 1)
    check('Finance marks it deducted with the payroll month', r['monthOpts'] == 4 and r['dedAfter']['status'] == 'done' and len(r['dedAfter'].get('month', '')) == 7, json.dumps(r['dedAfter']))
    check("deduction listed in the employee's file", r['empFile'])
    check('printed notice in Arabic', r['printAr'])
    check('printed notice in English', r['printEn'] and r['langRestored'])
    check('CEO issues: CEO step done, HR manager step current; CEO cannot pass it', r['route2'] == 'ceo:done,hrx:current' and r['ceoCanActOwn'] is False, r['route2'])
    check('HR manager approves the CEO-issued warning; no amount -> no deduction', r['hrCanAct2'] and r['n2']['status'] == 'approved' and not r['n2']['ded'])
    check('other request routes (v41: expense goes to finance)', r['leaveRoute'] == 'hrm' and r['expenseRoute'] == 'fim')
    check('no script errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} checks passed'); sys.exit(0 if all(results) else 1)
