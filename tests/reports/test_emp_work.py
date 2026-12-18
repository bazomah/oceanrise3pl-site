"""Reports page: employee work report (attendance + actions in the system). The dashboard runs without a server;
the two reads (att_days, audit_log) are answered by a stub that records the filters asked for."""
import os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8111; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
DAYS = [
    {'d': '2026-12-14', 'status': 'present', 'first_in': '2026-12-14T05:10:00Z', 'last_out': '2026-12-14T14:00:00Z', 'worked_min': 530, 'expected_min': 480, 'late_min': 10, 'early_min': 0, 'ot_min': 50, 'open': False, 'missing_out': False, 'auto_out': False, 'adjusted': False},
    {'d': '2026-12-15', 'status': 'present', 'first_in': '2026-12-15T05:00:00Z', 'last_out': '2026-12-15T14:00:00Z', 'worked_min': 480, 'expected_min': 480, 'late_min': 0, 'early_min': 0, 'ot_min': 0, 'open': False, 'missing_out': False, 'auto_out': True, 'adjusted': False},
    {'d': '2026-12-16', 'status': 'absent', 'first_in': None, 'last_out': None, 'worked_min': 0, 'expected_min': 480, 'late_min': 0, 'early_min': 0, 'ot_min': 0, 'open': False, 'missing_out': False, 'auto_out': False, 'adjusted': False},
    {'d': '2026-12-17', 'status': 'leave', 'first_in': None, 'last_out': None, 'worked_min': 0, 'expected_min': 0, 'late_min': 0, 'early_min': 0, 'ot_min': 0, 'open': False, 'missing_out': False, 'auto_out': False, 'adjusted': False},
]
ACTS = [
    {'id': 1, 'at': '2026-12-14T07:00:00Z', 'tbl': 'requests', 'row_id': 'R-010', 'action': 'insert', 'fields': ['type', 'amount']},
    {'id': 2, 'at': '2026-12-14T08:00:00Z', 'tbl': 'requests', 'row_id': 'R-009', 'action': 'approved', 'fields': ['status']},
    {'id': 3, 'at': '2026-12-15T09:00:00Z', 'tbl': 'maint', 'row_id': 'M-004', 'action': 'status:closed', 'fields': ['status', 'closed']},
    {'id': 4, 'at': '2026-12-15T10:00:00Z', 'tbl': 'vehicles', 'row_id': 'V-001', 'action': 'update', 'fields': ['log']},
]
STUB = """(cfg) => { window.__q = [];
  const chain = (table) => { const q = { table, f: [] }; window.__q.push(q);
    const o = { select: s => (q.sel = s, o), eq: (k, v) => (q.f.push(['eq', k, v]), o), gte: (k, v) => (q.f.push(['gte', k, v]), o), lte: (k, v) => (q.f.push(['lte', k, v]), o), lt: (k, v) => (q.f.push(['lt', k, v]), o),
      order: () => o, limit: () => o, then: (res, rej) => Promise.resolve(cfg[table] === 'deny' ? { data: null, error: { code: '42501' } } : { data: cfg[table], error: null }).then(res, rej) };
    return o; };
  sb = { from: chain, rpc: async () => ({ data: null, error: { code: "x" } }), channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {} }; SRV.on = true; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(viewport={'width': 1300, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => { SRV.on = false; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar';
      window.as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active' && !x.empId); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
      DB.employees = [{ id: 'E-007', name: 'سارة', job: 'محاسبة', dept: 'admin', iqamaNo: '1', iqamaExpiry: '2027-01-01', annual: 21 }, { id: 'E-008', name: 'بلا حساب', dept: 'operations' }];
      DB.users.push({ id: 'U-SARA', name: 'سارة', role: 'accountant', status: 'active', empId: 'E-007', username: 'e-007' });
      as('ceo'); go('reports'); }""")
    pg.wait_for_timeout(400)
    check('reports page: new "employee work report" card', 'تقرير أعمال الموظف' in pg.inner_text('#view') and pg.locator('#view [data-act=empWork]').count() == 1)
    pg.evaluate(STUB, {'att_days': DAYS, 'audit_log': ACTS})
    pg.click('#view [data-act=empWork]'); pg.wait_for_timeout(300)
    opts = pg.eval_on_selector_all('#f-who option', 'e => e.map(x => x.value)')
    check('chooser lists employees (and accounts without an employee record)', 'E-007' in opts and 'E-008' in opts and any(o.startswith('U:') for o in opts), str(opts)[:200])
    check('period defaults to this month up to today', pg.input_value('#f-from').endswith('-01') and pg.input_value('#f-to') == pg.evaluate('today()'))
    pg.select_option('#f-who', 'E-007'); pg.evaluate("() => { document.querySelector('#f-from').value = '2026-12-14'; }"); pg.evaluate("() => { document.querySelector('#f-to').value = '2026-12-17'; }")
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(800)
    q = pg.evaluate('window.__q')
    att = next((x for x in q if x['table'] == 'att_days'), {}); aud = next((x for x in q if x['table'] == 'audit_log'), {})
    check('reads attendance of that employee for the period', ['eq', 'emp_id', 'E-007'] in att.get('f', []) and ['gte', 'd', '2026-12-14'] in att.get('f', []) and ['lte', 'd', '2026-12-17'] in att.get('f', []), json.dumps(att))
    check('reads the actions of his account for the period (Riyadh days)', ['eq', 'user_id', 'U-SARA'] in aud.get('f', []) and ['gte', 'at', '2026-12-14T00:00:00+03:00'] in aud.get('f', []) and ['lt', 'at', '2026-12-18T00:00:00+03:00'] in aud.get('f', []), json.dumps(aud))
    html = pg.evaluate('LAST_PRINT')
    check('report opens in the print preview', pg.locator('#pvov').count() == 1 and 'تقرير أعمال الموظف' in html)
    check('attendance totals: 2 present, 1 absent, 1 leave, 1 late, 1 auto check-out', all(x in html for x in ['<b>2</b><span>أيام الحضور', '<b>1</b><span>أيام الغياب', '<b>1</b><span>إجازات وأعذار', '<b>1</b><span>انصراف تلقائي']) and '1 · 10 د' in html, '')
    check('attendance per day with notes (late, overtime, auto check-out)', 'تأخير 10 د' in html and 'إضافي 50 د' in html and 'انصراف تلقائي' in html and 'غائب' in html)
    check('work in the system: 4 actions over 2 days, by section', '<b>4</b><span>عدد العمليات' in html and '<b>2</b><span>أيام النشاط' in html and 'الطلبات' in html and 'الصيانة' in html and 'R-010' in html and 'اعتماد' in html, '')
    open(os.path.join(HERE, 'emp-work.html'), 'w').write(html)
    pg.evaluate("() => document.getElementById('pvov').remove()")
    # CSV
    pg.evaluate("() => { window.__csv = null; const keep = downloadCSV; window.downloadCSV = (n, r) => { window.__csv = { n, r }; }; }")
    pg.evaluate("() => { downloadCSV = (n, r) => { window.__csv = { n, r }; }; }")
    pg.click('#view [data-act=empWork]'); pg.wait_for_timeout(300)
    pg.select_option('#f-who', 'E-007'); pg.evaluate("() => { document.querySelector('#f-from').value = '2026-12-14'; }"); pg.evaluate("() => { document.querySelector('#f-to').value = '2026-12-17'; }"); pg.select_option('#f-fmt', 'csv')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(600)
    c = pg.evaluate('window.__csv')
    check('CSV: both parts, one row per day and per action', c and 'E-007' in c['n'] and sum(1 for r in c['r'] if r and r[0] in ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']) == 4 and sum(1 for r in c['r'] if len(r) == 5 and r[2] in ['R-010', 'R-009', 'M-004', 'V-001']) == 4, json.dumps(c)[:300] if c else 'none')
    # HR: attendance yes, activity log not allowed
    pg.evaluate("() => { as('hr_manager'); go('reports'); }"); pg.wait_for_timeout(300)
    check('HR manager also has the card', pg.locator('#view [data-act=empWork]').count() == 1)
    pg.evaluate(STUB, {'att_days': DAYS, 'audit_log': 'deny'})
    pg.click('#view [data-act=empWork]'); pg.wait_for_timeout(300); pg.select_option('#f-who', 'E-007'); pg.evaluate("() => { document.querySelector('#f-from').value = '2026-12-14'; }"); pg.evaluate("() => { document.querySelector('#f-to').value = '2026-12-17'; }")
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(700)
    html = pg.evaluate('LAST_PRINT')
    check('HR: attendance shown, activity says it is for the chief executive only', 'أيام الحضور' in html and 'للمدير التنفيذي فقط' in html)
    pg.evaluate("() => document.getElementById('pvov') && document.getElementById('pvov').remove()")
    # employee without an account
    pg.evaluate("() => as('ceo')"); pg.evaluate(STUB, {'att_days': [], 'audit_log': []})
    pg.click('#view [data-act=empWork]'); pg.wait_for_timeout(300); pg.select_option('#f-who', 'E-008'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(600)
    html = pg.evaluate('LAST_PRINT')
    check('employee without an account: says so, no audit read', 'لا يوجد حساب في النظام' in html and not [x for x in pg.evaluate('window.__q') if x['table'] == 'audit_log'])
    pg.evaluate("() => document.getElementById('pvov') && document.getElementById('pvov').remove()")
    # roles without the report
    pg.evaluate("() => { as('fleet_manager'); go('reports'); }"); pg.wait_for_timeout(300)
    check('roles without the report do not see the card', pg.locator('#view [data-act=empWork]').count() == 0)
    check('no page errors', not errs, str(errs)[:300])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); raise SystemExit(0 if all(results) else 1)
