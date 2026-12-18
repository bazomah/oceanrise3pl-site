"""Dashboard side of fleet phase 2: the accident files for the fleet manager, HR and finance.
Runs the dashboard without a server; the database functions are replaced by a recorder."""
import os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8110; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
PDF = {'name': 'doc.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n%test\n'}
BASE_ACC = {'kind': 'accident', 'status': 'open', 'opened': '2026-12-18', 'reportedAt': '2026-12-18T08:00:00Z', 'by': 'مندوب', 'vehicleId': 'V-001', 'plate': 'أ ب ج 123', 'injury': False,
            'damage': {'zones': ['back', 'right'], 'severity': 'medium', 'drivable': True}, 'how': {'type': 'rear', 'otherPlate': 'د هـ و 9'}, 'desc': 'صدموني من ورا', 'loc': {'lat': 24.7, 'lng': 46.6},
            'photos': [{'id': 'F-p1', 'name': 'front.jpg', 'path': 'E-001/mnt/F-p1.jpg', 'side': 'front', 'size': 1000}], 'tech': {'name': 'فني الصيانة'},
            'tri': {'corrected': 'توقفت عند الإشارة فاصطدمت بي مركبة من الخلف.', 'notes': 'ضرر في الصدام', 'drivable': True, 'tow': False, 'by': 'فني الصيانة'}}
