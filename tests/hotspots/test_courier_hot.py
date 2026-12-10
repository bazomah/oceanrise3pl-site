"""Courier app: "Where to go?" card and page (hotspots), against the mocked Supabase of the courier tests."""
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'courier-v2'))
import importlib.util
spec = importlib.util.spec_from_file_location('cv2', os.path.join(os.path.dirname(__file__), '..', 'courier-v2', 'test_cv2.py'))
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PORT = 8124
BASE = f'http://localhost:{PORT}/app/courier-v2/'
MOCK = open(os.path.join(HERE, '..', 'courier-v2', 'mock-supabase.js'), encoding='utf-8').read()
results = []
import threading, http.server, functools

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

def check(name, cond, extra=''):
    results.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

# a tiny Leaflet stand-in (the page loads the real one from the CDN with an SRI hash)
FAKE_L = """window.L = (() => { const c = (window.__L = { circles: [], me: 0, views: [], fits: 0, tiles: 0 });
  const mk = () => ({ addTo(x) { if (x && x._add) x._add(this); return this; }, bindTooltip() { return this; }, openTooltip() { c.opened = (c.opened || 0) + 1; return this; } });
  return { map(el) { el.classList.add('fake-map'); return { setView(ll, z) { c.views.push([ll, z]); return this; }, fitBounds() { c.fits++; return this; }, invalidateSize() { return this; }, remove() {} }; },
    tileLayer() { c.tiles++; return { addTo() { return this; } }; },
    layerGroup() { return { addTo() { return this; }, _add() {}, clearLayers() { c.circles = []; c.me = 0; } }; },
    circle(ll, o) { c.circles.push({ ll, color: o.color, r: o.radius }); return mk(); }, circleMarker() { c.me++; return mk(); }, latLngBounds(p) { return p; } }; })();"""

HOT = {'band': 'lunch', 'test': False, 'spots': [
    {'lat': 21.5560, 'lng': 39.1830, 'r': 180, 'level': 'high', 'test': False},     # ~1.3 km from the courier
    {'lat': 21.5300, 'lng': 39.1700, 'r': 140, 'level': 'mid', 'test': False},      # ~1.9 km
    {'lat': 21.6200, 'lng': 39.1100, 'r': 120, 'level': 'high', 'test': False}]}    # ~10.7 km

