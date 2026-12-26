"""Dashboard update bar: a new release is offered, applied with one tap, and the tab's session survives."""
import os, re, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8105; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
HTML = open(os.path.join(ROOT, 'app/dashboard/index.html'), encoding='utf-8').read()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1300, 'height': 850}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashboard/'); pg.wait_for_timeout(1200)
    pg.evaluate("() => { sessionStorage.setItem('test-session', 'kept'); LANG = 'ar'; }")
    pg.evaluate("() => updCheck(true)"); pg.wait_for_timeout(500)
    check('same release: no update bar', pg.locator('#updbar').count() == 0)
    newer = re.sub(r'js/core/shell\.js\?v=[0-9a-f]+', 'js/core/shell.js?v=0123456789', HTML)
    pg.route(re.compile(r'.*/app/dashboard/\?_=.*'), lambda r: r.fulfill(status=200, content_type='text/html', body=newer))
    pg.evaluate("() => updCheck(true)"); pg.wait_for_timeout(600)
    check('new release published: the update bar shows', pg.locator('#updbar').count() == 1 and 'يتوفر تحديث جديد للوحة التحكم' in pg.inner_text('#updbar') and 'تبقى مسجّل الدخول' in pg.inner_text('#updbar'), pg.inner_text('body')[:200])
    pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'bar.png'))
    pg.evaluate("() => updCheck(true)"); pg.wait_for_timeout(300)
    check('only one bar however many checks', pg.locator('#updbar').count() == 1)
    pg.evaluate("() => openModal({ title: 'x', fields: [{ id: 'a', label: 'a' }] })")
    pg.click('#updbar [data-act="appUpdate"]'); pg.wait_for_timeout(400)
    check('an open window blocks the update with a message', 'أكمل النافذة المفتوحة' in pg.inner_text('#toasts') and 'u=' not in pg.url)
    pg.evaluate("() => closeModal()")
    pg.unroute(re.compile(r'.*/app/dashboard/\?_=.*'))
    with pg.expect_navigation():
        pg.click('#updbar [data-act="appUpdate"]')
    pg.wait_for_timeout(1500)
    check('after updating: the address is clean again', 'u=' not in pg.url, pg.url)
    check('after updating: the tab session is kept (no sign-out)', pg.evaluate("() => sessionStorage.getItem('test-session')") == 'kept')
    pg.evaluate("() => updCheck(true)"); pg.wait_for_timeout(500)
    check('after updating: no bar for the same release', pg.locator('#updbar').count() == 0)
    # a release that changes only the page styles (same script tags) is caught too
    pg.route(re.compile(r'.*/app/dashboard/\?_=.*'), lambda r: r.fulfill(status=200, content_type='text/html', body=re.sub(r'css/components\.css\?v=[0-9a-f]+', 'css/components.css?v=0123456789', HTML)))
    pg.evaluate("() => updCheck(true)"); pg.wait_for_timeout(600)
    check('a styles-only release shows the bar too', pg.locator('#updbar').count() == 1)
    check('no page errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
