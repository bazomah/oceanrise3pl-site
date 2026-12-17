"""Dashboard side of the fleet app (phase 1): technician employees (M- numbers, technician account role),
the role in the permissions page, and the maintenance cards of reports made in the mobile app."""
import os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8109; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(viewport={'width': 1300, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => { SRV.on = false; DB.users.push({ id: 'U-HR', name: 'HR', role: 'hr_manager', status: 'active', empId: '' }); CUR = 'U-HR';
      DB.employees = [{ id: 'E-001', name: 'موظف', dept: 'operations', iqamaNo: '2111111111', iqamaExpiry: '2027-06-01', annual: 21 }, { id: 'C-001', kind: 'courier', name: 'مندوب', dept: 'operations', iqamaNo: '2222222222', iqamaExpiry: '2027-06-01', annual: 21 }];
      DB.seq.emp = 1; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar'; go('people'); }""")
    pg.wait_for_timeout(400)
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(400)
    opts = pg.eval_on_selector_all('#f-kind option', 'e => e.map(x => x.value + ":" + x.textContent)')
    check('employee type offers "maintenance technician — M"', any(o.startswith('technician:') and 'M' in o for o in opts), str(opts))
    pg.select_option('#f-kind', 'technician'); pg.fill('#f-name', 'فني الصيانة'); pg.fill('#f-iqamaNo', '2555555555')
    pg.evaluate("() => { const e = document.querySelector('#f-iqamaExpiry'); e.value = '2027-08-01'; e.dispatchEvent(new Event('change', { bubbles: true })); }")
    check('technician: rider ID hidden', pg.evaluate("() => !!document.querySelector('#f-rider').closest('[hidden]')"))
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(500)
    e = pg.evaluate("() => DB.employees.find(x => x.name === 'فني الصيانة')")
    check('technician saved with number M-001', e and e['id'] == 'M-001' and e['kind'] == 'technician', str(e))
    roles = pg.evaluate("""async () => { const got = []; window.createAccount = async o => { got.push([o.empId, o.role]); }; SRV.on = false;
      await provisionEmployee(DB.employees.find(x => x.id === 'M-001')); await provisionEmployee(DB.employees.find(x => x.id === 'C-001')); return got; }""")
    check('accounts: technician → technician role (courier unchanged)', roles == [['M-001', 'technician'], ['C-001', 'courier']], str(roles))
    check('technician counted as a field account', pg.evaluate("() => isField({ role: 'technician' }) && ROLES.includes('technician')"))
    check('existing roles\' permissions unchanged', pg.evaluate("() => JSON.stringify(seedPerms().courier) === JSON.stringify({ overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'none', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' }) && seedPerms().fleet_manager.fleet === 'full'"))
    check('technician permissions: fleet view only', pg.evaluate("() => { const t = seedPerms().technician; return t.fleet === 'view' && Object.entries(t).filter(([k, v]) => v !== 'none').map(([k]) => k).sort().join() === 'alerts,fleet,portal'; }"))
    # a report from the mobile app, inspected by the technician
    pg.evaluate("""() => { const CEO = DB.users.find(u => u.role === 'ceo'); CUR = CEO.id;
      DB.vehicles = [{ id: 'V-001', type: 'هايلكس', plate: 'أ ب ج 123', status: 'maintenance', drivers: [], log: [] }];
      DB.maint = [{ id: 'M-004', kind: 'breakdown', cat: 'battery', issue: 'المركبة لا تعمل', vehicleId: 'V-001', priority: 'high', status: 'open', stage: 'part', source: 'app', opened: '2026-12-18', accepted: '2026-12-18', by: 'مندوب', byUser: 'x',
        loc: { lat: 24.71, lng: 46.67 }, tech: { name: 'فني الصيانة' }, assignedName: 'فني الصيانة', technician: 'فني الصيانة',
        inspect: { fault: 'battery', action: 'part', part: 'بطارية 70 أمبير', notes: 'تالفة' }, files: [] }];
      UI.tab.fleet = 'maint'; go('fleet'); }""")
    pg.wait_for_timeout(500)
    card = pg.inner_text('#view .rq')
    check('maintenance card: kind and technician step chips', 'تعطّل على الطريق' in card and 'بانتظار قطعة غيار' in card, card[:300])
    check('maintenance card: reporter and technician shown', 'مندوب' in card and 'فني الصيانة' in card)
    pg.evaluate("() => A_.maintDetail({ id: 'M-004' })"); pg.wait_for_timeout(400)
    md = pg.inner_text('#modalRoot')
    check('details: fault, action, part, notes, location link', all(x in md for x in ['البطارية', 'تحتاج إلى قطعة غيار', 'بطارية 70 أمبير', 'تالفة', 'فتح في الخرائط']), md[:500])
    href = pg.evaluate("() => (document.querySelector('#modalRoot a[href*=\"google.com/maps\"]') || {}).href || ''")
    check('details: map link points at the report location', '24.71%2C46.67' in href, href)
    pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'dash-maint.png'))
    pg.evaluate("() => closeModal()")
    pg.evaluate("() => go('users')"); pg.wait_for_timeout(400)
    check('permissions page has the technician column', 'فني صيانة' in pg.inner_text('#view'))
    check('no page errors', not errs, str(errs)[:300])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); raise SystemExit(0 if all(results) else 1)