def page_for(b, cfg, lang='ar'):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='ar-SA', permissions=['geolocation', 'camera'],
                        geolocation={'latitude': 21.5460, 'longitude': 39.1760, 'accuracy': 15}, service_workers='block')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.add_init_script('window.__MOCK = ' + json.dumps(cfg) + ';')
    pg.add_init_script(f"try {{ localStorage.setItem('or_cv2_lang', '{lang}'); }} catch (e) {{}}")
    pg.add_init_script(MOCK)
    if not cfg.get('noLeaflet'): pg.add_init_script(FAKE_L)   # the real file is checked by its SRI hash, so the stand-in is put in place before the page asks for it
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://tile.openstreetmap.org/**']: pg.route(h, lambda r: r.abort())
    pg.route('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE_L))
    pg.route('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
    return ctx, pg, errs

def wait(pg, expr, ms=8000):
    end = time.time() + ms / 1000
    while time.time() < end:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(100)
    return False

srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch()
    base = {'signedIn': True, 'backendReady': True, 'activeShift': True, 'hot': HOT}

    # 1. home card during a shift: nearest busy area with distance
    ctx, pg, errs = page_for(b, base)
    pg.goto(BASE); wait(pg, "!!document.querySelector('.hotcard')")
    wait(pg, "document.querySelector('.hotcard') && /تبعد/.test(document.querySelector('.hotcard').textContent)")
    card = pg.inner_text('.hotcard')
    check('home: "وين أروح؟" card during a shift with the nearest busy area and its distance', 'وين أروح؟' in card and 'منطقة قوية' in card and 'تبعد 1.3 كم' in card and 'وقت الغداء' in card, card)
    check('home card asks the server (courier_hotspots) once, not on every repaint', len([c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_hotspots']) == 1)
    pg.screenshot(path=os.path.join(HERE, 'home-card.png'))

    # 2. the page: map with circles + my position, list nearest first, directions links
    pg.click('.hotcard'); wait(pg, "!!document.querySelector('.hotlist')"); wait(pg, "window.__L && window.__L.circles.length === 3")
    L = pg.evaluate('window.__L')
    check('page: map with 3 circles (green strong, yellow medium) and my position', [c['color'] for c in L['circles']].count('#22c55e') == 2 and '#f5b301' in [c['color'] for c in L['circles']] and L['me'] == 1, json.dumps(L))
    items = pg.locator('.hotlist li').all_inner_texts()
    check('list: nearest strong first, then medium, far one last', len(items) == 3 and 'منطقة قوية' in items[0] and '1.3 كم' in items[0] and 'منطقة متوسطة' in items[1] and '10.7 كم' in items[2], json.dumps(items, ensure_ascii=False))
    href = pg.get_attribute('.hotlist li a', 'href')
    check('"اتجاهات" opens Google Maps directions to the area', href == 'https://www.google.com/maps/dir/?api=1&destination=21.556,39.183&travelmode=driving' and pg.get_attribute('.hotlist li a', 'target') == '_blank', href)
    pg.click('.hotlist li button[data-act=hotShow]')
    L = pg.evaluate('window.__L')
    check('"على الخريطة" zooms the map to that area', L['views'][-1] == [[21.556, 39.183], 16] and L.get('opened') == 1, json.dumps(L['views'][-1:]))
    check('no names or other couriers on the page', 'مندوب' not in pg.inner_text('.hotlist'))
    nav = pg.locator('#tabs a.on').inner_text()
    check('bottom bar keeps "الرئيسية" selected on this page', 'الرئيسية' in nav, nav)
    pg.screenshot(path=os.path.join(HERE, 'page-ar.png'), full_page=True)
    sw = pg.evaluate('[document.documentElement.scrollWidth, innerWidth]')
    check('phone 390px: no sideways scroll', sw[0] <= sw[1], str(sw))
    pg.evaluate("window.dispatchEvent(new Event('cv2:render'))"); pg.wait_for_timeout(300)
    check('a background refresh does not rebuild the map page', pg.evaluate('window.__L.fits') == 1 and pg.locator('.hotlist li').count() == 3)
    pg.goto(BASE + '#/home'); pg.wait_for_timeout(400)
    check('no page errors', not errs, ' | '.join(errs[:3])); ctx.close()

    # 3. no hotspots yet / no shift / server error
    ctx, pg, errs = page_for(b, {**base, 'hot': {'band': 'dinner', 'test': False, 'spots': []}})
    pg.goto(BASE); wait(pg, "!!document.querySelector('.hotcard') && !/تحميل/.test(document.querySelector('.hotcard').textContent)")
    check('no spots yet: the card says so', 'لا توجد مناطق مقترحة لهذا الوقت بعد' in pg.inner_text('.hotcard') and 'وقت العشاء' in pg.inner_text('.hotcard'), pg.inner_text('.hotcard'))
    pg.goto(BASE + '#/hot'); wait(pg, "/لا توجد مناطق مقترحة بعد/.test(document.body.textContent)")
    check('no spots yet: the page explains when they appear', 'تظهر المناطق القوية بعد ما تتجمع' in pg.inner_text('main'))
    ctx.close()
    ctx, pg, errs = page_for(b, {**base, 'activeShift': False})
    pg.goto(BASE); wait(pg, "!!document.querySelector('.shift')"); pg.wait_for_timeout(500)
    check('no shift: no card and no call', pg.locator('.hotcard').count() == 0 and not [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_hotspots'])
    ctx.close()
    ctx, pg, errs = page_for(b, {**base, 'hotErr': True})
    pg.goto(BASE + '#/hot'); wait(pg, "/تعذّر تحميل المناطق/.test(document.body.textContent)")
    check('server error: the page says it could not load', 'تعذّر تحميل المناطق' in pg.inner_text('main'))
    ctx.close()

    # 4. test shift: test spots marked; English
    ctx, pg, errs = page_for(b, {**base, 'testShift': True, 'hot': {'band': 'lunch', 'test': True, 'spots': [{'lat': 21.5560, 'lng': 39.1830, 'r': 150, 'level': 'high', 'test': True}]}}, lang='en')
    pg.goto(BASE + '#/hot'); wait(pg, "!!document.querySelector('.hotlist')")
    txt = pg.inner_text('main')
    check('English page, test spot tagged "Test"', 'Where to go?' in pg.inner_text('header') and 'Busy area' in txt and 'Test' in txt and 'km away' in txt and 'Directions' in txt, txt[:300])
    pg.screenshot(path=os.path.join(HERE, 'page-en.png'), full_page=True)
    check('no page errors (English)', not errs, ' | '.join(errs[:3])); ctx.close()
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