A1 = dict(BASE_ACC, id='A-001', stage='fleet')
A2 = dict(BASE_ACC, id='A-002', stage='hr', fleet={'reportType': 'najm', 'reportNo': 'NJ-1', 'estimate': 4500, 'fault': 25, 'by': 'مدير الأسطول', 'at': '2026-12-18T09:00:00Z', 'docs': {'registration': [{'id': 'F-r', 'name': 'r.pdf', 'path': 'staff/acc/r.pdf'}]}})
A3 = dict(BASE_ACC, id='A-003', stage='finance', hr={'claimNo': 'CL-9', 'insurer': 'تأمين', 'compensation': True, 'by': 'HR', 'at': '2026-12-18T10:00:00Z'})
A4 = dict(BASE_ACC, id='A-004', stage='closed', status='closed', outcome='company_fault')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(viewport={'width': 1300, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    pg.evaluate("""(rows) => { SRV.on = false; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar';
      window.as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active' && !x.empId); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
      DB.vehicles = [{ id: 'V-001', type: 'هايلكس', plate: 'أ ب ج 123', status: 'ready', drivers: [], log: [] }];
      ACC.rows = rows; window.__rpc = [];
      sb = { rpc: async (name, args) => { window.__rpc.push({ name, args });
        if (name === 'acc_company_docs') return { data: { docs: { cr: [{ id: 'F-cr', name: 'cr.pdf', path: 'staff/acc/cr.pdf' }], vat: [{ id: 'F-v', name: 'v.pdf', path: 'staff/acc/v.pdf' }], iban: [{ id: 'F-i', name: 'i.pdf', path: 'staff/acc/i.pdf' }], address: [{ id: 'F-a', name: 'a.pdf', path: 'staff/acc/a.pdf' }] } }, error: null };
        const a = ACC.rows.find(x => x.id === args.p_id);
        const next = { acc_fleet: args.p_fault === 100 ? 'closed' : 'hr', acc_hr: args.p_compensation ? 'finance' : 'closed', acc_finance: 'closed' }[name];
        return { data: Object.assign({}, a, { stage: next, status: next === 'closed' ? 'closed' : 'open' }), error: null }; } }; }""", [A1, A2, A3, A4])

    # ---------- fleet manager ----------
    pg.evaluate("() => { as('fleet_manager'); UI.tab.fleet = 'accidents'; go('fleet'); }"); pg.wait_for_timeout(400)
    tabs = pg.inner_text('#view .tabs') if pg.locator('#view .tabs').count() else pg.inner_text('#view')
    check('fleet: "accidents" tab with the count waiting for the fleet', 'الحوادث' in tabs)
    ids = pg.eval_on_selector_all('#view .rq [data-act=accDetail]', 'e => e.map(x => x.dataset.id)')
    check('fleet: the one waiting for the fleet comes first, closed last', ids[0] == 'A-001' and ids[-1] == 'A-004', str(ids))
    check('fleet: action only on the file at its step', pg.locator('#view [data-act=accStep]').count() == 1 and pg.locator('#view [data-act=accStep][data-id="A-001"]').count() == 1)
    card = pg.inner_text('#view .rq:has([data-id="A-001"])')
    check('fleet: card shows stage, damage and the approved description', 'لدى الأسطول' in card and 'ضرر متوسط' in card and 'توقفت عند الإشارة' in card, card[:300])
    pg.evaluate("() => A_.accDetail({ id: 'A-001' })"); pg.wait_for_timeout(300)
    md = pg.inner_text('#modalRoot')
    check('detail: courier report and technician review', all(x in md for x in ['بلاغ المندوب', 'الخلف', 'صدمته مركبة من الخلف', 'د هـ و 9', 'مراجعة الفني', 'الوصف المعتمد', 'ضرر في الصدام', 'فتح في الخرائط', 'front.jpg']), md[:600])
    pg.screenshot(path=os.path.join(HERE, 'acc-dash-detail.png'))
    pg.evaluate("() => closeModal()")
    pg.evaluate("() => A_.accStep({ id: 'A-001' })"); pg.wait_for_timeout(300)
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('fleet: the four papers are required', not [r for r in pg.evaluate('window.__rpc') if r['name'] == 'acc_fleet'] and pg.locator('#modalRoot .filepick.err').count() == 4)
    for k in ['registration', 'license', 'report', 'estimate']:
        pg.set_input_files(f'#modalRoot input[data-fp={k}]', dict(PDF, name=k + '.pdf'))
    pg.select_option('#f-reportType', 'traffic'); pg.fill('#f-reportNo', 'TR-55'); pg.fill('#f-estAmount', '3200'); pg.select_option('#f-fault', '25')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(800)
    r = [x for x in pg.evaluate('window.__rpc') if x['name'] == 'acc_fleet']
    a = r[0]['args'] if r else {}
    check('fleet: saved with the four papers, report type and number, estimate, fault 25%', r and sorted(a['p_docs'].keys()) == ['estimate', 'license', 'registration', 'report'] and all(len(v) == 1 for v in a['p_docs'].values()) and a['p_report_type'] == 'traffic' and a['p_report_no'] == 'TR-55' and a['p_estimate'] == 3200 and a['p_fault'] == 25, json.dumps(a)[:300])
    check('fleet: file moved on to HR', pg.evaluate("() => ACC.rows.find(x => x.id === 'A-001').stage") == 'hr' and pg.locator('#modalRoot .modal').count() == 0)

    # ---------- HR ----------
    pg.evaluate("() => { as('hr_manager'); UI.tab.people = 'accidents'; go('people'); }"); pg.wait_for_timeout(400)
    check('HR: "accident claims" tab in the people page', 'مطالبات الحوادث' in pg.inner_text('#view'))
    check('HR: can act on files waiting for HR only', pg.locator('#view [data-act=accStep]').count() == 2 and pg.locator('#view [data-act=accStep][data-id="A-003"]').count() == 0)
    pg.evaluate("() => A_.accStep({ id: 'A-002' })"); pg.wait_for_timeout(500)
    check('HR: saved company papers offered (not required again)', 'محفوظة' in pg.inner_text('#modalRoot') and pg.evaluate("() => MODAL.fields.filter(f => f.type === 'files' && f.req).length") == 0)
    pg.set_input_files('#modalRoot input[data-fp=iban]', dict(PDF, name='new-iban.pdf'))
    pg.fill('#f-claimNo', 'CLM-12'); pg.fill('#f-insurer', 'شركة التأمين'); pg.select_option('#f-comp', '1')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(800)
    r = [x for x in pg.evaluate('window.__rpc') if x['name'] == 'acc_hr']
    a = r[0]['args'] if r else {}
    check('HR: claim confirmed with saved papers and the replaced IBAN letter', r and a['p_docs']['cr'][0]['id'] == 'F-cr' and a['p_docs']['iban'][0]['name'] == 'new-iban.pdf' and a['p_claim_no'] == 'CLM-12' and a['p_compensation'] is True, json.dumps(a)[:400])

    # ---------- finance ----------
    pg.evaluate("() => { as('finance_manager'); UI.tab.finance = 'accidents'; go('finance'); }"); pg.wait_for_timeout(400)
    check('finance: "accident compensation" tab', 'تعويضات الحوادث' in pg.inner_text('#view'))
    pg.evaluate("() => A_.accStep({ id: 'A-003' })"); pg.wait_for_timeout(300)
    pg.fill('#f-amount', '0'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('finance: amount must be above zero', not [x for x in pg.evaluate('window.__rpc') if x['name'] == 'acc_finance'])
    pg.fill('#f-amount', '4500'); pg.fill('#f-ref', 'TRX-1'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(600)
    r = [x for x in pg.evaluate('window.__rpc') if x['name'] == 'acc_finance']
    check('finance: compensation recorded', r and r[0]['args']['p_amount'] == 4500 and r[0]['args']['p_ref'] == 'TRX-1', json.dumps(r)[:200])
    pg.evaluate("() => A_.accDetail({ id: 'A-004' })"); pg.wait_for_timeout(300)
    check('closed file shows the outcome', 'الخطأ 100% على سائق الشركة' in pg.inner_text('#modalRoot'))
    pg.evaluate("() => closeModal()")
    # someone with view only (ops manager) sees no actions
    pg.evaluate("() => { as('ops_manager'); UI.tab.fleet = 'accidents'; go('fleet'); }"); pg.wait_for_timeout(400)
    check('view-only role: no action buttons', pg.locator('#view [data-act=accStep]').count() == 0)
    pg.evaluate("() => { as('fleet_manager'); UI.tab.fleet = 'accidents'; go('fleet'); }"); pg.wait_for_timeout(400)
    pg.screenshot(path=os.path.join(HERE, 'acc-dash-list.png'))
    check('no page errors', not errs, str(errs)[:300])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); raise SystemExit(0 if all(results) else 1)
