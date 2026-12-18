"""Working-hours notice at shift start (v40), against the mocked Supabase: no real data is touched."""
import json, sys, threading, http.server, functools, time, os, io
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = 8131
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


srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome', args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])

    # 1) starting a shift: the notice shows right after it starts, locked until acknowledged
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'hoursReady': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift')
    check('no notice before a shift starts', page.locator('#sheet').count() == 0)
    page.click('.card.shift a.btn'); page.wait_for_selector('#sf-video', timeout=8000)
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.wait_for_selector('.review'); page.click('#sf-confirm')
    page.wait_for_selector('#sheet .hrs-box', timeout=8000)
    tx = sheet_text(page)
    check('notice shows as soon as the shift starts', len(rpcs(page, 'courier_shift_start')) == 1 and 'ساعات العمل في مناوبتك' in tx)
    check('says 8 actual hours only', 'ساعات العمل الفعلية ثماني ساعات فقط' in tx)
    check('says 3 optional hours paid by productivity', 'ثلاث ساعات عمل إضافية اختيارية' in tx and 'بالإنتاجية' in tx)
    check('mentions the 11-hour close, no break reminder', '11 ساعة' in tx and 'استراحة' not in tx)
    check('locked: no close button', page.locator('#sheet [data-sheet-close]').count() == 0)
    page.click('#sheet .sheet-dim', position={'x': 20, 'y': 20}, force=True); page.wait_for_timeout(200)
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    check('tapping outside or Escape does not dismiss it', page.locator('#sheet .hrs-box').count() == 1)
    page.screenshot(path=os.path.join(ROOT, 'tests', 'hours', 'notice-ar.png'))
    page.click('[data-act="hrsAck"]'); page.wait_for_timeout(600)
    acks = rpcs(page, 'courier_shift_ack')
    check('acknowledgement sent once with version 1', len(acks) == 1 and acks[0]['args'].get('p_ver') == 1, str(acks))
    check('sheet closes with a confirmation', page.locator('#sheet').count() == 0 and 'تم تسجيل' in page.inner_text('#toast'))
    page.goto(BASE + '#/requests'); page.wait_for_timeout(400); page.goto(BASE + '#/home'); page.wait_for_timeout(500)
    check('not shown again on the same shift', page.locator('#sheet').count() == 0)
    e1 = real_errors(errs); check('no console errors (start)', not e1, ' | '.join(e1[:3]))
    ctx.close()

    # 2) app reopened with a running shift that was never acknowledged
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'hoursReady': True, 'activeShift': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('#sheet .hrs-box', timeout=8000)
    check('reopening the app with an unacknowledged shift shows the notice', True)
    ctx.close()

    # 3) already acknowledged
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'hoursReady': True, 'activeShift': True, 'acked': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift'); page.wait_for_timeout(800)
    check('acknowledged shift: no notice', page.locator('#sheet').count() == 0)
    ctx.close()

    # 4) before the database update (no ack_at on the shift): nothing changes
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'activeShift': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift'); page.wait_for_timeout(800)
    check('before v40 is applied: no notice, no errors', page.locator('#sheet').count() == 0 and not real_errors(errs))
    ctx.close()

    # 5) English
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'hoursReady': True, 'activeShift': True, 'lang': 'en'}, locale='en-US')
    page.add_init_script("localStorage.setItem('or_cv2_lang','en')")
    page.goto(BASE + '#/home'); page.wait_for_selector('#sheet .hrs-box', timeout=8000)
    tx = sheet_text(page)
    check('English notice', '8 hours only' in tx and 'paid by productivity' in tx, tx[:120])
    page.screenshot(path=os.path.join(ROOT, 'tests', 'hours', 'notice-en.png'))
    ctx.close()
    b.close()
srv.shutdown()
n = sum(1 for r in results if r[1]); print(f'{n}/{len(results)} passed'); sys.exit(0 if n == len(results) else 1)
