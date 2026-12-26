"""Light version of the dashboard: no bubbles, no glass blur, nothing keeps moving, nothing left hidden."""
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
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.add_init_script("localStorage.setItem('or5_lang','ar')")
    pg.goto(f'http://localhost:{PORT}/app/dashboard/'); pg.wait_for_timeout(1000)
    pg.evaluate("() => { SRV.on = false; DB.users.push({ id: 'U-C', name: 'CEO', role: 'ceo', status: 'active', empId: '' }); CUR = 'U-C'; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); go('overview'); }")
    pg.wait_for_timeout(800)
    check('background bubbles hidden', pg.evaluate("() => [...document.querySelectorAll('.bg i')].every(i => getComputedStyle(i).display === 'none')"))
    check('background colour and grid kept', pg.evaluate("() => getComputedStyle(document.querySelector('.bg .tex')).display !== 'none'"))
    check('no glass blur anywhere', pg.evaluate("() => [...document.querySelectorAll('*')].every(e => { const s = getComputedStyle(e); return (s.backdropFilter || 'none') === 'none' && (s.webkitBackdropFilter || 'none') === 'none'; })"))
    check('glass colours kept', pg.evaluate("() => { const g = document.querySelector('.glass'); return !!g && getComputedStyle(g).backgroundColor !== 'rgba(0, 0, 0, 0)'; }"))
    pg.wait_for_timeout(500)
    running = pg.evaluate("() => document.getAnimations().filter(a => a.playState === 'running' && a instanceof CSSAnimation).map(a => a.animationName)")
    check('nothing keeps moving (no running animation)', not running, str(running[:8]))
    hidden = pg.evaluate("() => [...document.querySelectorAll('#view *')].filter(e => e.offsetParent && getComputedStyle(e).opacity === '0' && e.textContent.trim()).length")
    check('nothing left hidden by a stopped animation', hidden == 0, str(hidden))
    pg.screenshot(path=os.path.join(HERE, 'overview.png'))
    pg.evaluate("() => openModal({ title: 'اختبار', fields: [{ id: 'a', label: 'a' }] })"); pg.wait_for_timeout(200)
    check('a window opens at once and is fully visible', pg.evaluate("() => getComputedStyle(document.querySelector('.modal')).opacity") == '1')
    pg.evaluate("() => closeModal()")
    for pgname in ['people', 'fleet', 'approvals', 'reports', 'users', 'settings']:
        pg.evaluate(f"() => go('{pgname}')"); pg.wait_for_timeout(300)
        h = pg.evaluate("() => [...document.querySelectorAll('#view *')].filter(e => e.offsetParent && getComputedStyle(e).opacity === '0' && e.textContent.trim()).length")
        r = pg.evaluate("() => document.getAnimations().filter(a => a.playState === 'running' && a instanceof CSSAnimation).length")
        check(f'{pgname}: nothing hidden, nothing moving', h == 0 and r == 0, f'{h}/{r}')
    check('no page errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
