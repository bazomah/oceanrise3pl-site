"""Checks for the public home page (index.html + home/). Nothing is sent anywhere."""
import os, threading, http.server, functools, re
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PORT = 8142; res = []
def check(n, c, x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://localhost:{PORT}/index.html'
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(w=1440, h=900, q='', **k):
        c = b.new_context(viewport={'width': w, 'height': h}, **k); g = c.new_page(); g.errs = []; g.out = []; g.size = [0]
        g.on('pageerror', lambda e: g.errs.append(str(e))); g.on('console', lambda m: g.errs.append(m.text) if m.type == 'error' else None)
        g.on('request', lambda r: g.out.append(r.url) if not r.url.startswith((f'http://localhost:{PORT}', 'data:', 'mailto:')) else None)
        g.goto(U + q); g.wait_for_timeout(700); return g
    for w, h in [(320, 640), (360, 780), (390, 844), (430, 932), (600, 900), (768, 1024), (1000, 700), (1024, 768), (1180, 820), (1366, 700), (1920, 1080), (2560, 1300)]:
        for q in ('', '#en'):
            g = page(w, h, q); o = g.evaluate('document.documentElement.scrollWidth - innerWidth')
            cut = g.evaluate("[...document.querySelectorAll('h1,h2,h3,p,dd,dt,a,button,label')].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility === 'visible' && !e.matches('.skip,#menu a,.rail *') && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.textContent.trim().slice(0, 30))")
            if o > 0 or cut or g.errs: check(f'{w}px {q}', False, f'{o} {cut[:3]} {g.errs[:2]}')
            g.context.close()
    check('12 screen sizes in two languages: no sideways scroll, no cut text, no errors', all(res))
    g = page(); ids = g.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].map(a => a.hash).filter(h => h && !['#en', '#ar'].includes(h) && !document.querySelector(h))"); check('every in-page link has its target', not ids, str(ids))
    check('nothing loads from another site', not g.out, str(g.out[:2]))
    a = g.evaluate("document.querySelector('#live [data-k=d]').getAttribute('transform')")
    g.evaluate("document.querySelector('#system .stage').scrollIntoView({behavior: 'instant'})"); g.wait_for_timeout(900)
    a = g.evaluate("document.querySelector('#live [data-k=d]').getAttribute('transform')"); g.wait_for_timeout(700)
    check('couriers move on the map', a != g.evaluate("document.querySelector('#live [data-k=d]').getAttribute('transform')"))
    seen = []
    for i in range(4):
        g.evaluate(f"document.querySelectorAll('#steps li')[{i}].scrollIntoView({{block: 'center', behavior: 'instant'}})"); g.wait_for_timeout(300); seen.append(g.evaluate("[...document.querySelectorAll('#steps li')].findIndex(x => x.classList.contains('on'))"))
    check('the map follows the 4 steps', seen == [0, 1, 2, 3], str(seen))
    g.click('#menu a[href="#fleet"]'); g.wait_for_timeout(1800); t = g.evaluate("document.querySelector('#fleet').getBoundingClientRect().top"); check('menu goes to the section and marks it', abs(t - 76) < 40 and g.locator('#menu a.here').get_attribute('href') == '#fleet', str(t))
    g.click('#form button[type=submit]'); check('empty form: the original message, focus on the name', 'فضلًا اكتب الاسم ورقم الجوال' in g.inner_text('#q-err') and g.evaluate('document.activeElement.id') == 'q-name')
    g.fill('#q-name', 'سالم <b>x</b>'); g.fill('#q-org', 'متجر تجربة'); g.fill('#q-phone', '0500000000'); g.fill('#q-city', 'جدة'); g.locator('label[for=s3]').click()
    check('the stub fills while typing', 'متجر تجربة' in g.inner_text('.stub') and 'جدة' in g.inner_text('.stub') and 'أسطول مخصص' in g.inner_text('.stub'))
    g.click('#form button[type=submit]'); g.wait_for_timeout(400); h = g.get_attribute('#d-open', 'href')
    from urllib.parse import unquote
    m = unquote(h); check('request ready in e-mail with every field', h.startswith('mailto:info@oceanrise3pl.com') and all(x in m for x in ['سالم', 'متجر تجربة', '0500000000', 'جدة', 'أسطول مخصص']), m)
    check('the page does not claim it was sent', 'اضغط إرسال' in g.inner_text('#done'))
    g.click('#d-back'); check('edit returns with the data kept', g.input_value('#q-org') == 'متجر تجربة' and g.is_visible('#form'))
    g.click('.bar > .lang'); g.wait_for_timeout(200); check('English: direction, title and form', g.evaluate('document.documentElement.dir') == 'ltr' and 'Last-mile' in g.inner_text('h1') and 'Name' in g.inner_text('#form') and g.input_value('#q-org') == 'متجر تجربة')
    left = g.evaluate("[...document.querySelectorAll('main *, header *')].filter(e => !e.closest('svg') && !e.closest('.lang') && e.children.length === 0 && /[\\u0600-\\u06FF]/.test(e.textContent) && !e.closest('.stub')).map(e => e.textContent)"); check('no Arabic left in English', not left, str(left[:4]))
    check('no errors', not g.errs, str(g.errs[:3])); g.context.close()
    g = page(390, 844, has_touch=True, is_mobile=True); g.click('#burger'); g.wait_for_timeout(700)
    check('phone menu opens with large links', g.is_visible('#menu a[href="#fleet"]') and g.locator('#burger').get_attribute('aria-expanded') == 'true'); g.screenshot(path='/tmp/menu.png')
    g.click('#menu a[href="#contact"]'); g.wait_for_timeout(1500); check('and closes after choosing', g.locator('#burger').get_attribute('aria-expanded') == 'false' and not g.is_visible('#menu a[href="#fleet"]'))
    small = g.evaluate("[...document.querySelectorAll('.btn,.burger,.pick,input:not([type=radio])')].filter(e => e.offsetHeight && e.offsetHeight < 44).length"); check('touch targets are 44px or more', small == 0, str(small)); g.context.close()
    g = page(reduced_motion='reduce'); g.wait_for_timeout(300); x = g.evaluate("document.querySelector('#live').innerHTML.length + document.querySelector('.streaks i').getAnimations().length"); a = g.evaluate("getComputedStyle(document.querySelector('.work h2')).opacity")
    check('reduced motion: nothing hidden, nothing animated', a == '1' and g.evaluate('document.getAnimations().length') == 0); g.context.close()
    g = page(java_script_enabled=False); check('without JavaScript the text is all there', g.locator('.case h3').count() == 3 and g.locator('h2').first.is_visible()); g.context.close()
    b.close()
print(f'\n{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
