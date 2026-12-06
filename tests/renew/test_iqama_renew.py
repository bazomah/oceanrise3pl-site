"""Residency (iqama) renewal: 3, 6, 9 or 12 months; other documents keep their periods (local test mode, fake data)."""
import os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8151; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => { SRV.on = false; const u = DB.users.find(x => x.role === 'ceo' && x.status === 'active'); CUR = u.id; LANG = 'ar';
      DB.employees = DB.employees.filter(e => e.id !== 'E-951'); DB.employees.push({ id: 'E-951', name: 'موظف تجريبي', job: 'مندوب', dept: 'operations', annual: 21, nationality: 'non', iqamaNo: '2999999999', iqamaExpiry: '2027-01-10', driverNo: '1', driverExpiry: '2027-01-10' });
      document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); render(); }""")
    opts = lambda: pg.evaluate("() => [...document.querySelectorAll('#f-months option')].map(o => o.textContent)")
    pg.evaluate("() => A_.renewDoc({ id: 'E-951', k: 'iqama' })"); pg.wait_for_timeout(300)
    o = opts()
    check('iqama: 3, 6, 9 and 12 months (and a date), nothing longer', o[:4] == ['3 أشهر', '6 أشهر', '9 أشهر', '12 شهراً'] and len(o) == 5 and not any('24' in x or '36' in x for x in o), str(o))
    check('iqama: 12 months chosen by default', pg.evaluate("() => document.querySelector('#f-months').value") == '12')
    pg.select_option('#f-months', '3'); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(300)
    check('3 months from the current expiry: 10 Apr 2027', pg.evaluate("() => emp('E-951').iqamaExpiry") == '2027-04-10')
    pg.evaluate("() => A_.renewDoc({ id: 'E-951', k: 'iqama' })"); pg.wait_for_timeout(300)
    pg.select_option('#f-months', ''); pg.evaluate("() => { document.querySelector('#f-date').value = '2029-01-01'; }"); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(300)
    check('a typed date beyond 12 months is refused', 'تجديد الإقامة من 3 أشهر إلى 12 شهراً فقط' in pg.evaluate("() => document.body.textContent") and pg.evaluate("() => emp('E-951').iqamaExpiry") == '2027-04-10')
    pg.evaluate("() => { document.querySelector('#f-date').value = '2027-05-01'; }"); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(300)
    check('a typed date under 3 months is refused', pg.evaluate("() => emp('E-951').iqamaExpiry") == '2027-04-10')
    pg.evaluate("() => { document.querySelector('#f-date').value = '2027-12-01'; }"); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(300)
    check('a typed date inside 3 to 12 months is saved', pg.evaluate("() => emp('E-951').iqamaExpiry") == '2027-12-01')
    pg.evaluate("() => A_.renewDoc({ id: 'E-951', k: 'driver' })"); pg.wait_for_timeout(300)
    o = opts()
    check('driving licence keeps 6, 12, 24 and 36 months', any('24' in x for x in o) and any('36' in x for x in o), str(o))
    pg.evaluate("() => closeModal()"); LANGEN = pg.evaluate("() => { LANG = 'en'; A_.renewDoc({ id: 'E-951', k: 'iqama' }); return [...document.querySelectorAll('#f-months option')].map(o => o.textContent); }")
    check('English labels', LANGEN[:4] == ['3 months', '6 months', '9 months', '12 months'], str(LANGEN))
    check('no page errors', not errs, errs[:3])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
