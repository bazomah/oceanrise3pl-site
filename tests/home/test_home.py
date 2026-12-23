"""Checks for the public home page (index.html + home/). Nothing is sent anywhere."""
import os, threading, http.server, functools, re
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PORT = 8142; res = []
def check(n, c, x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f'http://localhost:{PORT}/'; P = ['', 'about/', 'services/', 'solutions/', 'sectors/', 'partnerships/', 'contact/']
CUT = "[...document.querySelectorAll('h1,h2,h3,p,dd,dt,a,button,label,li')].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility === 'visible' && !e.matches('.skip,#menu a') && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.textContent.trim().slice(0, 30))"
CONTRAST = """() => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }; let min = 99, bad = [];
  document.querySelectorAll('h1,h2,h3,p,a,b,em,small,li,span,dt,dd,label,legend,button').forEach(e => { if (!e.offsetHeight || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || e.closest('.skip')) return; let p = e, bg; while (p && !(bg = rgb(getComputedStyle(p).backgroundColor))[3]) p = p.parentElement; const a = lum(rgb(getComputedStyle(e).color)), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); min = Math.min(min, k); if (k < 4.5) bad.push(e.textContent.trim().slice(0, 20) + ' ' + k.toFixed(2)); }); return [min, bad]; }"""
from urllib.parse import unquote
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(u='', w=1440, h=900, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, **k); g = c.new_page(); g.errs = []; g.out = []
        g.on('pageerror', lambda e: g.errs.append(str(e))); g.on('console', lambda m: g.errs.append(m.text) if m.type == 'error' else None)
        g.on('request', lambda r: g.out.append(r.url) if not r.url.startswith((B, 'data:', 'mailto:')) else None)
        g.goto(B + u); g.wait_for_timeout(250); return g
    fails = []; low = 99; faint = []; links = set(); left = []; out = []; moving = []; plain = []
    for u in P:
        for w in (320, 360, 390, 430, 600, 768, 820, 1000, 1024, 1180, 1366, 1920):
            for q in ('', '#en'):
                g = page(u + q, w); o = g.evaluate('document.documentElement.scrollWidth - innerWidth'); cut = g.evaluate(CUT)
                if g.evaluate("document.querySelector('.bar').getBoundingClientRect().top") != 0: cut = ['the header is not at the top']
                if o > 0 or cut or g.errs: fails.append((u, w, q, o, cut[:2], g.errs[:1]))
                if w == 1366:
                    k = g.evaluate(CONTRAST); low = min(low, k[0]); faint += k[1]; out += g.out; moving += [u] if g.evaluate('document.getAnimations().length') else []
                    links |= set(g.evaluate("[...document.querySelectorAll('a[href^=\"/\"]')].map(a => a.pathname)"))
                    if not q: plain += [(u, x) for x in g.evaluate("""() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (n.textContent.trim() && e.offsetHeight && !e.closest('.sr,script,style,template,textarea,.skip')) out.push(n.textContent.trim().slice(0, 30)); } return out; }""")]
                    if q: left += g.evaluate("[...document.querySelectorAll('main *, header *, footer *')].filter(e => !e.closest('.lang') && !e.children.length && /[\\u0600-\\u06FF]/.test(e.textContent)).map(e => e.textContent)")
                    else: check(f'/{u} marks itself in the menu', g.locator('#menu [aria-current]').get_attribute('href') == '/' + u)
                g.context.close()
    check('7 pages, 12 screen sizes, two languages: no sideways scroll, no cut text, no errors', not fails, str(fails[:4]))
    check('every link leads to a page that exists', all(os.path.exists(ROOT + l + 'index.html') for l in links) and links == {'/' + x for x in P}, str(links))
    check('nothing loads from another site', not out, str(out[:2])); check('nothing moves by itself', not moving, str(moving))
    check('Arabic pages: every visible word is drawn in the chosen typeface', not plain, str(plain[:6]))
    g = page('about/'); check('commercial registration in the footer', '7055157536' in g.inner_text('footer')); g.context.close(); g = page('contact/'); check('and in the company details', '7055157536' in g.inner_text('#contactList')); g.context.close()
    check('no Arabic left in English', not left, str(left[:4])); check('every text has a contrast of 4.5 or more', not faint, str(faint[:5])); print('     lowest contrast:', round(low, 2))
    g = page(); check('old section links still work', g.evaluate("['start','system','services','fleet','mascot','quote','contact'].every(i => document.getElementById(i))"))
    g.click('.four a >> nth=2'); g.wait_for_url('**/contact/?service=2'); g.wait_for_timeout(300); check('a service card opens the form with its service chosen', g.evaluate("document.querySelector('#form').elements.service.value") == '2')
    g.goto(B + 'contact/?service=99'); check('a wrong service number is ignored', g.evaluate("document.querySelector('#form').elements.service.value") == '0' and not g.errs); g.context.close()
    g = page('partnerships/'); check('partners section hidden while the list is empty', not g.is_visible('#partners')); g.context.close()
    g = page('contact/'); check('request types: one frame each, words apart', g.evaluate("[...document.querySelectorAll('.pick>span *')].every(e => getComputedStyle(e).borderTopWidth === '0px') && (() => { const s = document.querySelectorAll('.pick svg'); return s[0].getBoundingClientRect().left - s[1].getBoundingClientRect().right > 2 })()"))
    g.click('#form button[type=submit]'); check('empty form: message, focus on the name', 'فضلًا اكتب الاسم ورقم الجوال' in g.inner_text('#q-err') and g.evaluate('document.activeElement.id') == 'q-name')
    g.fill('#q-name', 'سالم <b>x</b>'); g.fill('#q-org', 'متجر تجربة'); g.fill('#q-phone', '0500000000'); g.fill('#q-city', 'جدة'); g.locator('label[for=s4]').click()
    check('the summary fills while typing', all(x in g.inner_text('.stub') for x in ('متجر تجربة', 'جدة', 'إدارة الأساطيل')))
    g.click('#form button[type=submit]'); g.wait_for_timeout(400); h = g.get_attribute('#d-open', 'href'); m = unquote(h)
    check('request ready in e-mail with every field', h.startswith('mailto:info@oceanrise3pl.com') and all(x in m for x in ['سالم', 'متجر تجربة', '0500000000', 'جدة', 'إدارة الأساطيل']), m)
    check('the page does not claim it was sent', 'اضغط إرسال' in g.inner_text('#done')); g.click('#d-back'); check('edit returns with the data kept', g.input_value('#q-org') == 'متجر تجربة' and g.is_visible('#form'))
    g.click('.bar-in > .lang'); g.wait_for_timeout(150); check('English: direction, title, data kept', g.evaluate('document.documentElement.dir') == 'ltr' and g.title() == 'Contact · OceanRise' and g.input_value('#q-org') == 'متجر تجربة')
    g.goto(B + 'about/'); g.wait_for_timeout(200); check('the language stays on the next page', g.evaluate('document.documentElement.lang') == 'en'); g.context.close()
    g = page('', 390, 844, has_touch=True, is_mobile=True); g.click('#burger'); g.wait_for_timeout(500); check('phone menu opens', g.is_visible('#menu a[href="/about/"]') and g.locator('#burger').get_attribute('aria-expanded') == 'true'); g.screenshot(path='/tmp/menu.png')
    g.keyboard.press('Escape'); g.wait_for_timeout(400); check('and closes with Escape', not g.is_visible('#menu a[href="/about/"]')); g.context.close()
    g = page('contact/', 390); small = g.evaluate("[...document.querySelectorAll('.btn,.burger,.pick,input:not([type=radio])')].filter(e => e.offsetHeight && e.offsetHeight < 44).length"); check('touch targets are 44px or more', small == 0, str(small)); g.context.close()
    g = page('services/', java_script_enabled=False); check('without JavaScript the text is all there', g.locator('.srv h2').count() == 4 and g.locator('h1').is_visible()); g.context.close()
    hexes = [f for f in [x + 'index.html' for x in P] + ['home/style.css', 'home/site.js'] if re.search(r'#[0-9a-fA-F]{6}\b', open(os.path.join(ROOT, f), encoding='utf8').read().replace('content="#0A0F13"', ''))]; check('colour values live in brand.css only', not hexes, str(hexes))
    b.close()
print(f'\n{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
