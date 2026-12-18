"""Request portal (v41) in the mobile app, against the mocked Supabase: leave types of the labour law for the courier,
parts and supplies requests for the technician. No real data is touched."""
import json, sys, threading, http.server, functools, time, os, io
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = 8143
BASE = f'http://localhost:{PORT}/app/courier-v2/'
MOCK = open(os.path.join(ROOT, 'tests', 'courier-v2', 'mock-supabase.js')).read()
results = []

def jpeg(color):
    b = io.BytesIO(); Image.new('RGB', (1600, 1200), color).save(b, 'JPEG', quality=80); return b.getvalue()
IMG = {k: {'name': k + '.jpg', 'mimeType': 'image/jpeg', 'buffer': jpeg(c)} for k, c in [('front', (200, 30, 30)), ('back', (30, 200, 30)), ('right', (30, 30, 200)), ('left', (200, 200, 30)), ('x', (90, 90, 90))]}

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def check(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

def new_page(browser, cfg, locale='ar-SA', geo=True):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale=locale, permissions=['geolocation'] if geo else [],
                              geolocation={'latitude': 24.7136, 'longitude': 46.6753, 'accuracy': 15}, service_workers='block')
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.add_init_script('window.__MOCK = ' + json.dumps(cfg) + ';')
    if not geo:
        page.add_init_script("navigator.geolocation.getCurrentPosition = (s, e) => setTimeout(() => e({ code: 1 }), 50);")
    page.add_init_script(MOCK)
    page.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    page.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    return ctx, page, errors

def wait_js(page, expr, timeout=8000):
    end = time.time() + timeout / 1000
    while time.time() < end:
        if page.evaluate(expr): return True
        page.wait_for_timeout(100)
    raise TimeoutError(expr)

def rpcs(page, name):
    return [x for x in page.evaluate('window.__calls') if x['kind'] == 'rpc' and x.get('name') == name]

def real_errors(errs):
    return [e for e in errs if 'fonts.g' not in e and 'net::' not in e and 'ERR_FAILED' not in e]

def sheet_text(page):
    return page.evaluate("(document.getElementById('sheet') || {}).innerText || ''")

