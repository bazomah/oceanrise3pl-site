"""Built-in date picker: opens on the field's date or on today, on desktop and on a tablet or phone."""
import os, threading, http.server, functools, datetime
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); PORT = 8109; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
T = datetime.date.today(); TD = T.isoformat()
SETUP = """() => { SRV.on = false; DB.users.push({ id: 'U-HR', name: 'HR', role: 'hr_manager', status: 'active', empId: '' }); CUR = 'U-HR';
  document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar'; applyLang && applyLang(); go('people'); }"""
def run(device):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(**device); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
        pg.add_init_script("localStorage.setItem('or5_lang','ar')")
        pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
        pg.evaluate(SETUP.replace('applyLang && applyLang();', '')); pg.wait_for_timeout(400)
        return b, pg, errs
    return None
with sync_playwright() as p:
    for name, dev in [('desktop', {'viewport': {'width': 1300, 'height': 900}}), ('tablet', {'viewport': {'width': 1024, 'height': 1366}, 'has_touch': True, 'is_mobile': True}), ('phone', {'viewport': {'width': 390, 'height': 844}, 'has_touch': True, 'is_mobile': True})]:
        b = p.chromium.launch(); ctx = b.new_context(**dev); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
        pg.add_init_script("localStorage.setItem('or5_lang','ar')")
        pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
        pg.evaluate(SETUP.replace('applyLang && applyLang();', '')); pg.wait_for_timeout(400)
        tap = (lambda sel: pg.tap(sel)) if dev.get('has_touch') else (lambda sel: pg.click(sel))
        pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(500)
        el = '#f-iqamaExpiry'
        check(f'{name}: date fields are taken over (read-only, no device picker)', pg.evaluate(f"() => {{ const e = document.querySelector('{el}'); return e.readOnly && e.dataset.dp === '1'; }}"))
        pg.locator(el).scroll_into_view_if_needed(); tap(el); pg.wait_for_timeout(300)
        got = pg.evaluate("() => DP.box ? [+DP.box.querySelector('[data-dps=m]').value, +DP.box.querySelector('[data-dps=y]').value, (DP.box.querySelector('.dpd.today') || {}).dataset?.d] : null")
        check(f'{name}: an empty field opens on today\'s month, today marked', got == [T.month - 1, T.year, TD], str(got))
        if name == 'phone': check('phone: shown as a sheet at the bottom', pg.evaluate("() => DP.box.classList.contains('sheet')"))
        pg.screenshot(path=os.path.join(HERE, f'{name}-open.png'))
        target = T.replace(day=15).isoformat()
        tap(f'#dp .dpd[data-d="{target}"]'); pg.wait_for_timeout(250)
        check(f'{name}: picking a day fills the field and closes', pg.input_value(el) == target and pg.locator('#dp').count() == 0, pg.input_value(el))
        tap(el); pg.wait_for_timeout(250)
        check(f'{name}: reopens on the chosen date', pg.locator('#dp .dpd.sel').get_attribute('data-d') == target)
        tap('#dp [data-dpn="1"]'); pg.wait_for_timeout(150)
        nm = (T.replace(day=1) + datetime.timedelta(days=32)).replace(day=3)
        tap(f'#dp .dpd[data-d="{nm.isoformat()}"]'); pg.wait_for_timeout(250)
        check(f'{name}: next month works', pg.input_value(el) == nm.isoformat(), pg.input_value(el))
        tap(el); pg.wait_for_timeout(250)
        pg.select_option('#dp [data-dps=y]', '2029'); pg.select_option('#dp [data-dps=m]', '1'); pg.wait_for_timeout(150)
        tap('#dp .dpd[data-d="2029-02-28"]'); pg.wait_for_timeout(250)
        check(f'{name}: month and year lists jump far ahead', pg.input_value(el) == '2029-02-28')
        tap(el); pg.wait_for_timeout(250); tap('#dp [data-dpx="clear"]'); pg.wait_for_timeout(200)
        check(f'{name}: clear empties the field', pg.input_value(el) == '')
        tap(el); pg.wait_for_timeout(250); tap('#dp [data-dpx="today"]'); pg.wait_for_timeout(200)
        check(f'{name}: today button', pg.input_value(el) == TD)
        tap(el); pg.wait_for_timeout(250); pg.mouse.click(5, 5); pg.wait_for_timeout(200)
        check(f'{name}: tapping outside closes without changing', pg.locator('#dp').count() == 0 and pg.input_value(el) == TD)
        pg.evaluate("() => closeModal()")
        b.close()
    # limits and the keyboard (desktop)
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1300, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    pg.evaluate(SETUP.replace('applyLang && applyLang();', '')); pg.wait_for_timeout(300)
    pg.evaluate("() => { const i = document.createElement('input'); i.type = 'date'; i.id = 'lim'; i.className = 'in'; i.min = '2026-03-05'; i.max = '2026-03-20'; i.style.cssText = 'position:fixed;top:120px;left:300px;width:200px;z-index:99'; document.body.appendChild(i); window.__chg = 0; i.addEventListener('change', () => window.__chg++); }")
    pg.wait_for_timeout(100); pg.click('#lim'); pg.wait_for_timeout(250)
    st = pg.evaluate("() => [DP.y, DP.m, document.querySelector('#dp .dpd[data-d=\"2026-03-04\"]').disabled, document.querySelector('#dp .dpd[data-d=\"2026-03-21\"]').disabled, document.querySelector('#dp .dpd[data-d=\"2026-03-10\"]').disabled]")
    check('limits: opens inside the allowed range; days outside are disabled', st == [2026, 2, True, True, False], str(st))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check('Escape closes', pg.locator('#dp').count() == 0)
    pg.focus('#lim'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    check('keyboard: open, move a week, pick; change event fired', pg.input_value('#lim') == '2026-03-12' and pg.evaluate("() => window.__chg") == 1, pg.input_value('#lim'))
    # form validation still reads the value
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(400)
    pg.fill('#f-name', 'اختبار التاريخ'); pg.fill('#f-iqamaNo', '2555555555')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('a required date left empty still stops the save', pg.locator('#modalRoot').count() == 1 and not pg.evaluate("() => DB.employees.some(e => e.name === 'اختبار التاريخ')"))
    pg.locator('#f-iqamaExpiry').scroll_into_view_if_needed(); pg.click('#f-iqamaExpiry'); pg.wait_for_timeout(200); pg.click('#dp [data-dpx="today"]'); pg.wait_for_timeout(150)
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    check('after picking, the employee saves with that date', pg.evaluate(f"() => (DB.employees.find(e => e.name === 'اختبار التاريخ') || {{}}).iqamaExpiry") == TD)
    check('no page errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
