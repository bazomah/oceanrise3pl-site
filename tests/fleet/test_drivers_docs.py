"""Fleet page: drivers' papers tab (driver card, residence permit, Ajeer) — dashboard without a server."""
import os, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); PORT = 8112; results = []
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
    pg.evaluate("""() => { SRV.on = false; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar';
      window.as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active' && !x.empId); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
      const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return iso(x); };
      DB.employees = [
        { id: 'C-001', kind: 'courier', name: 'ابو مكة', nationality: 'non', driverNo: 'DC-1', driverExpiry: d(200), iqamaNo: '2671', iqamaExpiry: d(-5), ajeerNo: 'AJ-1', ajeerExpiry: d(100), phone: '0530' },
        { id: 'C-002', kind: 'courier', name: 'سعودي', nationality: 'sa', driverNo: 'DC-2', driverExpiry: d(10) },
        { id: 'C-003', kind: 'courier', name: 'ناقص', nationality: 'non', iqamaNo: '2', iqamaExpiry: d(300), ajeerExpiry: d(300) },
        { id: 'C-004', kind: 'courier', name: 'سليم', nationality: 'non', driverNo: 'DC-4', driverExpiry: d(300), iqamaExpiry: d(300), ajeerExpiry: d(300) },
        { id: 'E-001', name: 'موظف مكتب', nationality: 'non', iqamaExpiry: d(-1) },
        { id: 'E-002', name: 'موظف بمركبة', nationality: 'sa', driverExpiry: d(400) } ];
      DB.vehicles = [{ id: 'V-001', type: 'mazda 6', plate: 'قمد 8698', status: 'ready', drivers: [{ empId: 'C-001', name: 'ابو مكة', active: true }, { empId: 'E-002', name: 'موظف بمركبة', active: true }], log: [] }];
      as('fleet_manager'); UI.tab.fleet = 'drivers'; go('fleet'); }""")
    pg.wait_for_timeout(400)
    tabs = pg.inner_text('#view .tabs')
    check('fleet tabs: vehicles, maintenance, accidents, drivers\' papers', all(x in tabs for x in ['المركبات', 'الصيانة', 'الحوادث', 'أوراق السائقين']), tabs)
    names = pg.eval_on_selector_all('#view tbody tr b', 'e => e.map(x => x.innerText)')
    rows = pg.eval_on_selector_all('#view tbody tr', 'e => e.map(x => x.innerText)')
    check('couriers and anyone with a vehicle are listed; office staff are not', 'موظف مكتب' not in ' '.join(rows) and any('موظف بمركبة' in r for r in rows) and len(rows) == 5, str(len(rows)))
    check('expired first, then missing, then soon, valid last', rows[0].startswith('ابو مكة') and rows[1].startswith('ناقص') and rows[2].startswith('سعودي') and 'سليم' in rows[-1] or 'موظف بمركبة' in rows[-1], str([r[:12] for r in rows]))
    check('expired residence permit shown', 'منتهية' in rows[0] or 'منتهي' in rows[0], rows[0][:200])
    check('missing driver card flagged', 'غير مسجّل' in rows[1])
    check('Saudi: residence permit and Ajeer not needed', rows[2].count('غير مطلوب') == 2)
    check('vehicle shown with its plate', 'قمد 8698' in rows[0])
    check('fleet manager can renew', pg.locator('#view [data-act=renewDoc]').count() > 0)
    pg.click('#view .fchips button[data-v=expired]'); pg.wait_for_timeout(200)
    check('filter: expired only', pg.locator('#view tbody tr').count() == 1)
    pg.screenshot(path=os.path.join(HERE, 'drivers-docs.png'))
    pg.click('#view .fchips button[data-v=all]'); pg.wait_for_timeout(200)
    pg.evaluate("() => { as('ops_manager'); go('fleet'); }"); pg.wait_for_timeout(300)
    check('view-only role: no renew buttons', pg.locator('#view [data-act=renewDoc]').count() == 0 and pg.locator('#view tbody tr').count() == 5)
    check('no page errors', not errs, str(errs)[:300])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); raise SystemExit(0 if all(results) else 1)