TECH_PROFILE = {'id': 'u-tech', 'name': 'فني تجريبي', 'role': 'technician', 'status': 'active', 'emp_id': 'M-901', 'username': 'm-901', 'must_change': False}
def inserts(page): return [x for x in page.evaluate('window.__calls') if x['kind'] == 'from' and x.get('table') == 'requests' and x.get('op') == 'insert']
def setv(page, sel, v): page.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }", [sel, v])
srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome')
    # 1) courier: leave types of the labour law, the law's days checked
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True})
    page.goto(BASE + '#/requests'); page.wait_for_selector('[data-act=newReq]')
    page.click('[data-act=newReq][data-type=general]'); page.wait_for_selector('#sheet'); page.evaluate("() => document.querySelector('[data-sheet-close]').click()")
    page.evaluate("() => { location.hash = '#/home'; }"); page.wait_for_timeout(400)
    page.click('[data-act=newReq][data-type=leave]'); page.wait_for_selector('#sheet #nr')
    kinds = page.eval_on_selector_all('#sheet input[name=kind]', 'e => e.map(x => x.value)')
    check('courier leave: the 12 leave types only', len(kinds) == 12 and 'marriage' in kinds and 'hajj' in kinds and not any(k in kinds for k in ['advance', 'custody']), str(kinds))
    check('courier leave: no amount field', page.locator('#sheet #nr-amount').count() == 0)
    page.click('#sheet label.pill:has(input[value=marriage])'); setv(page, '#nr-from', '2027-01-10'); setv(page, '#nr-to', '2027-01-15')
    page.click('#sheet .sheet-foot .btn'); page.wait_for_timeout(300)
    check('courier: marriage leave of 6 days refused', '5 أيام' in page.inner_text('#nr-err') and not inserts(page), page.inner_text('#nr-err'))
    setv(page, '#nr-to', '2027-01-14'); page.click('#sheet .sheet-foot .btn'); page.wait_for_timeout(800)
    ins = inserts(page)
    check('courier: 5-day marriage leave sent', len(ins) == 1 and ins[0]['row']['data']['leaveKind'] == 'marriage' and ins[0]['row']['data']['days'] == 5, str(ins)[:200])
    e1 = real_errors(errs); check('no console errors (courier)', not e1, ' | '.join(e1[:3]))
    ctx.close()
    # 2) technician: a requests tab with parts and supplies
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'fleetReady': True, 'profile': TECH_PROFILE, 'queue': []})
    page.goto(BASE); page.wait_for_selector('#tabs a[href="#/requests"]', timeout=8000)
    check('technician: a "الطلبات" tab', 'الطلبات' in page.inner_text('#tabs'))
    page.click('#tabs a[href="#/requests"]'); page.wait_for_selector('[data-act=newReq][data-type=parts]')
    check('technician: services for parts, supplies, leave, advance, general', all(page.locator(f'[data-act=newReq][data-type={k}]').count() == 1 for k in ['parts', 'supplies', 'leave', 'advance', 'general']))
    page.click('[data-act=newReq][data-type=parts]'); page.wait_for_selector('#sheet #nr-part')
    check('parts form: vehicle, part, quantity, description, reason, priority, photos', all(page.locator('#sheet ' + s).count() == 1 for s in ['#nr-veh', '#nr-part', '#nr-qty', '#nr-details', '#nr-reason', '#nr-files']) and page.locator('#sheet input[name=prio]').count() == 3)
    check('parts form: no leave or amount fields', page.locator('#sheet input[name=kind], #sheet #nr-amount').count() == 0)
    page.click('#sheet .sheet-foot .btn'); page.wait_for_timeout(300)
    check('parts: vehicle required', 'المركبة' in page.inner_text('#nr-err'))
    page.select_option('#nr-veh', index=1); page.fill('#nr-part', 'فحمات فرامل'); setv(page, '#nr-qty', '2'); page.fill('#nr-details', 'أمامية'); page.fill('#nr-reason', 'تآكل')
    page.click('#sheet label.pill:has(input[name=prio][value=high])')
    page.click('#sheet .sheet-foot .btn'); page.wait_for_timeout(800)
    ins = inserts(page)
    d = ins[0]['row']['data'] if ins else {}
    check('parts request sent: not tied to an employee, part, quantity, priority', len(ins) == 1 and ins[0]['row']['emp_id'] == '' and d.get('type') == 'parts' and d.get('partName') == 'فحمات فرامل' and d.get('qty') == 2 and d.get('priority') == 'high' and d.get('vehicleId'), json.dumps(ins, ensure_ascii=False)[:300])
    page.wait_for_selector('[data-act=newReq][data-type=supplies]'); page.click('[data-act=newReq][data-type=supplies]'); page.wait_for_selector('#sheet #nr-item')
    check('supplies form: kind (supplies, equipment, technician needs), item, quantity', page.locator('#sheet input[name=skind]').count() == 3 and page.locator('#sheet #nr-part').count() == 0)
    page.click('#sheet label.pill:has(input[name=skind][value=equipment])'); page.fill('#nr-item', 'رافعة هيدروليك'); page.fill('#nr-details', 'للورشة')
    page.click('#sheet .sheet-foot .btn'); page.wait_for_timeout(800)
    ins = inserts(page); d = ins[-1]['row']['data'] if ins else {}
    check('supplies request sent with its kind', len(ins) == 2 and d.get('type') == 'supplies' and d.get('supplyKind') == 'equipment' and d.get('itemName') == 'رافعة هيدروليك', json.dumps(d, ensure_ascii=False)[:200])
    page.wait_for_timeout(300)
    check('technician sees his requests in the list', 'قطع غيار' in page.inner_text('#view') and 'مستلزمات' in page.inner_text('#view'))
    page.screenshot(path=os.path.join(ROOT, 'tests', 'portal', 'tech-requests.png'))
    e1 = real_errors(errs); check('no console errors (technician)', not e1, ' | '.join(e1[:3]))
    ctx.close()
    b.close()
srv.shutdown()
n = sum(1 for r in results if r[1]); print(f'{n}/{len(results)} passed'); sys.exit(0 if n == len(results) else 1)
