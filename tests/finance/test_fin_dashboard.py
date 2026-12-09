"""Finance screens in the dashboard (local test mode, fake data). The real rules are tested in SQL (sql_fin_test.sql)."""
import os, sys, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8098; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
SETUP = """() => {
  window.as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active' && !x.empId); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
  window.subm = () => document.querySelector('.modal [type=submit], .modal .btn.pri')?.click();
  window.setv = (id, v) => { const el = document.querySelector('#f-' + id); if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } return !!el; };
  let e = DB.employees.find(x => x.id === 'E-950'); if (!e) { e = { id: 'E-950', name: 'موظف المالية التجريبي', job: 'مندوب', dept: 'operations', annual: 21 }; DB.employees.push(e); }
  if (!DB.users.find(u => u.id === 'T-emp950')) DB.users.push({ id: 'T-emp950', role: 'employee', status: 'active', name: e.name, username: 'e950', empId: 'E-950' });
  window.asEmp = () => { CUR = 'T-emp950'; };
  return true; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1500)
    pg.evaluate(SETUP)
    # ---------- advance: pay, only the employee confirms, then it shows as a deduction ----------
    r = pg.evaluate("""() => {
      const o = {}; SRV.on = false; LANG = 'ar';
      asEmp(); const a = addRequest({ type: 'advance', from: 'موظف المالية التجريبي', empId: 'E-950', details: 'سلفة اختبار', amount: 700 });
      as('ceo'); advanceReq(a.id, 'approve', ''); as('finance_manager'); if (a.status !== 'approved') advanceReq(a.id, 'approve', '');
      o.approved = a.status; o.payDue = a.pay && a.pay.status;
      UI.page = 'finance'; UI.tab.finance = 'payments'; render(true);
      A_.finPay({ id: a.id }); setv('method', 'cash'); setv('doc', 'voucher'); subm();
      o.afterPay = a.pay.status + '/' + (a.pay.voucher ? 'v' : '-');
      as('ceo'); o.ceoCanAck = canAck(claimantOfReq(a));
      as('finance_manager'); o.finCanAck = canAck(claimantOfReq(a));
      asEmp(); o.empCanAck = canAck(claimantOfReq(a));
      A_.ackPay({ id: a.id }); subm();
      o.afterAck = a.pay.status + '/' + a.pay.voucher.status; o.ded = a.ded;
      as('finance_manager'); UI.tab.finance = 'deductions'; render(true);
      o.dedTab = document.querySelector('#view').textContent.includes(a.id) && document.querySelector('#view').textContent.includes('سلفة');
      A_.finDeduct({ id: a.id }); subm(); o.dedDone = a.ded.status + '/' + (a.ded.month || '').length;
      window.ADV = a.id; return o; }""")
    print(json.dumps(r, ensure_ascii=False))
    check('advance approved and waiting for payment', r['approved'] == 'approved' and r['payDue'] == 'due')
    check('finance pays with an electronic voucher', r['afterPay'] == 'sent/v')
    check('only the employee confirms (not the CEO, not finance)', r['empCanAck'] and not r['ceoCanAck'] and not r['finCanAck'])
    check('employee confirms: voucher issued', r['afterAck'] == 'done/issued')
    check('advance is taken back in full: one deduction of the whole amount', r['ded'] and r['ded']['status'] == 'due' and r['ded']['amount'] == 700 and r['ded']['kind'] == 'advance')
    check('advance listed in the Deductions tab', r['dedTab'])
    check('finance records the payroll month', r['dedDone'] == 'done/7')
    # ---------- general custody: clearance by the holder, approval by finance, settlement ----------
    r = pg.evaluate("""() => {
      const o = {};
      asEmp(); const c = addRequest({ type: 'custody', from: 'موظف المالية التجريبي', empId: 'E-950', details: 'عهدة مشتريات', amount: 1000 });
      as('ceo'); advanceReq(c.id, 'approve', ''); as('finance_manager'); if (c.status !== 'approved') advanceReq(c.id, 'approve', '');
      A_.finPay({ id: c.id }); setv('method', 'transfer'); setv('doc', 'voucher'); subm();
      asEmp(); A_.ackPay({ id: c.id }); subm();
      o.clearable = clearable(c);
      A_.reqDetail({ id: c.id }); o.clearBtn = !!document.querySelector('[data-act=clearSubmit]'); closeModal();
      A_.clearSubmit({ id: c.id }); setv('spent', '800'); subm();
      o.noInvoiceMsg = (document.querySelector('.modal') || {}).innerText || ''; o.stillOpen = !!document.querySelector('.modal'); closeModal();
      // the clearance as it would arrive with invoices attached
      c.clear = { status: 'review', spent: 800, files: [], note: '', at: today(), by: 'موظف المالية التجريبي', byId: 'T-emp950' }; save();
      as('finance_manager'); UI.page = 'finance'; UI.tab.finance = 'settlements'; render(true);
      o.inSettlements = document.querySelector('#view').textContent.includes(c.id);
      o.reviewBtn = !!document.querySelector('[data-act=clearDecide][data-id="' + c.id + '"]');
      A_.clearDecide({ id: c.id }); o.preview = (document.querySelector('.modal') || {}).innerText || ''; subm();
      o.settle = c.settle && (c.settle.dir + '/' + c.settle.amount + '/' + c.settle.status);
      A_.finSettle({ id: c.id, src: 'request' }); setv('method', 'cash'); setv('doc', 'voucher'); subm();
      o.sent = c.settle.status;
      as('ceo'); o.ceoAckSet = canAck(setClaimant(c));
      asEmp(); o.empAckSet = canAck(setClaimant(c)); A_.ackSettle({ id: c.id, src: 'request' }); subm();
      o.final = c.settle.status + '/' + c.settle.voucher.dir + '/' + c.settle.voucher.status;
      o.inVouchers = allVouchers().some(x => x.ref === c.id && x.v.dir === 'collect');
      window.CUS = c.id; return o; }""")
    print(json.dumps(r, ensure_ascii=False)[:700])
    check('paid custody can be cleared by its holder (button shown)', r['clearable'] and r['clearBtn'])
    check('clearance with money spent needs invoices', r['stillOpen'] and 'فواتير' in r['noInvoiceMsg'], r['noInvoiceMsg'][:120])
    check('clearance listed in Settlements with a review button', r['inSettlements'] and r['reviewBtn'])
    check('review shows what is left to return', '200' in r['preview'])
    check('approval leaves 200 to return', r['settle'] == 'return/200/due', r['settle'])
    check('finance records the return, holder confirms (CEO cannot)', r['sent'] == 'sent' and r['empAckSet'] and not r['ceoAckSet'])
    check('collect voucher issued and listed', r['final'] == 'settled/collect/issued' and r['inVouchers'])
    # ---------- employee spent more than the custody: owed to staff until finance pays it ----------
    r = pg.evaluate("""() => {
      const o = {}; const owed = () => { as('finance_manager'); UI.page = 'finance'; UI.tab.finance = 'payments'; render(true);
        const k = [...document.querySelectorAll('#view .kpi')].find(x => x.textContent.includes('مستحق للموظفين')); return k ? k.querySelector('.num').textContent.replace(/[^0-9.,]/g, '') : 'none'; };
      o.before = owed();
      asEmp(); const c = addRequest({ type: 'custody', from: 'موظف المالية التجريبي', empId: 'E-950', details: 'عهدة زيادة', amount: 1000 });
      as('ceo'); advanceReq(c.id, 'approve', ''); as('finance_manager'); if (c.status !== 'approved') advanceReq(c.id, 'approve', '');
      A_.finPay({ id: c.id }); setv('method', 'transfer'); setv('doc', 'voucher'); subm();
      asEmp(); A_.ackPay({ id: c.id }); subm();
      c.clear = { status: 'review', spent: 1300, files: [], note: '', at: today(), by: 'موظف المالية التجريبي', byId: 'T-emp950' }; save();
      as('finance_manager'); A_.clearDecide({ id: c.id }); subm();
      o.settle = c.settle && (c.settle.dir + '/' + c.settle.amount + '/' + c.settle.status);
      o.due = owed();
      as('finance_manager'); A_.finSettle({ id: c.id, src: 'request' }); setv('method', 'cash'); setv('doc', 'voucher'); subm();
      o.st = c.settle.status; o.afterPay = owed();
      asEmp(); A_.ackSettle({ id: c.id, src: 'request' }); subm(); o.afterAck = owed();
      return o; }""")
    print(json.dumps(r, ensure_ascii=False))
    check('overspent custody: 300 owed to the employee while unpaid', r['settle'] == 'reimburse/300/due' and float(r['due'].replace(',', '')) - float(r['before'].replace(',', '') or 0) == 300, json.dumps(r))
    check('once finance pays it, it leaves "owed to staff" (even before the employee confirms)', r['st'] == 'sent' and r['afterPay'] == r['before'] and r['afterAck'] == r['before'], json.dumps(r))
    # ---------- receiver without an account: only the CEO confirms ----------
    r = pg.evaluate("""() => {
      const o = {}; as('fleet_manager');
      const x = addRequest({ type: 'custody_maint', from: 'fleet_manager', empId: '', holderName: 'شخص خارجي بلا حساب', details: 'قطعة', maintId: '', amount: 120 });
      const c = claimantOfReq(x); as('ceo'); o.ceo = canAck(c); as('finance_manager'); o.fin = canAck(c); as('fleet_manager'); o.fleet = canAck(c);
      return o; }""")
    check('no account: only the CEO confirms', r['ceo'] and not r['fin'] and not r['fleet'], json.dumps(r))
    # ---------- expense category, export tab, report, month close ----------
    r = pg.evaluate("""() => {
      const o = {}; as('fleet_manager');
      A_.newReq({ type: 'expense' }); o.catField = !!document.querySelector('#f-category'); o.catOpts = document.querySelectorAll('#f-category option').length; closeModal();
      const ex = addRequest({ type: 'expense', from: userName(user()), empId: '', dept: 'fleet', category: 'fuel', details: 'وقود الأسطول', amount: 250 });
      as('ceo'); advanceReq(ex.id, 'approve', ''); as('finance_manager'); if (ex.status !== 'approved') advanceReq(ex.id, 'approve', '');
      A_.finPay({ id: ex.id }); setv('method', 'cash'); setv('doc', 'voucher'); subm();
      as('fleet_manager'); A_.ackPay({ id: ex.id }); subm();
      A_.reqDetail({ id: ex.id }); o.detailCat = (document.querySelector('.modal') || {}).innerText.includes('وقود'); closeModal();
      as('finance_manager'); UI.page = 'finance'; UI.tab.finance = 'export'; render(true);
      const v = document.querySelector('#view').textContent; o.exportTab = v.includes('الربط والتصدير') && v.includes(ADV) && v.includes(CUS) && v.includes(ex.id);
      o.noCode = v.includes('بدون رمز'); o.closeBtn = !!document.querySelector('[data-act=finCloseMonth]');
      const rows = EXPORTS.finEvents(); o.csvRows = rows.length - 1; o.csvHead = rows[0].join('|');
      o.kinds = [...new Set(rows.slice(1).map(x => x[3]))].sort().join(',');
      UI.tab.finance = 'report'; render(true);
      const w = document.querySelector('#view').textContent; o.report = w.includes('تقرير المصروفات') && w.includes('حسب نوع الطلب') && w.includes('حسب تصنيف المصروف') && w.includes('حسب الموظف');
      const R = finReportData(localEvents()); o.out = R.out; o.back = R.back; o.ded = R.ded;
      o.repCsv = EXPORTS.finReport().length > 3;
      UI.tab.finance = 'export'; render(true); A_.finCloseMonth({ m: finMonthNow() }); subm();
      o.closed = finClosed(finMonthNow()); render(true); o.reopenBtnFin = !!document.querySelector('[data-act=finReopenMonth]');
      as('ceo'); render(true); o.reopenBtnCeo = !!document.querySelector('[data-act=finReopenMonth]');
      as('fleet_manager'); o.fleetTabs = typeof pgFinance === 'function';
      return o; }""")
    print(json.dumps(r, ensure_ascii=False)[:900])
    check('expense request has a category list', r['catField'] and r['catOpts'] == 8)
    check('category shown on the request', r['detailCat'])
    check('Accounting export tab lists the month movements', r['exportTab'])
    check('movements without an account code are flagged', r['noCode'])
    check('download has one line per movement', r['csvRows'] >= 6 and 'رمز الحساب' in r['csvHead'] and 'مركز التكلفة' in r['csvHead'], r['csvHead'])
    check('movement kinds: paid out, returned, deduction, custody spent', all(k in r['kinds'] for k in ['صرف', 'استرداد', 'خصم من الراتب', 'مصروف من عهدة']), r['kinds'])
    check('expense report with type, category and employee sections', r['report'] and r['repCsv'])
    check('report totals: paid 3250 (incl. the 1000 overspent custody and its 300 paid back), returned 200, deducted 700', abs(r['out'] - 3250) < 0.01 and abs(r['back'] - 200) < 0.01 and abs(r['ded'] - 700) < 0.01, f"{r['out']} {r['back']} {r['ded']}")
    check('finance manager closes the month; only the CEO sees Reopen', r['closed'] and not r['reopenBtnFin'] and r['reopenBtnCeo'])
    pg.evaluate("() => { document.body.classList.add('authed'); const l = document.querySelector('#loginRoot'); if (l) l.innerHTML = ''; document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); as('finance_manager'); UI.page = 'finance'; UI.tab.finance = 'export'; render(true); }"); pg.wait_for_timeout(200)
    pg.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'export.png'), full_page=False)
    pg.evaluate("() => { UI.tab.finance = 'report'; render(true); }"); pg.wait_for_timeout(200)
    pg.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report.png'), full_page=False)
    # ---------- finance opens and downloads files kept on the payment, the clearance and the settlement ----------
    r = pg.evaluate("""async () => {
      const o = { opened: [], fail: 0 }; as('finance_manager');
      const D = 'data:application/pdf;base64,JVBERi0xLjQK';
      const mk = n => ({ id: 'F-t' + n, name: n + '.pdf', type: 'application/pdf', size: 9, kind: 'attach', data: D });
      const c = DB.requests.find(x => x.id === CUS);
      c.payment = { ...(c.payment || {}), files: [mk('pay')] }; c.clear = { ...(c.clear || {}), files: [mk('clr')] }; c.settle = { ...(c.settle || {}), files: [mk('set')] }; c.files = [mk('req')];
      const click = HTMLAnchorElement.prototype.click, wo = window.open; window.open = () => null; HTMLAnchorElement.prototype.click = function () { o.opened.push((this.download ? 'dl:' : 'view:') + this.href.slice(0, 5)); };
      const tst = window.toast; window.toast = (m, k) => { if (k === 'bad') o.fail++; };
      for (const n of ['req', 'pay', 'clr', 'set']) { await openFileAct('F-t' + n, false); await openFileAct('F-t' + n, true); }
      await openFileAct('F-nothere', false);
      HTMLAnchorElement.prototype.click = click; window.open = wo; window.toast = tst;
      A_.reqDetail({ id: c.id }); const m = document.querySelector('.modal'); o.btns = m ? m.querySelectorAll('[data-act=openFile],[data-act=dlFile]').length : 0; closeModal();
      return o; }""")
    check('finance opens and downloads request, payment, clearance and settlement files', len(r['opened']) == 8 and sum(x.startswith('dl:') for x in r['opened']) == 4, json.dumps(r))
    check('a missing file says so instead of doing nothing', r['fail'] == 1, json.dumps(r))
    # the live site (served as text here: the test browser saves PDFs instead of showing them): the file sits in storage and opens through a short-lived signed link
    pg.context.route('https://files.test/**', lambda r: r.fulfill(status=200, content_type='text/plain', body=b'file'))
    with pg.expect_popup() as pop:
        pg.evaluate("""() => { const c = DB.requests.find(x => x.id === CUS);
          c.payment.files = [{ id: 'F-tlive', name: 'live.pdf', type: 'application/pdf', size: 9, kind: 'attach', path: 'staff/req/F-tlive-live.pdf' }];
          window.__sbKeep = sb; sb = { storage: { from: () => ({ createSignedUrl: async (p) => { await new Promise(r => setTimeout(r, 300)); return { data: { signedUrl: 'https://files.test/' + p } }; } }) } };
          return openFileAct('F-tlive', false).finally(() => { sb = window.__sbKeep; }); }""")
    pp = pop.value; pp.wait_for_timeout(1000); check('"View" on a stored file opens it in a new tab even after waiting for the link', pp.url.startswith('https://files.test/staff/req/F-tlive'), pp.url); pp.close()
    check('no script errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} checks passed'); sys.exit(0 if all(results) else 1)
